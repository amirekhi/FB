import type { FormSchema } from '@/gradian-ui/schema-manager/types/form-schema';
import { ALLOWED_METADATA_KEYS_IN_DETAIL_PAGE } from '@/gradian-ui/shared/configs/ui-config';
import { humanizeFieldName } from '@/gradian-ui/shared/utils/field-label';
import { hasDisplayValue } from '@/gradian-ui/data-display/utils/value-display';

export type DetailPageExtraMetadataField = {
  id: string;
  name: string;
  label: string;
  component: string;
  value: unknown;
  includeTime?: boolean;
};

function getSchemaFieldNameSet(schema: FormSchema | undefined): Set<string> {
  const names = new Set<string>();
  if (!schema?.fields?.length) return names;
  for (const field of schema.fields) {
    if (field.name) names.add(field.name);
    if (field.id) names.add(field.id);
  }
  return names;
}

function hasMeaningfulMetadataValue(value: unknown): boolean {
  if (value === null || value === undefined) return false;
  if (typeof value === 'string') return value.trim() !== '';
  if (Array.isArray(value)) return value.length > 0;
  return true;
}

/** Infer a minimal field definition for `formatFieldValue` from key + value shape. */
export function inferDetailPageMetadataField(
  key: string,
  value: unknown,
): Omit<DetailPageExtraMetadataField, 'value'> {
  const label = humanizeFieldName(key);

  if (
    typeof value === 'boolean' ||
    (key.startsWith('is') && key.length > 2 && key[2] === key[2].toUpperCase()) ||
    (key.startsWith('has') && key.length > 3 && key[3] === key[3].toUpperCase())
  ) {
    return { id: key, name: key, label, component: 'checkbox' };
  }

  if (
    key.endsWith('At') ||
    key.endsWith('Date') ||
    key === 'publishedAt' ||
    (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}/.test(value))
  ) {
    const includeTime =
      key.endsWith('At') ||
      (typeof value === 'string' && /T\d{2}:\d{2}/.test(value));
    return {
      id: key,
      name: key,
      label,
      component: includeTime ? 'datetime' : 'date',
      includeTime,
    };
  }

  if (typeof value === 'number') {
    return { id: key, name: key, label, component: 'number' };
  }

  if (typeof value === 'object' && value !== null) {
    return { id: key, name: key, label, component: 'json' };
  }

  return { id: key, name: key, label, component: 'text' };
}

/**
 * Allowed metadata keys present on `data` but not declared on the schema.
 * Order follows `ALLOWED_METADATA_KEYS_IN_DETAIL_PAGE`.
 */
export function getDetailPageExtraMetadataFields(
  data: Record<string, unknown> | null | undefined,
  schema: FormSchema | undefined,
  allowedKeys: readonly string[] = ALLOWED_METADATA_KEYS_IN_DETAIL_PAGE,
): DetailPageExtraMetadataField[] {
  if (!data || typeof data !== 'object') return [];

  const schemaNames = getSchemaFieldNameSet(schema);
  const fields: DetailPageExtraMetadataField[] = [];

  for (const key of allowedKeys) {
    if (schemaNames.has(key)) continue;
    const value = data[key];
    if (!hasMeaningfulMetadataValue(value) && !hasDisplayValue(value)) continue;

    fields.push({
      ...inferDetailPageMetadataField(key, value),
      value,
    });
  }

  return fields;
}
