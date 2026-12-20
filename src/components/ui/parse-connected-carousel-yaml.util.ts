import yaml from 'js-yaml';
import { normalizeLlmYamlSource } from '@/components/ui/normalize-llm-yaml.util';
import type { ConnectedCarouselItem } from '@/components/ui/connected-carousel';

export type ConnectedCarouselYamlConfig = {
  autoPlayInterval?: number;
  pauseOnHover?: boolean;
  items: ConnectedCarouselItem[];
};

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

function readString(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined;
  const trimmed = value.trim();
  return trimmed || undefined;
}

function readBool(value: unknown): boolean | undefined {
  if (typeof value === 'boolean') return value;
  if (typeof value === 'string') {
    const v = value.trim().toLowerCase();
    if (v === 'true' || v === 'yes' || v === '1') return true;
    if (v === 'false' || v === 'no' || v === '0') return false;
  }
  return undefined;
}

function readNumber(value: unknown): number | undefined {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value === 'string' && value.trim()) {
    const n = Number(value);
    if (Number.isFinite(n)) return n;
  }
  return undefined;
}

function readImageUrl(
  row: Record<string, unknown>,
  ...keys: string[]
): string | undefined {
  for (const key of keys) {
    const value = readString(row[key]);
    if (value) return value;
  }
  return undefined;
}

function parseItems(raw: unknown, errors: string[]): ConnectedCarouselItem[] {
  if (!Array.isArray(raw)) {
    errors.push('items must be a list');
    return [];
  }

  const items: ConnectedCarouselItem[] = [];
  raw.forEach((entry, index) => {
    const row = asRecord(entry);
    if (!row) {
      errors.push(`items[${index}] must be an object`);
      return;
    }

    const stat =
      readString(row.stat) ??
      readString(row.title) ??
      readString(row.headline) ??
      '';
    const quote =
      readString(row.quote) ??
      readString(row.description) ??
      readString(row.text) ??
      '';
    const author = readString(row.author) ?? readString(row.name);
    const role = readString(row.role) ?? readString(row.subtitle);

    if (!stat) {
      errors.push(`items[${index}] requires stat (or title)`);
      return;
    }
    if (!quote) {
      errors.push(`items[${index}] requires quote (or description)`);
      return;
    }

    const sharedImage = readImageUrl(row, 'image', 'image-url', 'imageUrl', 'src');
    const defaultImage =
      readImageUrl(
        row,
        'default-image',
        'defaultImage',
        'default-image-url',
        'defaultImageUrl',
        'thumbnail',
        'thumbnail-url',
        'thumbnailUrl',
      ) ?? sharedImage;
    const selectedImage =
      readImageUrl(
        row,
        'selected-image',
        'selectedImage',
        'selected-image-url',
        'selectedImageUrl',
        'background-image-url',
        'backgroundImageUrl',
        'photo',
        'photo-url',
        'photoUrl',
      ) ??
      sharedImage ??
      defaultImage;

    if (!defaultImage || !selectedImage) {
      errors.push(
        `items[${index}] requires default-image and selected-image (or a shared image)`,
      );
      return;
    }

    const idRaw = row.id;
    const id =
      typeof idRaw === 'number' && Number.isFinite(idRaw)
        ? idRaw
        : (readString(idRaw) ?? `item-${index + 1}`);

    items.push({
      id,
      stat,
      quote,
      author,
      role,
      defaultImage,
      selectedImage,
      alt: readString(row.alt) ?? readString(row['alt-text']) ?? readString(row.altText),
    });
  });

  return items;
}

export function parseConnectedCarouselYaml(source: string): {
  config?: ConnectedCarouselYamlConfig;
  errors: string[];
} {
  const errors: string[] = [];
  const trimmed = source.trim();
  if (!trimmed) {
    errors.push('YAML is empty');
    return { errors };
  }

  let doc: unknown;
  try {
    doc = yaml.load(normalizeLlmYamlSource(trimmed));
  } catch (error) {
    errors.push(error instanceof Error ? error.message : 'Invalid YAML');
    return { errors };
  }

  const root = asRecord(doc);
  if (!root) {
    errors.push('YAML root must be an object');
    return { errors };
  }

  const items = parseItems(root.items ?? root.slides ?? root.stories, errors);
  if (items.length === 0 && errors.length === 0) {
    errors.push('at least one item is required');
  }

  if (errors.length > 0) {
    return { errors };
  }

  return {
    config: {
      autoPlayInterval: readNumber(
        root['auto-play-interval'] ??
          root.autoPlayInterval ??
          root['auto-advance-ms'] ??
          root.autoAdvanceMs,
      ),
      pauseOnHover: readBool(root['pause-on-hover'] ?? root.pauseOnHover),
      items,
    },
    errors,
  };
}
