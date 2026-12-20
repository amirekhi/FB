/** Child task flow kinds stored on flow `initiatorContext` (todos may still use CRM tasks). */
export type TaskFlowKind = 'user' | 'sticky' | 'todo';

export const TASKS_SCHEMA_ID = 'tasks';

/**
 * Virtual schema id for sticky child summaries / fixed sticky definition key in flow.
 * Stickies live only in gradian-flow (`__sticky__` fixed runtime) — never Genora/`tasks` BPMN.
 */
export const STICKY_RUNTIME_SCHEMA_ID = '__sticky__';

export const STICKY_BUSINESS_KEY_PREFIX = 'sticky:';

export function stickyBusinessKey(stickyId: string): string {
  return `${STICKY_BUSINESS_KEY_PREFIX}${stickyId.trim()}`;
}

export function readStickyIdFromBusinessKey(businessKey: unknown): string | null {
  if (typeof businessKey !== 'string') return null;
  const key = businessKey.trim();
  if (!key.startsWith(STICKY_BUSINESS_KEY_PREFIX)) return null;
  const id = key.slice(STICKY_BUSINESS_KEY_PREFIX.length).trim();
  return id || null;
}

/** Form section for sticky/todo parent linkage — shown in sticky UI, not the task form. */
export const TASK_FLOW_CONTEXT_SECTION_ID = 'task-flow-context';

export const TASK_SUBMITTER_CONTENT_TYPE_ID = '01KWZ0W11WZ7JZZP7483KJJANV';
export const TASK_RESPONSIBLE_CONTENT_TYPE_ID = '01KWZ0WZRMC1WXQ51TJ3QM2TXV';

export const TASK_FLOW_KINDS: TaskFlowKind[] = ['user', 'sticky', 'todo'];

export function normalizeTaskFlowKind(value: unknown): TaskFlowKind {
  const raw = typeof value === 'string' ? value.trim().toLowerCase() : '';
  if (raw === 'sticky' || raw === 'todo') return raw;
  return 'user';
}

export function readTaskFlowKindFromInitiatorContext(
  initiatorContext: unknown,
): TaskFlowKind | null {
  if (!initiatorContext || typeof initiatorContext !== 'object' || Array.isArray(initiatorContext)) {
    return null;
  }
  const raw = (initiatorContext as Record<string, unknown>).taskFlowKind;
  if (raw == null) return null;
  return normalizeTaskFlowKind(raw);
}

export function isStickyRuntimeSchemaId(schemaId: unknown): boolean {
  return typeof schemaId === 'string' && schemaId.trim() === STICKY_RUNTIME_SCHEMA_ID;
}

/** Sticky children belong in the sticky UI, not the child-processes panel / parent edit lock. */
export function isStickyChildProcessSummary(summary: {
  taskFlowKind?: string | null;
  schemaId?: string | null;
}): boolean {
  return summary.taskFlowKind === 'sticky' || isStickyRuntimeSchemaId(summary.schemaId);
}
