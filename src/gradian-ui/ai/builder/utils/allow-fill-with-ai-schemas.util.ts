import { normalizeOptionArray } from '@/gradian-ui/form-builder/form-elements/utils/option-normalizer';
import {
  getDefaultLanguage,
  resolveDisplayLabel,
} from '@/gradian-ui/shared/utils/translation-utils';

/** Subset of KeyValueInputItem used for agent Fill-with-AI schema mappings (server-safe). */
export type AllowFillWithAiSchemaRow = {
  id: string;
  enabled?: boolean;
  key: string;
  label?: unknown;
  value?: unknown;
  componentType?: string;
  required?: boolean;
  inactive?: boolean;
  fieldConfig?: Record<string, unknown>;
};

export type AllowFillWithAiSchemaMapping = {
  id: string;
  schemaId: string;
  label: string;
  systemPrompt: string;
};

function newRowId(): string {
  return `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

/** Persist one mapping as a KeyValue row: key=schemaId, value=systemPrompt. */
export function createAllowFillWithAiSchemaMappingItem(
  partial: Partial<AllowFillWithAiSchemaRow> = {},
): AllowFillWithAiSchemaRow {
  const rawValue = partial.value;
  const value =
    rawValue == null
      ? ''
      : typeof rawValue === 'string' || typeof rawValue === 'number' || typeof rawValue === 'boolean'
        ? String(rawValue)
        : rawValue;

  return {
    id: partial.id ?? newRowId(),
    enabled: partial.enabled ?? true,
    key: String(partial.key ?? '').trim(),
    label: partial.label,
    value,
    componentType: partial.componentType ?? 'textarea',
    required: partial.required ?? false,
    inactive: partial.inactive ?? false,
    fieldConfig: partial.fieldConfig,
  };
}

/** Coerce legacy boolean / junk → []; keep mapping arrays for catalog persist. */
export function normalizeAllowFillWithAiSchemas(raw: unknown): AllowFillWithAiSchemaRow[] {
  if (!Array.isArray(raw)) return [];

  const asRows = raw
    .map((entry) => {
      if (!entry || typeof entry !== 'object') return null;
      const row = entry as Partial<AllowFillWithAiSchemaRow>;
      return createAllowFillWithAiSchemaMappingItem(row);
    })
    .filter((row): row is AllowFillWithAiSchemaRow => Boolean(row));

  // If KeyValue data-entry rows leaked at the top level (keys schema/systemPrompt),
  // regroup consecutive pairs into persisted mappings (key=schemaId, value=prompt).
  const looksLikeDataEntry =
    asRows.length > 0 &&
    asRows.every((row) => row.key === 'schema' || row.key === 'systemPrompt');
  if (looksLikeDataEntry) {
    const regrouped: AllowFillWithAiSchemaRow[] = [];
    for (let i = 0; i < asRows.length; ) {
      const slice = asRows.slice(i, i + 2);
      const hasSchema = slice.some((r) => r.key === 'schema');
      const hasPrompt = slice.some((r) => r.key === 'systemPrompt');
      if (hasSchema && hasPrompt && slice.length === 2) {
        const schemaRow = slice.find((r) => r.key === 'schema')!;
        const mappingId = String(schemaRow.id).replace(/-schema$/, '') || newRowId();
        regrouped.push(dataEntryRowsToMapping(slice, mappingId));
        i += 2;
        continue;
      }
      // Single orphan schema row
      if (slice[0]?.key === 'schema') {
        const schemaRow = slice[0];
        const mappingId = String(schemaRow.id).replace(/-schema$/, '') || newRowId();
        regrouped.push(dataEntryRowsToMapping([schemaRow], mappingId));
        i += 1;
        continue;
      }
      i += 1;
    }
    return regrouped;
  }

  return asRows;
}

export function resolveAllowFillWithAiSchemaMappings(
  rows: AllowFillWithAiSchemaRow[] | undefined,
  language?: string,
): AllowFillWithAiSchemaMapping[] {
  const lang = language ?? getDefaultLanguage();
  const defaultLang = getDefaultLanguage();
  const normalized = normalizeAllowFillWithAiSchemas(rows);

  return normalized
    .filter((row) => row.enabled !== false && row.inactive !== true)
    .map((row) => {
      const schemaId = String(row.key ?? '').trim();
      if (!schemaId || schemaId === 'schema' || schemaId === 'systemPrompt') return null;
      const label =
        resolveDisplayLabel(row.label ?? schemaId, lang, defaultLang) || schemaId;
      const systemPrompt =
        typeof row.value === 'string' ? row.value : String(row.value ?? '');
      return {
        id: row.id,
        schemaId,
        label,
        systemPrompt,
      };
    })
    .filter((row): row is AllowFillWithAiSchemaMapping => Boolean(row));
}

export function hasAllowFillWithAiSchemas(
  rows: AllowFillWithAiSchemaRow[] | boolean | undefined | null,
): boolean {
  if (rows === true) return false;
  if (!Array.isArray(rows)) return false;
  return resolveAllowFillWithAiSchemaMappings(rows).length > 0;
}

/** Fixed schema prompt first, then agent output (user cannot edit the fixed part). */
export function composeFillWithAiUserPrompt(
  systemPrompt: string | undefined,
  agentOutput: string,
): string {
  const fixed = (systemPrompt ?? '').trim();
  const output = agentOutput.trim();
  if (fixed && output) return `${fixed}\n\n${output}`;
  return fixed || output;
}

export function mappingToDataEntryRows(item: AllowFillWithAiSchemaRow): AllowFillWithAiSchemaRow[] {
  const schemaId = String(item.key ?? '').trim();
  const label =
    resolveDisplayLabel(item.label ?? schemaId, getDefaultLanguage(), getDefaultLanguage()) ||
    schemaId;

  return [
    createAllowFillWithAiSchemaMappingItem({
      id: `${item.id}-schema`,
      key: 'schema',
      label: 'Schema',
      componentType: 'picker',
      required: true,
      fieldConfig: {
        targetSchema: 'schemas',
        showAddButton: false,
        metadata: { allowMultiselect: false },
        colSpan: 4,
      },
      value: schemaId ? [{ id: schemaId, label: label || schemaId }] : [],
    }),
    createAllowFillWithAiSchemaMappingItem({
      id: `${item.id}-prompt`,
      key: 'systemPrompt',
      label: 'Default system prompt',
      componentType: 'textarea',
      fieldConfig: { colSpan: 4 },
      value: typeof item.value === 'string' ? item.value : String(item.value ?? ''),
    }),
  ];
}

export function dataEntryRowsToMapping(
  rows: AllowFillWithAiSchemaRow[],
  mappingId: string,
): AllowFillWithAiSchemaRow {
  const schemaRow = rows.find((row) => row.key === 'schema');
  const promptRow = rows.find((row) => row.key === 'systemPrompt');
  const selected = normalizeOptionArray(schemaRow?.value);
  const schemaId = selected[0]?.id ? String(selected[0].id).trim() : '';
  const label =
    (selected[0]?.label != null
      ? resolveDisplayLabel(selected[0].label, getDefaultLanguage(), getDefaultLanguage())
      : '') || schemaId;
  const systemPrompt =
    typeof promptRow?.value === 'string'
      ? promptRow.value
      : String(promptRow?.value ?? '');

  return createAllowFillWithAiSchemaMappingItem({
    id: mappingId,
    key: schemaId,
    label,
    value: systemPrompt,
  });
}

export function createEmptyAllowFillWithAiSchemaMapping(): AllowFillWithAiSchemaRow {
  return createAllowFillWithAiSchemaMappingItem({
    key: '',
    label: '',
    value: '',
  });
}
