import yaml from 'js-yaml';
import { normalizeLlmYamlSource } from '@/components/ui/normalize-llm-yaml.util';
import type { MorphingCardLayoutMode } from '@/components/ui/morphing-card-stack';

export type MorphingCardsYamlCard = {
  id: string;
  title?: string;
  description: string;
  color?: string;
  icon?: string;
};

export type MorphingCardsYamlConfig = {
  autoAdvanceMs?: number;
  defaultLayout?: MorphingCardLayoutMode;
  showLayoutToggle?: boolean;
  compact?: boolean;
  layoutVariant?: 'compact' | 'wide';
  bolder?: boolean;
  cards: MorphingCardsYamlCard[];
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

function parseCards(raw: unknown, errors: string[]): MorphingCardsYamlCard[] {
  if (!Array.isArray(raw)) {
    errors.push('cards must be a list');
    return [];
  }

  const cards: MorphingCardsYamlCard[] = [];
  raw.forEach((entry, index) => {
    const row = asRecord(entry);
    if (!row) {
      errors.push(`cards[${index}] must be an object`);
      return;
    }
    const description = readString(row.description) ?? readString(row.text) ?? '';
    if (!description) {
      errors.push(`cards[${index}] requires description`);
      return;
    }
    const id = readString(row.id) ?? `card-${index + 1}`;
    cards.push({
      id,
      title: readString(row.title),
      description,
      color: readString(row.color),
      icon: readString(row.icon),
    });
  });

  return cards;
}

export function parseMorphingCardsYaml(source: string): {
  config?: MorphingCardsYamlConfig;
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

  const cards = parseCards(root.cards, errors);
  if (cards.length === 0 && errors.length === 0) {
    errors.push('at least one card is required');
  }

  const layoutRaw = readString(root['default-layout'] ?? root.defaultLayout);
  const defaultLayout =
    layoutRaw === 'grid' || layoutRaw === 'list' || layoutRaw === 'stack'
      ? layoutRaw
      : undefined;

  const layoutVariantRaw = readString(root['layout-variant'] ?? root.layoutVariant);
  const layoutVariant =
    layoutVariantRaw === 'wide' || layoutVariantRaw === 'compact'
      ? layoutVariantRaw
      : undefined;

  if (errors.length > 0) {
    return { errors };
  }

  return {
    config: {
      autoAdvanceMs: readNumber(root['auto-advance-ms'] ?? root.autoAdvanceMs),
      defaultLayout,
      showLayoutToggle: readBool(root['show-layout-toggle'] ?? root.showLayoutToggle),
      compact: readBool(root.compact),
      layoutVariant,
      bolder: readBool(root.bolder),
      cards,
    },
    errors,
  };
}
