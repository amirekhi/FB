import { ulid } from 'ulid';

import type { ListInputChecklistInstance } from '@/gradian-ui/form-builder/form-elements/utils/list-input-checklist-utils';
import { normalizeChecklistInstances } from '@/gradian-ui/form-builder/form-elements/utils/list-input-checklist-utils';
import { unwrapKeyValueChecklistStoredValue } from '@/gradian-ui/form-builder/form-elements/utils/key-value-checklist-utils';
import { isKeyValueNotApplicableValue } from '@/gradian-ui/form-builder/form-elements/utils/key-value-not-applicable-utils';

function isPlainRecord(v: unknown): v is Record<string, unknown> {
  return Boolean(v && typeof v === 'object' && !Array.isArray(v));
}

function generateInstanceId(): string {
  return `kv-${ulid()}`;
}

/**
 * Normalize any persisted or in-form key-value payload to always-array instances.
 * Non-repeating flat maps become a single-instance array.
 */
export function normalizeKeyValueFieldToInstances(fieldValue: unknown): ListInputChecklistInstance[] {
  if (fieldValue == null || fieldValue === '') {
    return [];
  }

  if (isKeyValueNotApplicableValue(fieldValue)) {
    return [];
  }

  const fromChecklist = normalizeChecklistInstances(fieldValue);
  if (fromChecklist.length > 0) {
    return fromChecklist.map((inst) => ({
      id: inst.id,
      values: { ...inst.values },
    }));
  }

  const { valueForMerge } = unwrapKeyValueChecklistStoredValue(fieldValue);

  if (isPlainRecord(valueForMerge) && !Array.isArray(valueForMerge)) {
    return [{ id: generateInstanceId(), values: { ...valueForMerge } }];
  }

  return [];
}

/** Build always-array emit shape for a single non-repeating key-value instance. */
export function buildKeyValueSingleInstanceEmit(params: {
  valuesMap: Record<string, unknown>;
  existingValue?: unknown;
  checklistGroupId?: string | null;
}): Array<ListInputChecklistInstance & { checklistGroupId?: string }> {
  const instances = normalizeKeyValueFieldToInstances(params.existingValue);
  const id = instances[0]?.id ?? generateInstanceId();
  const row: ListInputChecklistInstance & { checklistGroupId?: string } = {
    id,
    values: { ...params.valuesMap },
  };
  const groupId = String(params.checklistGroupId ?? '').trim();
  if (groupId) {
    row.checklistGroupId = groupId;
  }
  return [row];
}

/** Persisted / API shape for key-value fields (always array when set). */
export function instancesToKeyValueFieldArray(
  instances: ListInputChecklistInstance[],
): ListInputChecklistInstance[] {
  return instances.map((inst) => ({
    id: inst.id,
    values: { ...inst.values },
  }));
}
