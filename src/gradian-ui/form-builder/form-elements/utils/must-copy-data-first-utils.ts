import type { FormSchema } from '@/gradian-ui/schema-manager/types/form-schema';
import { resolveFieldSourceUrl } from '@/gradian-ui/ai/agents/custom-execute/utils/resolve-field-source-url.util';
import { keyValueRowToFormField } from '@/gradian-ui/schema-manager/utils/field-data-source-utils';
import { ColumnMapConfig, buildDefaultAllRelationsColumnMap } from '@/gradian-ui/shared/utils/column-mapper';
import { fetchOptionsFromSchemaOrUrl } from './fetch-options-utils';
import {
  extractIds,
  normalizeOptionArray,
  type NormalizedOption,
} from './option-normalizer';
import { isDefinitionRowVisible } from './list-input-checklist-utils';
import type { ListInputChecklistInstance } from './list-input-checklist-utils';
import type { KeyValueInputItem } from '../components/KeyValueInput';

export type TargetSchemaCombo = Record<string, unknown>;

function generateInstanceId(): string {
  return `item-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

/**
 * Visible target-schema rows marked for must-copy auto-fill.
 * Columns with `autoFillInCopy: false` stay user-editable (e.g. result) and are not expanded.
 */
export function findTargetSchemaRows(definitions: KeyValueInputItem[]): KeyValueInputItem[] {
  return definitions.filter(
    (row) =>
      isDefinitionRowVisible(row) &&
      Boolean(row.fieldConfig?.targetSchema?.trim()) &&
      row.autoFillInCopy !== false,
  );
}

export function getLockedFieldKeys(definitions: KeyValueInputItem[]): Set<string> {
  return new Set(
    findTargetSchemaRows(definitions)
      .map((row) => row.key.trim())
      .filter(Boolean),
  );
}

function defaultColumnMapForSource(
  sourceType: string,
  targetSchema?: string,
): ColumnMapConfig | undefined {
  if (sourceType === 'lookup') {
    return {
      response: { data: 'data' },
      item: { id: 'id', label: 'label', icon: 'icon', color: 'color' },
    };
  }
  if (sourceType === 'relation' || sourceType === 'custom') {
    return buildDefaultAllRelationsColumnMap(targetSchema);
  }
  if (sourceType === 'schema' && targetSchema) {
    return undefined;
  }
  return undefined;
}

export function resolveKeyValueRowSource(
  row: KeyValueInputItem,
  formSchema: FormSchema | null | undefined,
  formData?: Record<string, unknown>,
) {
  const field = keyValueRowToFormField(row, 0) as Parameters<typeof resolveFieldSourceUrl>[0]['field'];
  return resolveFieldSourceUrl({
    field,
    schema: (formSchema ?? { id: '', fields: [], sections: [] }) as FormSchema,
    formData,
  });
}

async function fetchOptionsForRow(
  row: KeyValueInputItem,
  formSchema: FormSchema | null | undefined,
  formData?: Record<string, unknown>,
): Promise<NormalizedOption[]> {
  const resolved = resolveKeyValueRowSource(row, formSchema, formData);
  if (!resolved.sourceUrl && !resolved.targetSchema) {
    return [];
  }

  const columnMap = defaultColumnMapForSource(resolved.sourceType, resolved.targetSchema);
  const result = await fetchOptionsFromSchemaOrUrl({
    schemaId: resolved.sourceUrl ? undefined : resolved.targetSchema,
    sourceUrl: resolved.sourceUrl ?? undefined,
    columnMap,
    filterByCompany: true,
  });

  return normalizeOptionArray(result.data);
}

/** Fetch option lists for all target-schema rows in parallel. */
export async function fetchOptionsForTargetSchemaRows(
  rows: KeyValueInputItem[],
  formSchema: FormSchema | null | undefined,
  formData?: Record<string, unknown>,
): Promise<Map<string, NormalizedOption[]>> {
  const entries = await Promise.all(
    rows.map(async (row) => {
      const key = row.key.trim();
      const options = await fetchOptionsForRow(row, formSchema, formData);
      return [key, options] as const;
    }),
  );
  return new Map(entries);
}

/** Cartesian product of option arrays keyed by field key. */
export function cartesianProduct(
  fieldKeys: string[],
  optionsByKey: Map<string, NormalizedOption[]>,
): TargetSchemaCombo[] {
  if (fieldKeys.length === 0) return [];

  let combos: TargetSchemaCombo[] = [{}];

  for (const key of fieldKeys) {
    const options = optionsByKey.get(key) ?? [];
    if (options.length === 0) return [];

    const next: TargetSchemaCombo[] = [];
    for (const combo of combos) {
      for (const option of options) {
        next.push({ ...combo, [key]: option });
      }
    }
    combos = next;
  }

  return combos;
}

/** Build cartesian combos with stored field values (not raw options). */
export function buildCombosFromOptions(
  rows: KeyValueInputItem[],
  optionsByKey: Map<string, NormalizedOption[]>,
): TargetSchemaCombo[] {
  const fieldKeys = rows.map((row) => row.key.trim()).filter(Boolean);
  const rawCombos = cartesianProduct(fieldKeys, optionsByKey);
  return rawCombos.map((combo) => {
    const values: TargetSchemaCombo = {};
    for (const row of rows) {
      const key = row.key.trim();
      const option = combo[key] as NormalizedOption | undefined;
      if (key && option) {
        values[key] = valueForTargetSchemaField(row.componentType || 'text', option);
      }
    }
    return values;
  });
}

const PICKER_LIKE = new Set(['picker', 'popup-picker', 'multi-select', 'multiselect', 'badge-selector', 'badgeselector']);

export function valueForTargetSchemaField(
  componentType: string,
  option: NormalizedOption,
): unknown {
  const id = componentType.trim().toLowerCase().replace(/_/g, '-');
  if (PICKER_LIKE.has(id)) {
    return [
      {
        id: option.id,
        label: option.label,
        icon: option.icon,
        color: option.color,
      },
    ];
  }
  return option.id;
}

/** Stable dedupe key from locked-field values (normalized option ids). */
export function buildComboKey(
  values: Record<string, unknown>,
  lockedKeys: Iterable<string>,
): string {
  const parts: string[] = [];
  for (const key of lockedKeys) {
    const ids = extractIds(values[key]);
    parts.push(`${key}:${ids.sort().join(',')}`);
  }
  return parts.join('|');
}

function comboKeyFromInstance(
  instance: ListInputChecklistInstance,
  lockedKeys: Set<string>,
): string {
  return buildComboKey(instance.values, lockedKeys);
}

/**
 * Merge cartesian combos with existing instances: keep existing rows, append missing combos only.
 */
export function mergeMustCopyInstances(
  definitions: KeyValueInputItem[],
  combos: TargetSchemaCombo[],
  existing: ListInputChecklistInstance[],
): ListInputChecklistInstance[] {
  const lockedKeys = getLockedFieldKeys(definitions);
  if (lockedKeys.size === 0) return existing;

  const existingKeys = new Set(existing.map((inst) => comboKeyFromInstance(inst, lockedKeys)));
  const result: ListInputChecklistInstance[] = [...existing];

  for (const comboValues of combos) {
    const comboKey = buildComboKey(comboValues, lockedKeys);
    if (existingKeys.has(comboKey)) continue;

    existingKeys.add(comboKey);
    result.push({
      id: generateInstanceId(),
      values: { ...comboValues },
    });
  }

  return result;
}

export function instancesEquivalent(
  a: ListInputChecklistInstance[],
  b: ListInputChecklistInstance[],
): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}

/** Fetch options and produce merged instances for mustCopyDataFirst mode. */
export async function buildMustCopyInstances(
  definitions: KeyValueInputItem[],
  existing: ListInputChecklistInstance[],
  formSchema: FormSchema | null | undefined,
  formData?: Record<string, unknown>,
): Promise<{ instances: ListInputChecklistInstance[]; resolved: boolean }> {
  const targetRows = findTargetSchemaRows(definitions);
  if (targetRows.length === 0) return { instances: existing, resolved: true };

  const optionsByKey = await fetchOptionsForTargetSchemaRows(targetRows, formSchema, formData);
  const combos = buildCombosFromOptions(targetRows, optionsByKey);
  if (combos.length === 0) return { instances: existing, resolved: false };

  return {
    instances: mergeMustCopyInstances(definitions, combos, existing),
    resolved: true,
  };
}
