import yaml from 'js-yaml';
import type {
  ProductFrameworkCardItem,
  ProductFrameworkCardsProps,
} from '@/components/ui/product-framework-cards';
import { normalizeLlmYamlSource } from '@/components/ui/normalize-llm-yaml.util';

export type ProductFrameworkCardsYamlConfig = ProductFrameworkCardsProps;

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

function readBoolean(value: unknown, fallback: boolean): boolean {
  if (typeof value === 'boolean') return value;
  if (typeof value === 'string') {
    const v = value.trim().toLowerCase();
    if (v === 'true' || v === 'yes' || v === '1') return true;
    if (v === 'false' || v === 'no' || v === '0') return false;
  }
  return fallback;
}

/**
 * Unquoted YAML list items with ": " become single-key maps
 * (e.g. `Vision and goals: Decide…` → { "Vision and goals": "Decide…" }).
 * Rebuild that as `"key: value"`.
 */
function topicFromColonMap(row: Record<string, unknown>): string | undefined {
  const keys = Object.keys(row);
  if (keys.length !== 1) return undefined;
  const key = keys[0];
  if (key === 'en' || key === 'text' || key === 'body' || key === 'topic' || key === 'fa') {
    return undefined;
  }
  const value = row[key];
  if (typeof value !== 'string') return undefined;
  const trimmedValue = value.trim();
  if (!trimmedValue) return undefined;
  return `${key}: ${trimmedValue}`;
}

function parseTopics(raw: unknown, index: number, errors: string[]): string[] {
  if (raw == null) return [];
  if (!Array.isArray(raw)) {
    errors.push(`cards[${index}].topics must be a list`);
    return [];
  }
  const topics: string[] = [];
  raw.forEach((entry, topicIndex) => {
    if (typeof entry === 'string' && entry.trim()) {
      topics.push(entry.trim());
      return;
    }
    const row = asRecord(entry);
    if (row) {
      const text =
        readString(row.en) ??
        readString(row.text) ??
        readString(row.body) ??
        readString(row.topic) ??
        topicFromColonMap(row);
      if (text) {
        topics.push(text);
        return;
      }
    }
    errors.push(`cards[${index}].topics[${topicIndex}] must be a non-empty string`);
  });
  return topics;
}

function parseCards(raw: unknown, errors: string[]): ProductFrameworkCardItem[] {
  if (!Array.isArray(raw)) {
    errors.push('cards must be a list');
    return [];
  }
  const cards: ProductFrameworkCardItem[] = [];
  raw.forEach((entry, index) => {
    const row = asRecord(entry);
    if (!row) {
      errors.push(`cards[${index}] must be an object`);
      return;
    }
    const title =
      readString(row.title) ??
      readString(asRecord(row.core)?.title) ??
      readString(asRecord(asRecord(row.core)?.title)?.en);
    const badge =
      readString(row.badge) ??
      readString(row.supporting) ??
      readString(asRecord(row.supporting)?.title) ??
      readString(asRecord(asRecord(row.supporting)?.title)?.en);
    const topics = parseTopics(
      row.topics ?? asRecord(row.core)?.topics,
      index,
      errors,
    );
    if (!title) {
      errors.push(`cards[${index}] requires title`);
      return;
    }
    if (!badge) {
      errors.push(`cards[${index}] requires badge`);
      return;
    }
    if (topics.length === 0) {
      errors.push(`cards[${index}] requires at least one topic`);
      return;
    }
    cards.push({
      id: readString(row.id),
      title,
      badge,
      topics,
    });
  });
  return cards;
}

export function parseProductFrameworkCardsFromRecord(root: Record<string, unknown>): {
  config?: ProductFrameworkCardsYamlConfig;
  errors: string[];
} {
  const errors: string[] = [];
  const cards = parseCards(root.cards ?? root.areas, errors);

  const inspiration = asRecord(root.inspiration);
  const inspirationLabel =
    readString(root['inspiration-label']) ??
    readString(root.inspirationLabel) ??
    readString(inspiration?.label) ??
    readString(asRecord(inspiration?.label)?.en);
  const inspirationHref =
    readString(root['inspiration-href']) ??
    readString(root.inspirationHref) ??
    readString(inspiration?.href) ??
    readString(inspiration?.url);

  const defaultExpanded = readBoolean(
    root['default-expanded'] ?? root.defaultExpanded ?? root.expanded,
    true,
  );

  if (cards.length === 0 && errors.length === 0) {
    errors.push('cards must include at least one card');
  }

  if (errors.length > 0) {
    return { errors };
  }

  return {
    config: {
      cards,
      defaultExpanded,
      inspirationLabel,
      inspirationHref,
    },
    errors,
  };
}

export function parseProductFrameworkCardsYaml(source: string): {
  config?: ProductFrameworkCardsYamlConfig;
  errors: string[];
} {
  try {
    const loaded = yaml.load(normalizeLlmYamlSource(source));
    const root = asRecord(loaded);
    if (!root) {
      return { errors: ['YAML root must be an object'] };
    }
    return parseProductFrameworkCardsFromRecord(root);
  } catch (err) {
    return {
      errors: [err instanceof Error ? err.message : 'Invalid YAML'],
    };
  }
}
