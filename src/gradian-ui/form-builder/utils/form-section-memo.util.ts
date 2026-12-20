import type { FormSectionProps } from '@/gradian-ui/schema-manager/types/form-schema';
import { getFieldsForSection } from '../form-elements/utils/field-resolver';

function stringArraysEqual(a?: string[], b?: string[]): boolean {
  if (a === b) return true;
  if (!a || !b) return (a?.length ?? 0) === 0 && (b?.length ?? 0) === 0;
  if (a.length !== b.length) return false;
  return a.every((value, index) => value === b[index]);
}

function pendingRelationPropsEqual(prev: FormSectionProps, next: FormSectionProps): boolean {
  if (prev.refreshRelationsTrigger !== next.refreshRelationsTrigger) return false;
  if (!stringArraysEqual(prev.pendingSelectedIds, next.pendingSelectedIds)) return false;
  if (!stringArraysEqual(prev.pendingAddedIds, next.pendingAddedIds)) return false;
  if (prev.pendingSelectedEntities !== next.pendingSelectedEntities) return false;
  if (prev.pendingAddedEntities !== next.pendingAddedEntities) return false;
  return true;
}

function shallowEqualSectionFieldState(
  fieldNames: string[],
  a: FormSectionProps,
  b: FormSectionProps,
): boolean {
  for (const name of fieldNames) {
    if (a.values?.[name] !== b.values?.[name]) return false;
    if (a.errors?.[name] !== b.errors?.[name]) return false;
    if (a.touched?.[name] !== b.touched?.[name]) return false;
  }
  return true;
}

/** Custom React.memo compare — re-render only when this section's field state changes. */
export function areFormSectionPropsEqual(prev: FormSectionProps, next: FormSectionProps): boolean {
  if (prev.section.id !== next.section.id) return false;
  if (prev.disabled !== next.disabled) return false;
  if (prev.isExpanded !== next.isExpanded) return false;
  if (prev.schema !== next.schema) return false;
  if (prev.onChange !== next.onChange) return false;
  if (prev.onBlur !== next.onBlur) return false;
  if (prev.onFocus !== next.onFocus) return false;
  if (prev.onToggleExpanded !== next.onToggleExpanded) return false;
  if (prev.onAddRepeatingItem !== next.onAddRepeatingItem) return false;
  if (prev.onRemoveRepeatingItem !== next.onRemoveRepeatingItem) return false;
  if (prev.onBulkAiItemsCreated !== next.onBulkAiItemsCreated) return false;
  if (prev.repeatingItems !== next.repeatingItems) return false;
  if (prev.addItemError !== next.addItemError) return false;
  if (prev.isAddingItem !== next.isAddingItem) return false;
  if (prev.contentTypeSectionHidden !== next.contentTypeSectionHidden) return false;
  if (prev.contentTypeFieldUi !== next.contentTypeFieldUi) return false;
  if (prev.systemSectionFieldNames !== next.systemSectionFieldNames) return false;

  const fieldNames = getFieldsForSection(prev.schema, prev.section.id).map((f) => f.name);
  if (!shallowEqualSectionFieldState(fieldNames, prev, next)) return false;

  if (prev.section.isRepeatingSection) {
    const sectionId = prev.section.id;
    if (prev.values?.[sectionId] !== next.values?.[sectionId]) return false;
    if (!pendingRelationPropsEqual(prev, next)) return false;
  }

  return true;
}
