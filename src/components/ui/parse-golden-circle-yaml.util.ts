import yaml from 'js-yaml';
import type {
  GoldenCircleLayer,
  GoldenCircleLayerId,
  GoldenCircleProps,
} from '@/components/ui/golden-circle';
import { normalizeLlmYamlSource } from '@/components/ui/normalize-llm-yaml.util';

export type GoldenCircleYamlConfig = GoldenCircleProps;

const LAYER_IDS = new Set<GoldenCircleLayerId>(['why', 'how', 'what']);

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
  const row = asRecord(value);
  if (!row) return undefined;
  return (
    readString(row.en) ??
    readString(row.fa) ??
    readString(row.label) ??
    readString(row.text) ??
    readString(row.value)
  );
}

function parseLayerId(raw: unknown, index: number): GoldenCircleLayerId | null {
  const id = readString(raw)?.toLowerCase();
  if (id && LAYER_IDS.has(id as GoldenCircleLayerId)) return id as GoldenCircleLayerId;
  // Explicit unknown id (e.g. scale-up) — skip; Golden Circle only has why/how/what.
  if (id) return null;
  // Missing id: map by position for the classic three rings.
  const fallback = (['why', 'how', 'what'] as const)[index];
  return fallback ?? null;
}

function parseLayers(raw: unknown, errors: string[]): GoldenCircleLayer[] {
  if (!Array.isArray(raw)) {
    errors.push('layers must be a list of why / how / what items');
    return [];
  }
  const layers: GoldenCircleLayer[] = [];
  const seen = new Set<GoldenCircleLayerId>();
  raw.forEach((entry, index) => {
    const row = asRecord(entry);
    if (!row) {
      // Soft-skip non-objects so one bad LLM row does not blank the whole embed.
      return;
    }
    const id = parseLayerId(row.id, index);
    if (!id) return;
    if (seen.has(id)) return;
    seen.add(id);
    const label = readString(row.label) ?? id.toUpperCase();
    const title = readString(row.title);
    const body = readString(row.body) ?? readString(row.description) ?? readString(row.text);
    if (!title || !body) return;
    layers.push({ id, label, title, body });
  });
  return layers;
}

export function parseGoldenCircleFromRecord(root: Record<string, unknown>): {
  config?: GoldenCircleYamlConfig;
  errors: string[];
} {
  const errors: string[] = [];
  const title = readString(root.title);
  if (!title) errors.push('title is required');

  const layers = parseLayers(root.layers ?? root.rings ?? root.items, errors);
  if (layers.length === 0 && errors.length === 0) {
    errors.push('layers must include at least one why / how / what item');
  }

  if (errors.length > 0 || !title) return { errors };

  return {
    config: {
      eyebrow: readString(root.eyebrow) ?? readString(root['eyebrow-text']),
      title,
      subtitle: readString(root.subtitle) ?? readString(root.description),
      layers,
      id: readString(root.id),
    },
    errors,
  };
}

export function parseGoldenCircleYaml(source: string): {
  config?: GoldenCircleYamlConfig;
  errors: string[];
} {
  try {
    const loaded = yaml.load(normalizeLlmYamlSource(source));
    const root = asRecord(loaded);
    if (!root) return { errors: ['YAML root must be an object'] };
    return parseGoldenCircleFromRecord(root);
  } catch (error) {
    return { errors: [error instanceof Error ? error.message : 'Invalid YAML'] };
  }
}
