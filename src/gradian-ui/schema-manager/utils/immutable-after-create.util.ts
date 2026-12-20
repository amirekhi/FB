import type { FormField } from '../types/form-schema';
import { componentIsLetterTemplate, isLetterTemplateFromEntityType } from './field-data-source-utils';

/** True when the field is marked as write-once (settable on create, locked afterwards). */
export function isFieldImmutableAfterCreate(
  field: (Partial<FormField> & { validation?: unknown }) | null | undefined,
): boolean {
  if (!field) return false;
  if (field.immutableAfterCreate === true) return true;
  const validation = field.validation;
  return Boolean(
    validation &&
      typeof validation === 'object' &&
      (validation as Record<string, unknown>).immutableAfterCreate === true,
  );
}

/** Empty = unset (null/undefined/blank string/empty array or object). */
export function isImmutableFieldValueEmpty(value: unknown): boolean {
  if (value === null || value === undefined) return true;
  if (typeof value === 'string') return value.trim() === '';
  if (Array.isArray(value)) return value.length === 0;
  if (typeof value === 'object') return Object.keys(value as object).length === 0;
  return false;
}

function comparableValue(value: unknown): string {
  const normalize = (item: unknown): unknown => {
    if (Array.isArray(item)) return item.map(normalize);
    if (item && typeof item === 'object') {
      const record = item as Record<string, unknown>;
      // Picker/reference values compare by id.
      if (record.id !== undefined && record.id !== null) return String(record.id);
      return record;
    }
    return item;
  };
  return JSON.stringify(normalize(value));
}

export function areImmutableFieldValuesEqual(a: unknown, b: unknown): boolean {
  return comparableValue(a) === comparableValue(b);
}

/**
 * Names of immutable fields whose incoming value differs from an already-set stored value.
 * Fields that are still empty in storage may be set once.
 */
/** `templateId` of a letter-template usage value (object or JSON string), or ''. */
function readLetterTemplateId(value: unknown): string {
  let parsed = value;
  if (typeof parsed === 'string') {
    try {
      parsed = JSON.parse(parsed);
    } catch {
      return '';
    }
  }
  if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
    return String((parsed as Record<string, unknown>).templateId ?? '').trim();
  }
  return '';
}

export function findImmutableFieldViolations(
  fields: ReadonlyArray<Partial<FormField> & { name: string }> | undefined,
  existing: Record<string, unknown> | null | undefined,
  incoming: Record<string, unknown> | null | undefined,
): string[] {
  if (!fields || !existing || !incoming) return [];
  const violations: string[] = [];
  for (const field of fields) {
    if (!isFieldImmutableAfterCreate(field)) continue;
    if (!Object.prototype.hasOwnProperty.call(incoming, field.name)) continue;
    // Letter-template fields lock only the chosen template; filled values stay editable.
    if (componentIsLetterTemplate(field.component)) {
      const storedTemplateId = readLetterTemplateId(existing[field.name]);
      if (storedTemplateId && storedTemplateId !== readLetterTemplateId(incoming[field.name])) {
        violations.push(field.name);
      }
      // When the template follows the entity type, the entity type is locked together with it.
      if (
        isLetterTemplateFromEntityType(field) &&
        Object.prototype.hasOwnProperty.call(incoming, 'entityType') &&
        !violations.includes('entityType') &&
        !isImmutableFieldValueEmpty(existing.entityType) &&
        !areImmutableFieldValuesEqual(existing.entityType, incoming.entityType)
      ) {
        violations.push('entityType');
      }
      continue;
    }
    const stored = existing[field.name];
    if (isImmutableFieldValueEmpty(stored)) continue;
    if (!areImmutableFieldValuesEqual(stored, incoming[field.name])) {
      violations.push(field.name);
    }
  }
  return violations;
}
