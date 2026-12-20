import yaml from 'js-yaml';
import { normalizeLlmYamlSource } from '@/components/ui/normalize-llm-yaml.util';
import { normalizeBenchmarkTone } from '@/components/ui/benchmark-tone';
import type { VisualLegendItem, VisualLegendProps } from '@/components/ui/visual-legend';

export type VisualLegendYamlConfig = VisualLegendProps;

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

function readString(value: unknown): string | undefined {
  if (typeof value === 'string') {
    const trimmed = value.trim();
    return trimmed || undefined;
  }
  if (typeof value === 'number' || typeof value === 'boolean') return String(value);
  return undefined;
}

export function parseVisualLegendYaml(source: string): {
  config: VisualLegendYamlConfig | null;
  errors: string[];
} {
  const errors: string[] = [];
  let parsed: unknown;
  try {
    parsed = yaml.load(normalizeLlmYamlSource(source));
  } catch (error) {
    return {
      config: null,
      errors: [`YAML parse error: ${error instanceof Error ? error.message : String(error)}`],
    };
  }

  const root = asRecord(parsed);
  if (!root) {
    return { config: null, errors: ['visual-legend root must be an object'] };
  }

  const rawItems = root.items ?? root.rows ?? root.legend;
  if (!Array.isArray(rawItems) || rawItems.length === 0) {
    return { config: null, errors: ['visual-legend requires a non-empty items list'] };
  }

  const items: VisualLegendItem[] = [];
  rawItems.forEach((entry, index) => {
    const row = asRecord(entry);
    if (!row) {
      errors.push(`items[${index}] must be an object`);
      return;
    }
    const tone =
      normalizeBenchmarkTone(row.tone) ??
      normalizeBenchmarkTone(row.color) ??
      normalizeBenchmarkTone(row.code);
    const entity =
      readString(row.entity) ?? readString(row.label) ?? readString(row.name) ?? readString(row.title);
    const code = readString(row.code) ?? readString(row.badge) ?? readString(row.id);
    if (!tone) {
      errors.push(`items[${index}] requires a known tone/color`);
      return;
    }
    if (!entity) {
      errors.push(`items[${index}] requires entity`);
      return;
    }
    if (!code) {
      errors.push(`items[${index}] requires code`);
      return;
    }
    items.push({ tone, entity, code });
  });

  if (!items.length) {
    return { config: null, errors: errors.length ? errors : ['no valid legend items'] };
  }

  return {
    config: {
      title: readString(root.title),
      items,
      id: readString(root.id),
    },
    errors,
  };
}
