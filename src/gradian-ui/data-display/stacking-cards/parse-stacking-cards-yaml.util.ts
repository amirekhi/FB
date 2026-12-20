import yaml from 'js-yaml';
import { normalizeLlmYamlSource } from '@/components/ui/normalize-llm-yaml.util';

export type StackingCardYamlItem = {
  id: string;
  title: string;
  description: string;
  href?: string;
  linkLabel?: string;
  color?: string;
  imageUrl?: string;
};

export type StackingCardsYamlConfig = {
  stickyTop?: number;
  cardGap?: number;
  className?: string;
  cards: StackingCardYamlItem[];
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

function readNumber(value: unknown): number | undefined {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value === 'string' && value.trim()) {
    const n = Number(value);
    if (Number.isFinite(n)) return n;
  }
  return undefined;
}

function parseCards(raw: unknown, errors: string[]): StackingCardYamlItem[] {
  if (!Array.isArray(raw)) {
    errors.push('cards must be a list');
    return [];
  }

  const cards: StackingCardYamlItem[] = [];
  raw.forEach((entry, index) => {
    const row = asRecord(entry);
    if (!row) {
      errors.push(`cards[${index}] must be an object`);
      return;
    }

    const title = readString(row.title) ?? '';
    const description = readString(row.description) ?? readString(row.text) ?? '';
    if (!title) {
      errors.push(`cards[${index}] requires title`);
      return;
    }
    if (!description) {
      errors.push(`cards[${index}] requires description`);
      return;
    }

    cards.push({
      id: readString(row.id) ?? `card-${index + 1}`,
      title,
      description,
      href: readString(row.href) ?? readString(row.link) ?? readString(row.url),
      linkLabel: readString(row['link-label'] ?? row.linkLabel),
      color: readString(row.color),
      imageUrl:
        readString(row['image-url'] ?? row.imageUrl ?? row.image) ??
        readString(row['background-image-url'] ?? row.backgroundImageUrl),
    });
  });

  return cards;
}

export function parseStackingCardsFromRecord(root: Record<string, unknown>): {
  config?: StackingCardsYamlConfig;
  errors: string[];
} {
  const errors: string[] = [];
  const cards = parseCards(root.cards, errors);
  if (cards.length === 0 && errors.length === 0) {
    errors.push('at least one card is required');
  }
  if (errors.length > 0) {
    return { errors };
  }
  return {
    config: {
      stickyTop: readNumber(root['sticky-top'] ?? root.stickyTop),
      cardGap: readNumber(root['card-gap'] ?? root.cardGap),
      className: readString(root['class-name'] ?? root.className),
      cards,
    },
    errors,
  };
}

export function parseStackingCardsYaml(source: string): {
  config?: StackingCardsYamlConfig;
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

  return parseStackingCardsFromRecord(root);
}
