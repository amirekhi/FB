import type { KeyValueInputItem } from '@/gradian-ui/form-builder/form-elements/components/KeyValueInput';
import {
  KEY_VALUE_DATA_SCHEMA_ID,
  KEY_VALUE_DATA_NODE_META_KEYS,
} from '@/gradian-ui/shared/constants/key-value-relations.constants';
import { getDefaultLanguage, resolveDisplayLabel } from '@/gradian-ui/shared/utils/translation-utils';

/** Scalar field values stored on a Tier-2 key-value-data node (excludes linkage metadata). */
export function extractKeyValueDataFieldValues(
  node: Record<string, unknown> | null | undefined,
): Record<string, unknown> {
  if (!node || typeof node !== 'object') return {};
  const values: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(node)) {
    if (KEY_VALUE_DATA_NODE_META_KEYS.has(key)) continue;
    values[key] = value;
  }
  return values;
}

const PICKER_RESOLVE_COMPONENTS = new Set([
  'select',
  'picker',
  'popup-picker',
  'popuppicker',
  'popup-picker-input',
  'pickerinput',
  'picker-input',
  'checkbox-list',
  'checkboxlist',
  'checkbox_list',
]);

function normalizeKeyValueComponentType(componentType?: string): string {
  return (componentType || 'text').trim().toLowerCase().replace(/_/g, '-');
}

export type KeyValuePickerEntityResolver = (
  targetSchema: string,
  entityId: string,
) => Record<string, unknown> | null | undefined;

export type KeyValueDisplayResolveOptions = {
  language?: string;
  defaultLang?: string;
  resolvePickerEntity?: KeyValuePickerEntityResolver;
};

function extractPickerEntityIds(value: unknown): string[] {
  if (value == null) return [];
  if (typeof value === 'string') {
    const trimmed = value.trim();
    return trimmed ? [trimmed] : [];
  }
  if (Array.isArray(value)) {
    return value.flatMap((entry) => extractPickerEntityIds(entry));
  }
  if (typeof value === 'object') {
    const record = value as Record<string, unknown>;
    const id = String(record.id ?? record.value ?? '').trim();
    return id ? [id] : [];
  }
  return [];
}

function entityRecordDisplayLabel(
  record: Record<string, unknown>,
  language?: string,
  defaultLang?: string,
): string {
  const label = record.label ?? record.name ?? record.title;
  const resolved = resolveDisplayLabel(label, language, defaultLang).trim();
  if (resolved) return resolved;
  const id = String(record.id ?? '').trim();
  return id;
}

function resolveStaticOptionLabels(
  value: unknown,
  options: unknown,
  language?: string,
  defaultLang?: string,
): string[] {
  if (!Array.isArray(options) || options.length === 0) return [];
  const ids = extractPickerEntityIds(value);
  if (!ids.length) return [];

  return ids
    .map((id) => {
      const option = options.find(
        (entry) =>
          entry &&
          typeof entry === 'object' &&
          String((entry as Record<string, unknown>).value ?? (entry as Record<string, unknown>).id ?? '').trim() ===
            id,
      ) as Record<string, unknown> | undefined;
      if (!option) return '';
      return (
        resolveDisplayLabel(
          option.label ?? option.name ?? option.value ?? option.id,
          language,
          defaultLang,
        ).trim() || id
      );
    })
    .filter(Boolean);
}

function rowNeedsPickerResolution(row: KeyValueInputItem): boolean {
  const componentId = normalizeKeyValueComponentType(row.componentType);
  if (PICKER_RESOLVE_COMPONENTS.has(componentId)) return true;
  const fieldConfig = row.fieldConfig ?? {};
  return Boolean(fieldConfig.targetSchema || fieldConfig.referenceSchema);
}

function resolvePickerFieldDisplay(
  value: unknown,
  row: KeyValueInputItem,
  language?: string,
  defaultLang?: string,
  resolvePickerEntity?: KeyValuePickerEntityResolver,
): string {
  const fieldConfig = row.fieldConfig ?? {};
  const staticLabels = resolveStaticOptionLabels(
    value,
    fieldConfig.options,
    language,
    defaultLang,
  );
  if (staticLabels.length > 0) return staticLabels.join(', ');

  const targetSchema = String(fieldConfig.targetSchema ?? '').trim();
  if (!targetSchema || !resolvePickerEntity) return '';

  const ids = extractPickerEntityIds(value);
  if (!ids.length) return '';

  const labels = ids
    .map((id) => {
      const entity = resolvePickerEntity(targetSchema, id);
      if (!entity) return '';
      return entityRecordDisplayLabel(entity, language, defaultLang);
    })
    .filter(Boolean);

  return labels.join(', ');
}

