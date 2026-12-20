import yaml from 'js-yaml';
import type {
  BusinessHierarchyLayer,
  BusinessHierarchyStackProps,
} from '@/components/ui/business-hierarchy-stack';
import { normalizeLlmYamlSource } from '@/components/ui/normalize-llm-yaml.util';

export type BusinessHierarchyYamlConfig = BusinessHierarchyStackProps;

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
 * Coerce list entries to plain strings.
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

function parseStringList(raw: unknown, field: string, errors: string[]): string[] {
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

function parsePractices(
  raw: unknown,
  field: string,
  errors: string[],
): Array<{ title: string; body: string }> {
  if (raw == null) return [];
  if (!Array.isArray(raw)) {
    errors.push(`${field} must be a list`);
    return [];
  }
  const out: Array<{ title: string; body: string }> = [];
  raw.forEach((entry, index) => {
    const row = asRecord(entry);
    if (!row) {
      errors.push(`${field}[${index}] must be an object`);
      return;
    }
    const title =
      readString(row.title) ?? readString(asRecord(row.title)?.en) ?? '';
    const body =
      readString(row.body) ??
      readString(row.text) ??
      readString(asRecord(row.body)?.en) ??
      '';
    if (!title || !body) {
      errors.push(`${field}[${index}] requires title and body`);
      return;
    }
    out.push({ title, body });
  });
  return out;
}

function parseLayers(raw: unknown, errors: string[]): BusinessHierarchyLayer[] {
  if (!Array.isArray(raw)) {
    errors.push('layers must be a list');
    return [];
  }
  const layers: BusinessHierarchyLayer[] = [];
  raw.forEach((entry, index) => {
    const row = asRecord(entry);
    if (!row) {
      errors.push(`layers[${index}] must be an object`);
      return;
    }
    const id = readString(row.id) ?? `layer-${index + 1}`;
    const title =
      readString(row.title) ?? readString(asRecord(row.title)?.en) ?? '';
    if (!title) {
      errors.push(`layers[${index}] requires title`);
      return;
    }
    layers.push({
      id,
      title,
      tag: readString(row.tag) ?? readString(asRecord(row.tag)?.en),
      question: readString(row.question) ?? readString(asRecord(row.question)?.en),
      icon: readString(row.icon),
      tone: readString(row.tone),
      outputs: parseStringList(row.outputs ?? row.items, `layers[${index}].outputs`, errors),
      detailTitle:
        readString(row.detailTitle) ??
        readString(row['detail-title']) ??
        readString(row.gradianTitle) ??
        readString(asRecord(row.gradianTitle)?.en),
      detailBody:
        readString(row.detailBody) ??
        readString(row['detail-body']) ??
        readString(row.gradianBody) ??
        readString(asRecord(row.gradianBody)?.en) ??
        readString(row.body),
      practices: parsePractices(row.practices, `layers[${index}].practices`, errors),
    });
  });
  return layers;
}

export function parseBusinessHierarchyFromRecord(root: Record<string, unknown>): {
  config?: BusinessHierarchyYamlConfig;
  errors: string[];
} {
  const errors: string[] = [];
  const layers = parseLayers(root.layers ?? root.stack ?? root.levels, errors);
  if (layers.length === 0 && errors.length === 0) {
    errors.push('layers must include at least one item');
  }
  if (errors.length > 0) return { errors };
  return {
    config: {
      layers,
      hideDetail: readBoolean(root.hideDetail ?? root['hide-detail'], false),
    },
    errors,
  };
}

export function parseBusinessHierarchyYaml(source: string): {
  config?: BusinessHierarchyYamlConfig;
  errors: string[];
} {
  try {
    const loaded = yaml.load(normalizeLlmYamlSource(source));
    const root = asRecord(loaded);
    if (!root) return { errors: ['YAML root must be an object'] };
    return parseBusinessHierarchyFromRecord(root);
  } catch (error) {
    return { errors: [error instanceof Error ? error.message : 'Invalid YAML'] };
  }
}
