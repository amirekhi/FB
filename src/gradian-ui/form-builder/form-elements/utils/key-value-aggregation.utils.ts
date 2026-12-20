import type { KeyValueInputItem } from '../components/KeyValueInput';
import { normalizeChecklistInstances } from './list-input-checklist-utils';
import { unwrapKeyValueChecklistStoredValue } from './key-value-checklist-utils';
function isPlainRecord(v: unknown): v is Record<string, unknown> {
  return Boolean(v && typeof v === 'object' && !Array.isArray(v));
}

function isPlainValuesMap(v: unknown): v is Record<string, unknown> {
  return isPlainRecord(v);
}

export function isKeyValueFieldComponent(field: unknown): boolean {
  const component = String((field as { component?: string } | null)?.component ?? '')
    .toLowerCase()
    .replace(/_/g, '-');
  return (
    component === 'key-value' ||
    component === 'key-value-input' ||
    component === 'keyvalue' ||
    component === 'keyvalueinput'
  );
}

function isLegacyKeyValueRowArray(v: unknown): v is KeyValueInputItem[] {
  return (
    Array.isArray(v) &&
    v.length > 0 &&
    typeof v[0] === 'object' &&
    v[0] !== null &&
    typeof (v[0] as KeyValueInputItem).key === 'string'
  );
}

/**
 * Collect scalar values for a checklist row key from stored key-value / repeating shapes.
 * Flattens all instances when repeating.
 */
export function collectKeyValueSubFieldValues(
  rawFieldValue: unknown,
  subFieldKey: string,
  _options?: { isRepeating?: boolean },
): unknown[] {
  const subKey = String(subFieldKey ?? '').trim();
  if (!subKey || rawFieldValue == null) return [];

  const instances = normalizeChecklistInstances(rawFieldValue);
  if (instances.length > 0) {
    return instances
      .map((inst) => inst.values[subKey])
      .filter((v) => v !== undefined && v !== null && v !== '');
  }

  const { valueForMerge } = unwrapKeyValueChecklistStoredValue(rawFieldValue);

  if (isPlainValuesMap(valueForMerge)) {
    const v = valueForMerge[subKey];
    return v !== undefined && v !== null && v !== '' ? [v] : [];
  }

  if (isLegacyKeyValueRowArray(valueForMerge)) {
    const row = valueForMerge.find((r) => String(r.key ?? '').trim() === subKey);
    const v = row?.value;
    return v !== undefined && v !== null && v !== '' ? [v] : [];
  }

  return [];
}

const NUMERIC_COMPONENT_TYPES = new Set([
  'number',
  'numberinput',
  'slider',
  'rating',
  'number-input-animated',
  'animated-counting-number',
]);

const DATE_COMPONENT_TYPES = new Set(['date', 'datetime', 'dateinput', 'datetimeinput']);

/** Limit aggregation picker options based on checklist row component type. */
export function filterAggregationTypesForChecklistComponent(
  aggregationTypes: Array<{ name: string; title?: string }>,
  componentType: string | undefined,
): Array<{ name: string; title?: string }> {
  const ct = String(componentType ?? 'text')
    .toLowerCase()
    .replace(/_/g, '-');

  if (NUMERIC_COMPONENT_TYPES.has(ct)) {
    return aggregationTypes.filter((t) => {
      const n = String(t.name).toLowerCase();
      return n !== 'commaseparated';
    });
  }

  if (DATE_COMPONENT_TYPES.has(ct)) {
    return aggregationTypes.filter((t) => {
      const n = String(t.name).toLowerCase();
      return !['sum', 'avg', 'stdev'].includes(n);
    });
  }

  return aggregationTypes.filter((t) => {
    const n = String(t.name).toLowerCase();
    return !['sum', 'avg', 'min', 'max', 'stdev'].includes(n);
  });
}

export function resolveChecklistRowComponentType(
  checklistRows: KeyValueInputItem[],
  subFieldKey: string,
): string | undefined {
  const key = String(subFieldKey ?? '').trim();
  if (!key) return undefined;
  const row = checklistRows.find((r) => String(r.key ?? '').trim() === key);
  return row?.componentType ? String(row.componentType) : undefined;
}
