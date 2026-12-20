/**
 * Parse / merge helpers for KeyValueInput AI responses
 * (Markdown with a `structure` + `data` YAML fence).
 */

import yaml from 'js-yaml';
import { ulid } from 'ulid';

import {
  resolveKeyValueRowComponentType,
  resolveKeyValueRowAutoFillInCopy,
  resolveKeyValueRowIncludeInCopy,
  resolveKeyValueRowRequired,
  resolveKeyValueRowUnique,
  sanitizeKeyValueRowFieldConfig,
  type KeyValueRowFieldConfig,
} from '@/gradian-ui/schema-manager/utils/field-data-source-utils';
import { preservePickerDisplayValue } from '@/gradian-ui/shared/utils/picker-field-storage.util';
import { generateKeyValueRandomRowKey } from './key-value-input-utils';
import { coerceKeyValueComponentType } from './key-value-field-config';

export type KeyValueAiStructureItem = {
  key?: string;
  id?: string;
  label?: unknown;
  componentType?: string;
  component?: string;
  required?: boolean;
  inactive?: boolean;
  includeInCopy?: boolean;
  autoFillInCopy?: boolean;
  unique?: boolean;
  value?: unknown;
  options?: unknown;
  fieldConfig?: KeyValueRowFieldConfig | Record<string, unknown>;
  [key: string]: unknown;
};

export type KeyValueAiParsedYaml = {
  structure: KeyValueAiStructureItem[];
  data: Record<string, unknown>;
};

/** Minimal row shape used by merge/apply (matches KeyValueInputItem). */
export type KeyValueAiRow = {
  id: string;
  enabled: boolean;
  key: string;
  label?: unknown;
  value: unknown;
  componentType?: string;
  required?: boolean;
  inactive?: boolean;
  includeInCopy?: boolean;
  autoFillInCopy?: boolean;
  unique?: boolean;
  fieldConfig?: KeyValueRowFieldConfig;
};

export type ApplyKeyValueAiResultOptions = {
  useRandomKey?: boolean;
  allowedComponentTypes?: string[];
};

/** Extract YAML body from a markdown/raw AI response (prefers ```yaml fences). */
export function extractYamlFromAiResponse(response: string): string {
  const trimmed = response.trim();
  if (!trimmed) return '';

  const yamlFence = trimmed.match(/```(?:yaml|yml)\s*\n([\s\S]*?)```/i);
  if (yamlFence) return yamlFence[1].trim();

  const anyFence = trimmed.match(/```(?:[\w-]*)\s*\n([\s\S]*?)```/i);
  if (anyFence) {
    const body = anyFence[1].trim();
    if (/^(structure|data)\s*:/m.test(body)) return body;
  }

  const wholeFence = trimmed.match(/^```(?:[\w-]*)?\s*\n?([\s\S]*?)\n?```$/i);
  if (wholeFence) return wholeFence[1].trim();

  return trimmed;
}

export function stripYamlFence(text: string): string {
  return extractYamlFromAiResponse(text);
}

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value && typeof value === 'object' && !Array.isArray(value));
}

function normalizeLabel(label: unknown, fallbackKey: string): unknown {
  if (typeof label === 'string') return label;
  if (Array.isArray(label)) return label;
  if (fallbackKey) return fallbackKey;
  return '';
}

/** Normalize select options to `{ id, label, value }` (Select filters out rows without `id`). */
export function normalizeKeyValueSelectOptions(
  options: unknown,
): Array<Record<string, unknown>> | undefined {
  if (!Array.isArray(options) || options.length === 0) return undefined;

  const normalized: Array<Record<string, unknown>> = [];
  for (const opt of options) {
    if (typeof opt === 'string' || typeof opt === 'number') {
      const id = String(opt);
      normalized.push({ id, label: id, value: id });
      continue;
    }
    if (!isPlainRecord(opt)) continue;
    const id =
      opt.id != null ? String(opt.id) : opt.value != null ? String(opt.value) : '';
    if (!id) continue;
    normalized.push({
      ...opt,
      id,
      label: opt.label ?? id,
      value: opt.value ?? id,
    });
  }

  return normalized.length > 0 ? normalized : undefined;
}

/** @deprecated Prefer {@link normalizeKeyValueSelectOptions}. */
function normalizeOptions(options: unknown): Array<Record<string, unknown>> | undefined {
  return normalizeKeyValueSelectOptions(options);
}

