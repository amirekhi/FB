import yaml from 'js-yaml';
import type {
  BusinessModelCanvasBlock,
  BusinessModelCanvasProps,
} from '@/components/ui/business-model-canvas';
import { normalizeLlmYamlSource } from '@/components/ui/normalize-llm-yaml.util';

export type BusinessModelCanvasYamlConfig = BusinessModelCanvasProps;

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

/**
 * Coerce sticky-note list entries to plain strings.
 * LLMs often emit `- TBD: note` which YAML parses as `{ TBD: "note" }`.
 */
function coerceListItemString(entry: unknown): string | undefined {
  if (typeof entry === 'string' && entry.trim()) return entry.trim();
  if (typeof entry === 'number' || typeof entry === 'boolean') return String(entry);
  const row = asRecord(entry);
  if (!row) return undefined;
  const known =
    readString(row.text) ??
    readString(row.en) ??
    readString(row.label) ??
    readString(row.fa) ??
    readString(asRecord(row.text)?.en);
  if (known) return known;
  const keys = Object.keys(row);
  if (keys.length === 1) {
    const key = keys[0]!;
    const val = row[key];
    if (typeof val === 'string' && val.trim()) return `${key}: ${val.trim()}`;
    if (typeof val === 'number' || typeof val === 'boolean') return `${key}: ${val}`;
    if (val == null) return key;
  }
  return undefined;
}

function parseItems(raw: unknown, field: string, errors: string[]): string[] {
  if (raw == null) return [];
  if (!Array.isArray(raw)) {
    errors.push(`${field} must be a list`);
    return [];
  }
  const out: string[] = [];
  raw.forEach((entry, index) => {
    const text = coerceListItemString(entry);
    if (!text) {
      errors.push(`${field}[${index}] must be a non-empty string`);
      return;
    }
    out.push(text);
  });
  return out;
}

function parseBlocks(raw: unknown, errors: string[]): BusinessModelCanvasBlock[] {
  if (!Array.isArray(raw)) {
    errors.push('blocks must be a list');
    return [];
  }
  const blocks: BusinessModelCanvasBlock[] = [];
  raw.forEach((entry, index) => {
    const row = asRecord(entry);
    if (!row) {
      errors.push(`blocks[${index}] must be an object`);
      return;
    }
    const id = readString(row.id) ?? `block-${index + 1}`;
    const title =
      readString(row.title) ?? readString(asRecord(row.title)?.en) ?? '';
    if (!title) {
      errors.push(`blocks[${index}] requires title`);
      return;
    }
    blocks.push({
      id,
      title,
      prompt: readString(row.prompt) ?? readString(asRecord(row.prompt)?.en),
      icon: readString(row.icon),
      tone: readString(row.tone),
      items: parseItems(row.items ?? row.notes, `blocks[${index}].items`, errors),
    });
  });
  return blocks;
}

export function parseBusinessModelCanvasFromRecord(root: Record<string, unknown>): {
  config?: BusinessModelCanvasYamlConfig;
  errors: string[];
} {
  const errors: string[] = [];
  const meta = asRecord(root.meta) ?? {};
  const attribution = asRecord(root.attribution) ?? {};
  const blocks = parseBlocks(root.blocks ?? root.canvas, errors);

  if (blocks.length === 0 && errors.length === 0) {
    errors.push('blocks must include at least one item');
  }
  if (errors.length > 0) return { errors };

  return {
    config: {
      title: readString(root.title),
      subtitle: readString(root.subtitle) ?? readString(root.description),
      designedFor:
        readString(root.designedFor) ??
        readString(root['designed-for']) ??
        readString(meta.designedFor) ??
        readString(asRecord(meta.designedFor)?.en),
      designedBy:
        readString(root.designedBy) ??
        readString(root['designed-by']) ??
        readString(meta.designedBy) ??
        readString(asRecord(meta.designedBy)?.en),
      version: readString(root.version) ?? readString(meta.version) ?? readString(asRecord(meta.version)?.en),
      attributionLabel:
        readString(root.attributionLabel) ??
        readString(attribution.label) ??
        readString(asRecord(attribution.label)?.en),
      attributionHref: readString(root.attributionHref) ?? readString(attribution.href),
      blocks,
    },
    errors,
  };
}

export function parseBusinessModelCanvasYaml(source: string): {
  config?: BusinessModelCanvasYamlConfig;
  errors: string[];
} {
  try {
    const loaded = yaml.load(normalizeLlmYamlSource(source));
    const root = asRecord(loaded);
    if (!root) return { errors: ['YAML root must be an object'] };
    return parseBusinessModelCanvasFromRecord(root);
  } catch (error) {
    return { errors: [error instanceof Error ? error.message : 'Invalid YAML'] };
  }
}
