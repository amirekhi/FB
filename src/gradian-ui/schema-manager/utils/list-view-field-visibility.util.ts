/**
 * Fields that must not appear as columns in list / related / repeating tables.
 * Complements schema `hideInListView` when the backend has not yet persisted that flag.
 */
const TASKS_RELATED_TABLE_HIDDEN_FIELD_NAMES = new Set([
  'taskFlowKind',
  'parentSchemaId',
  'parentInstanceId',
  'generatorComment',
  'stickyResponse',
  'stickyOutcome',
]);

export function isFieldHiddenInListOrRelatedTable(
  field: { name?: string; hidden?: boolean; inactive?: boolean; hideInListView?: boolean } | null | undefined,
  schemaId?: string | null,
): boolean {
  if (!field) return true;
  if (field.hidden || field.inactive || field.hideInListView) return true;
  if (
    schemaId === 'tasks' &&
    typeof field.name === 'string' &&
    TASKS_RELATED_TABLE_HIDDEN_FIELD_NAMES.has(field.name)
  ) {
    return true;
  }
  return false;
}
