import type { KeyValueInputItem } from '../components/KeyValueInput';
import {
  minimizeKeyValueRowsMapForStorage,
  minimizePickerValueForRow,
  preservePickerDisplayValue,
} from '@/gradian-ui/shared/utils/picker-field-storage.util';
import { extractPickerOrIdField } from './key-value-checklist-utils';

export type ListInputChecklistInstance = {
  id: string;
  values: Record<string, unknown>;
};

function isPlainRecord(v: unknown): v is Record<string, unknown> {
  return Boolean(v && typeof v === 'object' && !Array.isArray(v));
}

function generateInstanceId(): string {
  return `item-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

/** Normalize stored list values into checklist instances when using checklistGroupId mode. */
export function normalizeChecklistInstances(value: unknown): ListInputChecklistInstance[] {
  if (!value) return [];

  if (Array.isArray(value)) {
    return value
      .map((entry, index) => {
        if (!isPlainRecord(entry)) return null;

        if (isPlainRecord(entry.values) && !Array.isArray(entry.values)) {
          const id = entry.id != null ? String(entry.id) : generateInstanceId();
          return { id, values: { ...entry.values } };
        }

        const { id: rawId, checklistGroupId: _gid, checklistId: _legacy, ...rest } = entry;
        const keys = Object.keys(rest);
        if (keys.length === 0) return null;

        return {
          id: rawId != null ? String(rawId) : generateInstanceId(),
          values: { ...rest },
        };
      })
      .filter((item): item is ListInputChecklistInstance => item !== null);
  }

  if (isPlainRecord(value) && isPlainRecord(value.values) && !Array.isArray(value.values)) {
    return [
      {
        id: value.id != null ? String(value.id) : generateInstanceId(),
        values: { ...value.values },
      },
    ];
  }

  return [];
}

/** True when the field already has saved checklist instances (skip auto must-copy sync on load). */
export function hasPersistedChecklistInstances(value: unknown): boolean {
  return normalizeChecklistInstances(value).length > 0;
}

export function createEmptyChecklistInstance(): ListInputChecklistInstance {
  return { id: generateInstanceId(), values: {} };
}

export function applyValuesToDefinitionRows(
  definitions: KeyValueInputItem[],
  values: Record<string, unknown>
): KeyValueInputItem[] {
  return definitions.map((row) => {
    const key = row.key.trim();
    if (!key || !Object.prototype.hasOwnProperty.call(values, key)) {
      return { ...row };
    }
    const incoming = values[key];
    return {
      ...row,
      value: preservePickerDisplayValue(row.value, incoming, row.componentType),
    };
  });
}

export function rowsToValuesMap(rows: KeyValueInputItem[]): Record<string, unknown> {
  return minimizeKeyValueRowsMapForStorage(rows);
}

export function isDefinitionRowVisible(row: KeyValueInputItem): boolean {
  return row.enabled !== false && row.inactive !== true;
}

export function isDefinitionRowRequired(row: KeyValueInputItem): boolean {
  return isDefinitionRowVisible(row) && row.required !== false;
}

export function isChecklistValueEmpty(value: unknown): boolean {
  if (value === undefined || value === null) return true;
  if (typeof value === 'string') return value.trim().length === 0;
  if (Array.isArray(value)) return value.length === 0;
  if (typeof value === 'boolean') return false;
  if (typeof value === 'number') return Number.isNaN(value);
  return false;
}

export function hasInstanceIncompleteRequired(
  definitions: KeyValueInputItem[],
  instance: ListInputChecklistInstance,
): boolean {
  const rows = applyValuesToDefinitionRows(definitions, instance.values);
  return rows
    .filter(isDefinitionRowRequired)
    .some((row) => isChecklistValueEmpty(row.value));
}

export function isChecklistInstanceEffectivelyEmpty(
  definitions: KeyValueInputItem[],
  instance: ListInputChecklistInstance,
): boolean {
  const rows = applyValuesToDefinitionRows(definitions, instance.values);
  const visible = rows.filter(isDefinitionRowVisible);
  if (visible.length === 0) return true;
  return visible.every((row) => isChecklistValueEmpty(row.value));
}

export function canAddChecklistInstance(
  definitions: KeyValueInputItem[],
  instances: ListInputChecklistInstance[],
): boolean {
  if (definitions.length === 0) return true;
  return !instances.some((instance) => hasInstanceIncompleteRequired(definitions, instance));
}

export function isDefinitionRowIncludedInCopy(row: KeyValueInputItem): boolean {
  return isDefinitionRowVisible(row) && row.includeInCopy !== false;
}

export function isDefinitionRowUnique(row: KeyValueInputItem): boolean {
  return isDefinitionRowVisible(row) && row.unique === true;
}

/** Normalize checklist field values for uniqueness checks (picker objects, scalars, id lists). */
export function normalizeChecklistUniqueComparableValues(value: unknown): string[] {
  if (value === undefined || value === null) return [];
  if (Array.isArray(value)) {
    const out: string[] = [];
    for (const entry of value) {
      const id = extractPickerOrIdField(entry);
      if (id) out.push(id);
      else if (typeof entry === 'string' || typeof entry === 'number' || typeof entry === 'boolean') {
        const text = String(entry).trim();
        if (text) out.push(text);
      }
    }
    return out;
  }
  const id = extractPickerOrIdField(value);
  if (id) return [id];
  if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') {
    const text = String(value).trim();
    return text ? [text] : [];
  }
  return [];
}

/** Values already used by other instances for a unique checklist column. */
export function collectUsedUniqueValuesForField(
  instances: ListInputChecklistInstance[],
  fieldKey: string,
  exceptInstanceId?: string,
): string[] {
  const key = fieldKey.trim();
  if (!key) return [];
  const used = new Set<string>();
  for (const instance of instances) {
    if (exceptInstanceId && instance.id === exceptInstanceId) continue;
    for (const comparable of normalizeChecklistUniqueComparableValues(instance.values?.[key])) {
      used.add(comparable);
    }
  }
  return Array.from(used);
}

export function isUniqueChecklistValueTaken(
  instances: ListInputChecklistInstance[],
  fieldKey: string,
  nextValue: unknown,
  exceptInstanceId?: string,
): boolean {
  const nextValues = normalizeChecklistUniqueComparableValues(nextValue);
  if (nextValues.length === 0) return false;
  const used = new Set(collectUsedUniqueValuesForField(instances, fieldKey, exceptInstanceId));
  return nextValues.some((value) => used.has(value));
}

/** Build values for a duplicated instance: included fields copy source values; others are omitted. */
export function buildCopiedInstanceValues(
  definitions: KeyValueInputItem[],
  sourceValues: Record<string, unknown>,
): Record<string, unknown> {
  const values: Record<string, unknown> = {};

  for (const row of definitions) {
    if (!isDefinitionRowIncludedInCopy(row)) continue;
    // Unique columns must not be duplicated across instances in the same group.
    if (isDefinitionRowUnique(row)) continue;
    const key = row.key.trim();
    if (!key || !Object.prototype.hasOwnProperty.call(sourceValues, key)) continue;
    values[key] = minimizePickerValueForRow(sourceValues[key], row.componentType);
  }

  return values;
}

export function duplicateChecklistInstance(
  definitions: KeyValueInputItem[],
  source: ListInputChecklistInstance,
): ListInputChecklistInstance {
  return {
    id: generateInstanceId(),
    values: buildCopiedInstanceValues(definitions, source.values),
  };
}