export function coerceKeyValueScalarDisplay(value: unknown): string {
  if (value == null) return '';
  if (typeof value === 'string') return value.trim();
  if (typeof value === 'number' || typeof value === 'boolean') return String(value);
  if (Array.isArray(value)) {
    const parts = value
      .map((entry) => coerceKeyValueScalarDisplay(entry))
      .filter(Boolean);
    return parts.join(', ');
  }
  if (typeof value === 'object') {
    const record = value as Record<string, unknown>;
    const label = record.label ?? record.name ?? record.title ?? record.id;
    if (label != null) {
      const resolved = resolveDisplayLabel(label).trim();
      if (resolved && resolved !== String(record.id ?? '').trim()) return resolved;
    }
    const id = record.id;
    if (id != null && String(id).trim()) return String(id).trim();
  }
  return resolveDisplayLabel(value).trim();
}

/** Resolve a checklist sub-field value for graph titles and compact read-only display. */
export function coerceKeyValueFieldDisplay(
  value: unknown,
  row: KeyValueInputItem | undefined,
  options?: KeyValueDisplayResolveOptions,
): string {
  const language = options?.language ?? getDefaultLanguage();
  const defaultLang = options?.defaultLang ?? getDefaultLanguage();

  if (row && rowNeedsPickerResolution(row)) {
    const resolved = resolvePickerFieldDisplay(
      value,
      row,
      language,
      defaultLang,
      options?.resolvePickerEntity,
    );
    if (resolved) return resolved;
  }

  return coerceKeyValueScalarDisplay(value);
}

/** Human-readable one-line title for graph nodes / list rows from checklist defs + stored values. */
export function buildKeyValueDataDisplayTitle(
  node: Record<string, unknown>,
  definitions: KeyValueInputItem[],
  language?: string,
  defaultLang?: string,
  resolveOptions?: Pick<KeyValueDisplayResolveOptions, 'resolvePickerEntity'>,
): string {
  const lang = language ?? getDefaultLanguage();
  const fallbackLang = defaultLang ?? getDefaultLanguage();
  const displayOptions: KeyValueDisplayResolveOptions = {
    language: lang,
    defaultLang: fallbackLang,
    resolvePickerEntity: resolveOptions?.resolvePickerEntity,
  };
  const values = extractKeyValueDataFieldValues(node);
  const parts: string[] = [];

  for (const row of definitions) {
    if (row.enabled === false || row.inactive === true) continue;
    const key = String(row.key ?? '').trim();
    if (!key || !Object.prototype.hasOwnProperty.call(values, key)) continue;
    const label =
      resolveDisplayLabel(row.label, lang, fallbackLang).trim() || key;
    const display = coerceKeyValueFieldDisplay(values[key], row, displayOptions);
    if (!display) continue;
    parts.push(`${label}: ${display}`);
  }

  if (parts.length > 0) return parts.join(' · ');

  const fallbackParts = Object.entries(values)
    .map(([key, value]) => {
      const display = coerceKeyValueScalarDisplay(value);
      return display ? `${key}: ${display}` : '';
    })
    .filter(Boolean);
  if (fallbackParts.length > 0) return fallbackParts.join(' · ');

  const instanceId = String(node.instanceId ?? '').trim();
  if (instanceId) return instanceId;

  return String(node.id ?? '').trim();
}

export function isKeyValueDataSchemaId(schemaId: string | null | undefined): boolean {
  return String(schemaId ?? '').trim() === KEY_VALUE_DATA_SCHEMA_ID;
}

export const KEY_VALUE_DATA_DISPLAY_TITLE_KEY = '__kvDisplayTitle';

export function attachKeyValueDataDisplayTitle(
  node: Record<string, unknown>,
  definitions: KeyValueInputItem[],
  language?: string,
  defaultLang?: string,
  resolveOptions?: Pick<KeyValueDisplayResolveOptions, 'resolvePickerEntity'>,
): Record<string, unknown> {
  const title = buildKeyValueDataDisplayTitle(
    node,
    definitions,
    language,
    defaultLang,
    resolveOptions,
  );
  if (!title) return node;
  return { ...node, [KEY_VALUE_DATA_DISPLAY_TITLE_KEY]: title };
}
