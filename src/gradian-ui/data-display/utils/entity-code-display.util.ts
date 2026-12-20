import { getSingleValueByRole } from '@/gradian-ui/form-builder/form-elements/utils/field-resolver';
import {
  ENTITY_CODE_FIELD_NAME,
  isEntityCodeFieldName,
} from '@/gradian-ui/schema-manager/utils/builder-utils';
import type { FormSchema } from '@/gradian-ui/schema-manager/types/form-schema';

/** Whether list/card/hierarchy views should show a code badge for this schema. */
export function schemaHasCodeDisplay(schema?: FormSchema | null): boolean {
  if (!schema) return false;
  if (schema.allowDataEntityCode === true) return true;
  return (schema.fields ?? []).some((field) => field.role === 'code');
}

/** Resolve display code from role `code` field or `entityCode` data when enabled. */
export function resolveEntityCodeDisplayValue(
  schema: FormSchema | null | undefined,
  data: Record<string, unknown> | null | undefined,
): string {
  if (!schema || data == null) return '';

  const fromRole = getSingleValueByRole(schema, data, 'code', '');
  if (fromRole != null && String(fromRole).trim() !== '') {
    return String(fromRole).trim();
  }

  if (schema.allowDataEntityCode === true) {
    const raw = data[ENTITY_CODE_FIELD_NAME];
    if (raw != null && String(raw).trim() !== '') {
      return String(raw).trim();
    }
  }

  return '';
}

export function isEntityCodeTableField(field: { name?: string; role?: string } | null | undefined): boolean {
  if (!field) return false;
  return isEntityCodeFieldName(field.name) || field.role === 'code';
}

/** True when schema generates entity codes via `serializationStrategy` (not manual entry). */
export function schemaHasSerializationStrategy(schema?: FormSchema | null): boolean {
  return schema?.serializationStrategy != null && typeof schema.serializationStrategy === 'object';
}

/**
 * Entity code must stay read-only in quick edit when the schema uses a serialization strategy.
 * Covers `entityCode` and the pinned allowDataEntityCode / role=`code` column.
 */
export function isEntityCodeLockedBySerialization(
  schema: FormSchema | null | undefined,
  field: { name?: string; role?: string } | null | undefined,
): boolean {
  if (!schemaHasSerializationStrategy(schema) || !field) return false;
  if (isEntityCodeFieldName(field.name)) return true;
  if (schema?.allowDataEntityCode === true && isEntityCodeTableField(field)) return true;
  return false;
}

/** Resolve `/page/{schemaId}/{recordId}` (or explicit `recordPageHref`) for entity record links. */
export function resolveEntityRecordPageHref(
  row: Record<string, unknown> | null | undefined,
  schema?: FormSchema | null,
): string | undefined {
  if (!row) return undefined;

  const recordHref =
    typeof row.recordPageHref === 'string' ? row.recordPageHref.trim() : '';
  if (recordHref) return recordHref;

  const crmSchemaId =
    typeof row.crmSchemaId === 'string' ? row.crmSchemaId.trim() : '';
  const crmInstanceId =
    typeof row.crmInstanceId === 'string' ? row.crmInstanceId.trim() : '';
  if (crmSchemaId && crmInstanceId) {
    return `/page/${crmSchemaId}/${encodeURIComponent(crmInstanceId)}`;
  }

  const schemaId = schema?.id?.trim() ?? '';
  const recordId = row.id != null ? String(row.id).trim() : '';
  if (schemaId && recordId) {
    return `/page/${schemaId}/${encodeURIComponent(recordId)}`;
  }

  return undefined;
}
