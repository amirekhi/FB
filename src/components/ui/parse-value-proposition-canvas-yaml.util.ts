import yaml from 'js-yaml';
import type {
  CustomerSegmentSide,
  ValueMapSide,
  ValuePropositionCanvasProps,
  ValuePropositionNote,
} from '@/components/ui/value-proposition-canvas';
import { normalizeLlmYamlSource } from '@/components/ui/normalize-llm-yaml.util';

export type ValuePropositionCanvasYamlConfig = ValuePropositionCanvasProps;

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

function noteTextFromRow(row: Record<string, unknown>): string | undefined {
  const direct =
    readString(row.text) ??
    readString(row.body) ??
    readString(row.label) ??
    readString(row.en) ??
    readString(asRecord(row.text)?.en);
  if (direct) return direct;

  // LLMs often emit Osterwalder sticky notes as title + description.
  const title = readString(row.title) ?? readString(row.name);
  const description =
    readString(row.description) ?? readString(row.desc) ?? readString(row.detail);
  if (title && description) return `${title} — ${description}`;
  return title ?? description;
}

function parseNotes(raw: unknown, field: string, errors: string[]): ValuePropositionNote[] {
  if (raw == null) return [];
  if (!Array.isArray(raw)) {
    errors.push(`${field} must be a list`);
    return [];
  }
  const notes: ValuePropositionNote[] = [];
  raw.forEach((entry, index) => {
    if (typeof entry === 'string' && entry.trim()) {
      notes.push({ text: entry.trim() });
      return;
    }
    const row = asRecord(entry);
    if (!row) {
      errors.push(`${field}[${index}] must be a string or object`);
      return;
    }
    const text = noteTextFromRow(row);
    if (!text) {
      errors.push(`${field}[${index}] requires text`);
      return;
    }
    notes.push({
      text,
      kind: readString(row.kind) ?? readString(row.type),
    });
  });
  return notes;
}

function parseValueMap(raw: unknown, errors: string[]): ValueMapSide {
  const row = asRecord(raw) ?? {};
  return {
    title: readString(row.title) ?? 'Value Map',
    subtitle: readString(row.subtitle) ?? readString(row.name),
    productsAndServices: parseNotes(
      row.productsAndServices ??
        row['products-and-services'] ??
        row.products ??
        row.services,
      'valueMap.productsAndServices',
      errors,
    ),
    gainCreators: parseNotes(
      row.gainCreators ?? row['gain-creators'] ?? row.gains,
      'valueMap.gainCreators',
      errors,
    ),
    painRelievers: parseNotes(
      row.painRelievers ?? row['pain-relievers'] ?? row.relievers,
      'valueMap.painRelievers',
      errors,
    ),
  };
}

function parseCustomerSegment(raw: unknown, errors: string[]): CustomerSegmentSide {
  const row = asRecord(raw) ?? {};
  return {
    title: readString(row.title) ?? 'Customer Segment',
    subtitle: readString(row.subtitle) ?? readString(row.name) ?? readString(row.segment),
    customerJobs: parseNotes(
      row.customerJobs ?? row['customer-jobs'] ?? row.jobs,
      'customerSegment.customerJobs',
      errors,
    ),
    gains: parseNotes(row.gains, 'customerSegment.gains', errors),
    pains: parseNotes(row.pains, 'customerSegment.pains', errors),
  };
}

export function parseValuePropositionCanvasFromRecord(root: Record<string, unknown>): {
  config?: ValuePropositionCanvasYamlConfig;
  errors: string[];
} {
  const errors: string[] = [];
  const valueMap = parseValueMap(
    root.valueMap ??
      root['value-map'] ??
      root.valueProposition ??
      root['value-proposition'] ??
      root.value,
    errors,
  );
  const customerSegment = parseCustomerSegment(
    root.customerSegment ??
      root['customer-segment'] ??
      root.customerProfile ??
      root['customer-profile'] ??
      root.customer ??
      root.segment,
    errors,
  );

  const hasAny =
    (valueMap.productsAndServices?.length ?? 0) +
      (valueMap.gainCreators?.length ?? 0) +
      (valueMap.painRelievers?.length ?? 0) +
      (customerSegment.customerJobs?.length ?? 0) +
      (customerSegment.gains?.length ?? 0) +
      (customerSegment.pains?.length ?? 0) >
    0;

  if (!hasAny) {
    errors.push('valueMap and customerSegment need at least one note');
  }

  if (errors.length > 0) {
    return { errors };
  }

  return {
    config: { valueMap, customerSegment },
    errors,
  };
}

export function parseValuePropositionCanvasYaml(source: string): {
  config?: ValuePropositionCanvasYamlConfig;
  errors: string[];
} {
  try {
    const loaded = yaml.load(normalizeLlmYamlSource(source));
    const root = asRecord(loaded);
    if (!root) {
      return { errors: ['YAML root must be an object'] };
    }
    return parseValuePropositionCanvasFromRecord(root);
  } catch (error) {
    return {
      errors: [error instanceof Error ? error.message : 'Invalid YAML'],
    };
  }
}
