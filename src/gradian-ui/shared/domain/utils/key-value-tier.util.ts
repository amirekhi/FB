import 'server-only';

import type { FormField, FormSchema } from '@/gradian-ui/schema-manager/types/form-schema';
import type { KeyValueStorageTier } from '@/gradian-ui/shared/constants/key-value-relations.constants';
import { isKeyValueFieldComponent } from '@/gradian-ui/form-builder/form-elements/utils/key-value-aggregation.utils';
import { resolveKeyValueInputFieldProps } from '@/gradian-ui/form-builder/form-elements/utils/key-value-field-config';
import { isPickerStorageComponent } from '@/gradian-ui/shared/utils/picker-field-storage.util';
import type { KeyValueInputItem } from '@/gradian-ui/form-builder/form-elements/components/KeyValueInput';
import { readSchemaData } from './data-storage.util';

function loadChecklistDefinitions(referenceEntityId: string): KeyValueInputItem[] {
  const rows = readSchemaData<Record<string, unknown>>('checklist-groups');
  const doc = rows.find((row) => String(row?.id ?? '') === referenceEntityId);
  const checklist = doc?.checklist;
  return Array.isArray(checklist) ? (checklist as KeyValueInputItem[]) : [];
}

function checklistHasPickerRows(definitions: KeyValueInputItem[]): boolean {
  return definitions.some(
    (row) =>
      row.enabled !== false &&
      row.inactive !== true &&
      isPickerStorageComponent(row.componentType) &&
      String(row.key ?? '').trim(),
  );
}

function fieldUsedInKeyValueRelationCalcs(
  schema: FormSchema | undefined,
  field: FormField,
): boolean {
  const fieldName = String(field.name ?? '').trim();
  const fieldId = String(field.id ?? fieldName).trim();
  if (!fieldName && !fieldId) {
    return false;
  }

  const specs = schema?.listRelationCalculations;
  if (!Array.isArray(specs)) {
    return false;
  }

  return specs.some((spec) => {
    const specField = String(spec.fieldName ?? '').trim();
    const sub = String(spec.keyValueSubField ?? '').trim();
    if (!sub) {
      return false;
    }
    return specField === fieldName || specField === fieldId;
  });
}

/**
 * Tier 1 (embedded + composite picker edges) vs Tier 2 (key-value-data graph nodes).
 */
export function resolveKeyValueStorageTier(
  field: FormField,
  schema?: FormSchema,
): KeyValueStorageTier {
  if (!isKeyValueFieldComponent(field)) {
    return 'embedded';
  }

  const validation =
    field.validation && typeof field.validation === 'object'
      ? (field.validation as Record<string, unknown>)
      : {};

  if (validation.keyValueGraphStorage === true) {
    return 'graph';
  }

  const { isRepeating, referenceEntityId } = resolveKeyValueInputFieldProps(field);
  if (isRepeating) {
    return 'graph';
  }

  if (fieldUsedInKeyValueRelationCalcs(schema, field)) {
    return 'graph';
  }

  const groupId = String(referenceEntityId ?? '').trim();
  if (groupId && !groupId.includes('{{')) {
    const definitions = loadChecklistDefinitions(groupId);
    if (checklistHasPickerRows(definitions)) {
      return 'graph';
    }
  }

  return 'embedded';
}
