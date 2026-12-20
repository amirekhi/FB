import type { KeyValueInputItem } from '@/gradian-ui/form-builder/form-elements/components/KeyValueInput';
import type { ListInputChecklistInstance } from '@/gradian-ui/form-builder/form-elements/utils/list-input-checklist-utils';

/** Picker-capable components stored as `[{ id }, …]`; display data lives on relations / target nodes. */
export const PICKER_STORAGE_COMPONENTS = new Set([
  'picker',
  'popup-picker',
  'popuppicker',
  'popup-picker-input',
  'pickerinput',
  'select',
  'checkbox-list',
  'checkboxlist',
  'checkbox_list',
  'radio',
  'radio-group',
  'radiogroup',
  'toggle-group',
  'togglegroup',
]);

export type MinimizedPickerItem = {
  id: string;
  /**
   * External/lookup source id. Kept so re-saves after enrichment can restore
   * `businessId` on external_nodes instead of overwriting it with the node ULID.
   */
  businessId?: string;
  /** Optional display fields preserved to avoid extra re-fetches for labels. */
  label?: unknown;
  name?: unknown;
  title?: unknown;
  icon?: unknown;
  color?: unknown;
  /**
   * Formula / scoring payload (e.g. SOD 1–10). Kept so
   * `{{formData.*.calculationValue}}` and action-priority survive reload.
   */
  calculationValue?: number;
  /** Optional deep-link from the selected option (opens instead of external_nodes). */
  url?: unknown;
  metadata?: Record<string, unknown>;
};

/** Coerce picker `calculationValue` to a finite number for storage. */
export function normalizePickerCalculationValue(raw: unknown): number | undefined {
  if (raw === undefined || raw === null || raw === '') return undefined;
  if (typeof raw === 'number') return Number.isFinite(raw) ? raw : undefined;
  if (typeof raw === 'string') {
    const trimmed = raw.trim();
    if (!trimmed) return undefined;
    const parsed = Number(trimmed);
    return Number.isFinite(parsed) ? parsed : undefined;
  }
  return undefined;
}

export function normalizePickerComponentType(component?: string | null): string {
  return String(component ?? '')
    .trim()
    .toLowerCase()
    .replace(/_/g, '-');
}

export function isPickerStorageComponent(component?: string | null): boolean {
  const normalized = normalizePickerComponentType(component);
  if (!normalized) return false;
  return (
    PICKER_STORAGE_COMPONENTS.has(normalized) ||
    PICKER_STORAGE_COMPONENTS.has(String(component ?? '').trim())
  );
}

export function minimizePickerItem(item: unknown): MinimizedPickerItem | null {
  if (typeof item === 'string' || typeof item === 'number') {
    const id = String(item).trim();
    return id ? { id } : null;
  }

  if (item && typeof item === 'object' && !Array.isArray(item)) {
    const obj = item as Record<string, unknown>;
    const id = obj.id ?? obj.value ?? obj.businessId;
    if (id === undefined || id === null || String(id).trim() === '') {
      return null;
    }

    const minimized: MinimizedPickerItem = { id: String(id) };

    if (obj.businessId !== undefined && obj.businessId !== null && String(obj.businessId).trim() !== '') {
      minimized.businessId = String(obj.businessId).trim();
    }

    // Preserve lightweight display metadata when present so pickers can render
    // without an extra detail fetch after values are minimized for storage.
    // Keep as `unknown` to allow localized label objects/arrays.
    if (obj.label !== undefined) minimized.label = obj.label;
    if (obj.name !== undefined) minimized.name = obj.name;
    if (obj.title !== undefined) minimized.title = obj.title;
    if (obj.icon !== undefined) minimized.icon = obj.icon;
    if (obj.color !== undefined) minimized.color = obj.color;
    const calculationValue = normalizePickerCalculationValue(obj.calculationValue);
    if (calculationValue !== undefined) {
      minimized.calculationValue = calculationValue;
    }
    if (obj.url !== undefined && obj.url !== null && String(obj.url).trim() !== '') {
      minimized.url = typeof obj.url === 'string' ? obj.url.trim() : obj.url;
    }

    if (
      obj.metadata &&
      typeof obj.metadata === 'object' &&
      !Array.isArray(obj.metadata) &&
      Object.keys(obj.metadata).length > 0
    ) {
      minimized.metadata = obj.metadata as Record<string, unknown>;
    }
    return minimized;
  }

  return null;
}

/** Unified storage shape for picker/select fields: `[{ id }, …]`. */
export function minimizePickerStorageValue(raw: unknown): MinimizedPickerItem[] {
  if (raw === null || raw === undefined || raw === '') {
    return [];
  }

  const items = Array.isArray(raw) ? raw : [raw];
  return items
    .map((item) => minimizePickerItem(item))
    .filter((item): item is MinimizedPickerItem => item !== null);
}

export function minimizePickerValueForRow(
  raw: unknown,
  componentType?: string | null,
): unknown {
  if (!isPickerStorageComponent(componentType)) {
    return raw;
  }
  return minimizePickerStorageValue(raw);
}

function pickerValueIdsSignature(raw: unknown): string {
  return JSON.stringify(
    minimizePickerStorageValue(raw).map((item) => ({ id: item.id })),
  );
}