export function parseKeyValueAiYaml(text: string): KeyValueAiParsedYaml {
  const yamlText = extractYamlFromAiResponse(text);
  if (!yamlText) {
    return { structure: [], data: {} };
  }

  let parsed: unknown;
  try {
    parsed = yaml.load(yamlText);
  } catch {
    throw new Error('Invalid YAML in AI response');
  }

  if (!isPlainRecord(parsed)) {
    return { structure: [], data: {} };
  }

  const structureRaw = parsed.structure;
  const structure = Array.isArray(structureRaw)
    ? structureRaw.filter((item): item is KeyValueAiStructureItem => isPlainRecord(item))
    : [];

  const dataRaw = parsed.data;
  const data = isPlainRecord(dataRaw) ? { ...dataRaw } : {};

  return { structure, data };
}

export function structureItemsToKeyValueRows(
  items: KeyValueAiStructureItem[],
  options?: ApplyKeyValueAiResultOptions,
): KeyValueAiRow[] {
  const keysInUse = new Set<string>();
  const useRandomKey = options?.useRandomKey === true;

  return items.map((item) => {
    let key =
      typeof item.key === 'string'
        ? item.key.trim()
        : typeof item.id === 'string'
          ? item.id.trim()
          : '';

    if (!key && useRandomKey) {
      key = generateKeyValueRandomRowKey(keysInUse);
    }

    if (key) keysInUse.add(key);

    const fieldConfigBase = isPlainRecord(item.fieldConfig)
      ? { ...(item.fieldConfig as KeyValueRowFieldConfig) }
      : ({} as KeyValueRowFieldConfig);

    const normalizedOptions = normalizeOptions(item.options);
    if (normalizedOptions) {
      (fieldConfigBase as Record<string, unknown>).options = normalizedOptions;
    }

    for (const passthrough of [
      'targetSchema',
      'referenceSchema',
      'referenceRelationTypeId',
      'referenceEntityId',
      'sourceUrl',
      'queryParams',
    ] as const) {
      if (item[passthrough] != null && (fieldConfigBase as Record<string, unknown>)[passthrough] == null) {
        (fieldConfigBase as Record<string, unknown>)[passthrough] = item[passthrough];
      }
    }

    const hasFieldConfig = Object.keys(fieldConfigBase).length > 0;

    return sanitizeKeyValueRowFieldConfig({
      id: typeof item.id === 'string' && item.id.startsWith('kv-') ? item.id : `kv-${ulid()}`,
      enabled: true,
      key,
      label: normalizeLabel(item.label, key),
      value: item.value ?? '',
      componentType: coerceKeyValueComponentType(
        resolveKeyValueRowComponentType(item),
        options?.allowedComponentTypes,
      ),
      required: resolveKeyValueRowRequired({
        ...item,
        required: item.required !== undefined ? item.required : true,
      }),
      inactive: item.inactive === true,
      includeInCopy: resolveKeyValueRowIncludeInCopy(item),
      autoFillInCopy: resolveKeyValueRowAutoFillInCopy(item),
      unique: resolveKeyValueRowUnique(item),
      fieldConfig: hasFieldConfig ? fieldConfigBase : undefined,
    }) as KeyValueAiRow;
  });
}

export function mergeKeyValueRowsByKey(
  existing: KeyValueAiRow[],
  incoming: KeyValueAiRow[],
): KeyValueAiRow[] {
  const result = existing.map((row) => ({ ...row }));
  const indexByKey = new Map<string, number>();

  result.forEach((row, index) => {
    const key = row.key.trim();
    if (key) indexByKey.set(key, index);
  });

  for (const next of incoming) {
    const key = next.key.trim();
    if (key && indexByKey.has(key)) {
      const index = indexByKey.get(key)!;
      const previous = result[index];
      result[index] = {
        ...previous,
        ...next,
        id: previous.id,
        key,
        value: preservePickerDisplayValue(previous.value, next.value, next.componentType),
      };
      continue;
    }

    result.push({ ...next });
    if (key) indexByKey.set(key, result.length - 1);
  }

  return result;
}

function applyDataToRows(
  rows: KeyValueAiRow[],
  data: Record<string, unknown>,
): KeyValueAiRow[] {
  if (!data || Object.keys(data).length === 0) return rows;

  return rows.map((row) => {
    const key = row.key.trim();
    if (!key || !Object.prototype.hasOwnProperty.call(data, key)) return row;
    const incoming = data[key];
    return {
      ...row,
      value: preservePickerDisplayValue(row.value, incoming, row.componentType),
    };
  });
}

export function applyKeyValueAiResult(
  existingRows: KeyValueAiRow[],
  parsed: KeyValueAiParsedYaml,
  options?: ApplyKeyValueAiResultOptions,
): KeyValueAiRow[] {
  const structureRows = structureItemsToKeyValueRows(parsed.structure, options);
  const merged = mergeKeyValueRowsByKey(existingRows, structureRows);
  return applyDataToRows(merged, parsed.data);
}
