import { unwrapKeyValueChecklistStoredValue } from './key-value-checklist-utils';
import { resolveKeyValueInputFieldProps } from './key-value-field-config';
import { normalizeChecklistInstances } from './list-input-checklist-utils';
import { getGlobalTranslator } from '@/gradian-ui/shared/utils/global-translator';
import { TRANSLATION_KEYS } from '@/gradian-ui/shared/translations';

function isPlainRecord(v: unknown): v is Record<string, unknown> {
  return Boolean(v && typeof v === 'object' && !Array.isArray(v));
}

function isValueEmpty(value: unknown): boolean {
  if (value === undefined || value === null) return true;
  if (typeof value === 'string') return value.trim().length === 0;
  if (Array.isArray(value)) return value.length === 0;
  return false;
}

export type KeyValueNotApplicableStoredValue = { isNA: true };

export function createKeyValueNotApplicableValue(): KeyValueNotApplicableStoredValue {
  return { isNA: true };
}

export function isKeyValueNotApplicableValue(value: unknown): value is KeyValueNotApplicableStoredValue {
  return isPlainRecord(value) && value.isNA === true;
}

/** Strip `{ isNA: true }` wrapper before merging checklist rows or rendering content. */
export function stripKeyValueNotApplicableWrapper(value: unknown): unknown {
  if (isKeyValueNotApplicableValue(value)) {
    return undefined;
  }
  return value;
}

export function resolveKeyValueShowNotApplicable(field: unknown): boolean {
  return resolveKeyValueInputFieldProps(field).showNotApplicable === true;
}

export function hasKeyValueFieldRecords(
  value: unknown,
  options: { isRepeating: boolean; referenceEntityId?: string },
): boolean {
  const content = stripKeyValueNotApplicableWrapper(value);
  if (content == null) return false;

  if (options.isRepeating) {
    if (options.referenceEntityId) {
      return normalizeChecklistInstances(content).length > 0;
    }
    return Array.isArray(content) && content.length > 0;
  }

  const { valueForMerge } = unwrapKeyValueChecklistStoredValue(content);

  if (Array.isArray(valueForMerge)) {
    return valueForMerge.some((row) => {
      if (!row || typeof row !== 'object') return false;
      const key = typeof (row as { key?: unknown }).key === 'string' ? (row as { key: string }).key.trim() : '';
      const rowValue = (row as { value?: unknown }).value;
      return Boolean(key) || !isValueEmpty(rowValue);
    });
  }

  if (isPlainRecord(valueForMerge)) {
    return Object.keys(valueForMerge).length > 0;
  }

  return false;
}

export function validateKeyValueContentOrNotApplicable(
  field: unknown,
  value: unknown,
  _fieldRequired: boolean,
  options?: { t?: (key: string) => string },
): { isValid: boolean; error?: string } {
  if (!resolveKeyValueShowNotApplicable(field)) {
    return { isValid: true };
  }

  if (isKeyValueNotApplicableValue(value)) {
    return { isValid: true };
  }

  const props = resolveKeyValueInputFieldProps(field);
  if (hasKeyValueFieldRecords(value, props)) {
    return { isValid: true };
  }

  const translator = options?.t ?? getGlobalTranslator();
  return {
    isValid: false,
    error:
      translator?.(TRANSLATION_KEYS.MESSAGE_ADD_ITEM_OR_MARK_NA) ||
      'Add at least one item or mark as Not Applicable',
  };
}