function pickerValueHasDisplayMetadata(raw: unknown): boolean {
  const items = Array.isArray(raw) ? raw : raw == null || raw === '' ? [] : [raw];
  return items.some((item) => {
    if (item == null || typeof item !== 'object') return false;
    const record = item as Record<string, unknown>;
    const id = record.id ?? record.value ?? record.businessId;
    const label = record.label ?? record.name ?? record.title;
    if (label == null) return false;
    const labelStr = String(label).trim();
    if (!labelStr) return false;
    if (id != null && labelStr === String(id).trim()) return false;
    return true;
  });
}

/**
 * When persisted picker values are minimized to `[{ id }]` but the row still holds a
 * richer in-memory selection, keep labels for display (key-value / checklist UIs).
 */
export function preservePickerDisplayValue(
  existingValue: unknown,
  incomingValue: unknown,
  componentType?: string | null,
): unknown {
  if (!isPickerStorageComponent(componentType)) {
    return incomingValue;
  }
  if (incomingValue === undefined) {
    return existingValue;
  }
  const incomingSig = pickerValueIdsSignature(incomingValue);
  const existingSig = pickerValueIdsSignature(existingValue);
  if (
    incomingSig === existingSig &&
    pickerValueHasDisplayMetadata(existingValue) &&
    !pickerValueHasDisplayMetadata(incomingValue)
  ) {
    return existingValue;
  }
  return incomingValue;
}

export function minimizeChecklistInstancesForStorage(
  instances: ListInputChecklistInstance[],
  definitions: KeyValueInputItem[],
): ListInputChecklistInstance[] {
  const pickerRows = definitions.filter(
    (row) => isPickerStorageComponent(row.componentType) && String(row.key ?? '').trim(),
  );
  if (!pickerRows.length) {
    return instances;
  }

  return instances.map((instance) => {
    const nextValues = minimizeValuesMapForStorage(instance.values, definitions);
    return JSON.stringify(nextValues) !== JSON.stringify(instance.values)
      ? { ...instance, values: nextValues }
      : instance;
  });
}

function isPlainRecord(v: unknown): v is Record<string, unknown> {
  return Boolean(v && typeof v === 'object' && !Array.isArray(v));
}

/** Minimize picker/select sub-fields inside a checklist `values` map. */
export function minimizeValuesMapForStorage(
  valuesMap: Record<string, unknown>,
  definitions: KeyValueInputItem[],
): Record<string, unknown> {
  const pickerRows = definitions.filter(
    (row) =>
      row.enabled !== false &&
      row.inactive !== true &&
      isPickerStorageComponent(row.componentType) &&
      String(row.key ?? '').trim(),
  );
  if (!pickerRows.length) {
    return valuesMap;
  }

  let valuesChanged = false;
  const nextValues = { ...valuesMap };

  for (const row of pickerRows) {
    const key = String(row.key).trim();
    if (!Object.prototype.hasOwnProperty.call(nextValues, key)) {
      continue;
    }

    const minimized = minimizePickerStorageValue(nextValues[key]);
    if (JSON.stringify(nextValues[key]) !== JSON.stringify(minimized)) {
      nextValues[key] = minimized;
      valuesChanged = true;
    }
  }

  return valuesChanged ? nextValues : valuesMap;
}

/**
 * Minimize nested picker/select values for any persisted key-value / checklist shape:
 * flat map, wrapped `[{ checklistGroupId, values }]`, or repeating `[{ id, values }]`.
 */
export function minimizeKeyValueFieldPayloadForStorage(
  fieldValue: unknown,
  definitions: KeyValueInputItem[],
): unknown {
  if (fieldValue == null || !definitions.length) {
    return fieldValue;
  }

  if (Array.isArray(fieldValue) && fieldValue.length > 0) {
    const first = fieldValue[0];
    if (isPlainRecord(first) && isPlainRecord(first.values) && !Array.isArray(first.values)) {
      let changed = false;
      const next = fieldValue.map((entry) => {
        if (!isPlainRecord(entry) || !isPlainRecord(entry.values)) {
          return entry;
        }
        const minimizedValues = minimizeValuesMapForStorage(entry.values, definitions);
        if (JSON.stringify(entry.values) === JSON.stringify(minimizedValues)) {
          return entry;
        }
        changed = true;
        return { ...entry, values: minimizedValues };
      });
      return changed ? next : fieldValue;
    }
  }

  if (
    isPlainRecord(fieldValue) &&
    isPlainRecord(fieldValue.values) &&
    !Array.isArray(fieldValue.values)
  ) {
    const minimizedValues = minimizeValuesMapForStorage(fieldValue.values, definitions);
    if (JSON.stringify(fieldValue.values) !== JSON.stringify(minimizedValues)) {
      return { ...fieldValue, values: minimizedValues };
    }
    return fieldValue;
  }

  if (isPlainRecord(fieldValue) && !('values' in fieldValue)) {
    const minimized = minimizeValuesMapForStorage(fieldValue, definitions);
    return JSON.stringify(fieldValue) !== JSON.stringify(minimized) ? minimized : fieldValue;
  }

  return fieldValue;
}

export function minimizeKeyValueRowsMapForStorage(
  rows: KeyValueInputItem[],
): Record<string, unknown> {
  const visibleRows = rows.filter(
    (row) => row.key.trim() && row.enabled !== false && row.inactive !== true,
  );
  const valuesMap = visibleRows.reduce<Record<string, unknown>>((acc, row) => {
    acc[row.key.trim()] = row.value;
    return acc;
  }, {});
  return minimizeValuesMapForStorage(valuesMap, visibleRows);
}
