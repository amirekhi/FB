import type { FormSchema } from '@/gradian-ui/schema-manager/types/form-schema';

/**
 * Whether list/card/table/hierarchy should surface due date for this schema.
 * Matches form system-section behavior: due date is available when
 * `allowDataDueDate` is on, or when force is enabled (due date can be set while forced).
 */
export function schemaAllowsDueDateDisplay(
  schema: Pick<FormSchema, 'allowDataDueDate' | 'allowDataForce' | 'fields'> | null | undefined,
): boolean {
  if (!schema) return false;
  if (schema.allowDataDueDate === true) return true;
  if (schema.allowDataForce === true) return true;
  return Boolean(schema.fields?.some((field) => field.role === 'duedate'));
}

/** Normalize a raw due-date value to a displayable string or Date, or null. */
export function resolveRecordDueDateValue(
  data: Record<string, unknown> | null | undefined,
  schema?: Pick<FormSchema, 'fields' | 'allowDataDueDate' | 'allowDataForce'> | null,
): string | Date | null {
  if (!data) return null;

  const fieldDef = schema?.fields?.find(
    (field) => field.role === 'duedate' || field.name === 'dueDate' || field.name === 'duedate',
  );
  const raw =
    (fieldDef ? data[fieldDef.name] ?? data.dueDate ?? data.duedate : null) ??
    data.dueDate ??
    data.duedate ??
    data.expirationDate;

  if (!raw) return null;
  if (raw instanceof Date && !Number.isNaN(raw.getTime())) return raw;
  if (typeof raw === 'string' && raw.trim() !== '') {
    const parsed = new Date(raw);
    if (!Number.isNaN(parsed.getTime())) return raw;
  }
  return null;
}
