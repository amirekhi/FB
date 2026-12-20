/**
 * Compare form field values for dirty tracking.
 * Empty shapes (undefined / null / '' / []) are the same so hydrate/normalize
 * writes do not enable Update or unsaved-close confirm.
 */

const NUMERIC_STRING = /^-?\d+(\.\d+)?([eE][+-]?\d+)?$/;
const NUMERIC_EPSILON = 1e-9;

export function isEmptyFormFieldValue(value: unknown): boolean {
  if (value == null) return true;
  if (value === '') return true;
  if (Array.isArray(value) && value.length === 0) return true;
  return false;
}

function asFiniteNumber(value: unknown): number | null {
  if (typeof value === 'number') {
    return Number.isFinite(value) ? value : null;
  }
  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (!NUMERIC_STRING.test(trimmed)) return null;
    const parsed = Number(trimmed);
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
}

function isPickerLikeItem(item: unknown): boolean {
  if (typeof item === 'string' || typeof item === 'number') return true;
  if (!item || typeof item !== 'object' || Array.isArray(item)) return false;
  const rec = item as Record<string, unknown>;
  if (rec.id == null && rec.value == null) return false;
  // Key-value / checklist rows carry payload besides a lookup id.
  if ('key' in rec || 'fieldConfig' in rec || 'values' in rec) return false;
  return true;
}

function pickerIdentity(item: unknown): string | null {
  if (typeof item === 'string' || typeof item === 'number') return String(item);
  if (!item || typeof item !== 'object') return null;
  const rec = item as Record<string, unknown>;
  if (rec.id != null) return String(rec.id);
  if (rec.value != null) return String(rec.value);
  return null;
}

function asPickerIdList(value: unknown): string[] | null {
  if (isEmptyFormFieldValue(value)) return [];
  const items = Array.isArray(value) ? value : [value];
  if (!items.every(isPickerLikeItem)) return null;
  const ids = items.map(pickerIdentity);
  if (ids.some((id) => id == null)) return null;
  return ids as string[];
}

export function areFormFieldValuesEqual(a: unknown, b: unknown): boolean {
  if (Object.is(a, b)) return true;
  if (isEmptyFormFieldValue(a) && isEmptyFormFieldValue(b)) return true;

  const numA = asFiniteNumber(a);
  const numB = asFiniteNumber(b);
  if (numA !== null && numB !== null) {
    return Math.abs(numA - numB) < NUMERIC_EPSILON;
  }

  const idsA = asPickerIdList(a);
  const idsB = asPickerIdList(b);
  if (idsA && idsB) {
    return idsA.length === idsB.length && idsA.every((id, index) => id === idsB[index]);
  }

  try {
    return JSON.stringify(a) === JSON.stringify(b);
  } catch {
    return false;
  }
}

/** Read a top-level or repeating `section[0].field` value from form data. */
export function getFormFieldValueFromData(
  values: Record<string, unknown> | null | undefined,
  fieldName: string,
): unknown {
  if (!values || !fieldName) return undefined;
  const match = fieldName.match(/^(.+)\[(\d+)\]\.(.+)$/);
  if (!match) {
    return values[fieldName];
  }
  const [, sectionId, itemIndex, nestedFieldName] = match;
  const rows = values[sectionId];
  if (!Array.isArray(rows)) return undefined;
  const row = rows[Number.parseInt(itemIndex, 10)];
  if (!row || typeof row !== 'object') return undefined;
  return (row as Record<string, unknown>)[nestedFieldName];
}
