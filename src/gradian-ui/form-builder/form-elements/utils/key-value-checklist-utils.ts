/**
 * Shared helpers for referenced checklist / key-value persistence and display
 * (compact values, wrapped instance shape, IndexedDB cache keys).
 */

export const CHECKLIST_GROUP_INDEXED_DB_KEY_PREFIX = 'checklist-groups:';

export function buildChecklistGroupIndexedDbKey(entityId: string): string {
  return `${CHECKLIST_GROUP_INDEXED_DB_KEY_PREFIX}${String(entityId || '').trim()}`;
}

export type UnwrappedKeyValueChecklistStoredValue = {
  /** Value passed into merge with row definitions (plain map or legacy array). */
  valueForMerge: unknown;
  /** Checklist-groups document id from wrapped payload (`checklistGroupId` or legacy `checklistId`). */
  checklistGroupIdFromPayload: string | null;
};

function isPlainRecord(v: unknown): v is Record<string, unknown> {
  return Boolean(v && typeof v === 'object' && !Array.isArray(v));
}

/** Read group id from a wrapped checklist row (prefers canonical `checklistGroupId`, then legacy `checklistId`). */
export function extractChecklistGroupIdFromWrapper(el: Record<string, unknown>): string | null {
  const gid = el.checklistGroupId;
  if (gid != null && String(gid).trim() !== '') return String(gid).trim();
  const legacy = el.checklistId;
  if (legacy != null && String(legacy).trim() !== '') return String(legacy).trim();
  return null;
}

const WRAPPER_KEY = new Set(['checklistGroupId', 'checklistId', 'values']);

function isStrictChecklistWrapperKeys(keys: string[]): boolean {
  return keys.every((k) => WRAPPER_KEY.has(k));
}

/**
 * Unwrap persisted shapes:
 * - `[{ checklistGroupId, values }]` (or legacy `[{ checklistId, values }]`) → `values` + group id
 * - Same as object when extra instance keys exist alongside `checklistGroupId` / `checklistId`
 * - otherwise return `value` unchanged (flat map or legacy array).
 */
export function unwrapKeyValueChecklistStoredValue(value: unknown): UnwrappedKeyValueChecklistStoredValue {
  if (value == null) {
    return { valueForMerge: value, checklistGroupIdFromPayload: null };
  }

  if (
    isPlainRecord(value) &&
    value.isNA === true &&
    !('values' in value) &&
    !Array.isArray(value)
  ) {
    return { valueForMerge: undefined, checklistGroupIdFromPayload: null };
  }

  if (Array.isArray(value) && value.length === 1 && isPlainRecord(value[0])) {
    const el = value[0];
    if (isPlainRecord(el.values) && !Array.isArray(el.values)) {
      return {
        valueForMerge: el.values,
        checklistGroupIdFromPayload: extractChecklistGroupIdFromWrapper(el),
      };
    }
  }

  if (isPlainRecord(value)) {
    const hasValues =
      'values' in value && isPlainRecord(value.values) && !Array.isArray(value.values);
    if (hasValues) {
      const keys = Object.keys(value);
      const strictWrapper = isStrictChecklistWrapperKeys(keys);
      const groupIdFromPayload = extractChecklistGroupIdFromWrapper(value);
      const hasGroupIdInPayload = groupIdFromPayload != null;
      if (strictWrapper || hasGroupIdInPayload) {
        return {
          valueForMerge: value.values,
          checklistGroupIdFromPayload: groupIdFromPayload,
        };
      }
    }
  }

  return { valueForMerge: value, checklistGroupIdFromPayload: null };
}

export function extractPickerOrIdField(raw: unknown): string | null {
  if (raw == null) return null;
  if (typeof raw === 'string') {
    const t = raw.trim();
    return t || null;
  }
  if (isPlainRecord(raw) && raw.id != null) {
    const id = String(raw.id).trim();
    return id || null;
  }
  return null;
}

export type ChecklistFieldRef = {
  name?: string;
  source?: string;
  referenceEntityId?: string;
  validation?: Record<string, unknown>;
};

/**
 * Checklist group id from schema field config (`referenceEntityId` on the field or in `validation`).
 * Matches {@link KeyValueInput} / {@link ListInputChecklistGroup} which load definitions from this id.
 */
export function resolveChecklistGroupIdFromField(field?: ChecklistFieldRef | null): string | null {
  if (!field) return null;
  const validation =
    field.validation && typeof field.validation === 'object' ? field.validation : {};
  const raw =
    (typeof validation.referenceEntityId === 'string' ? validation.referenceEntityId : undefined) ??
    (typeof field.referenceEntityId === 'string' ? field.referenceEntityId : undefined);
  const gid = typeof raw === 'string' ? raw.trim() : '';
  return gid || null;
}

/**
 * Resolves the checklist-groups **document id** used to load `data.checklist` (labels + component types)
 * from IndexedDB / `GET /api/data/checklist-groups/:id`.
 *
 * Handles wrapped payloads (`checklistGroupId` / legacy `checklistId` from {@link unwrapKeyValueChecklistStoredValue}), direct
 * `row[checklistGroupField]`, flattened query rows where the group lives on a **sibling path** to the
 * checklist field (e.g. `…data.0.checklist` + `…data.0.checklistGroup`), and schema `referenceEntityId`.
 */
export function resolveChecklistGroupIdFromRow(
  row: unknown,
  checklistGroupField: string,
  checklistGroupIdFromPayload: string | null,
  field?: ChecklistFieldRef
): string | null {
  if (checklistGroupIdFromPayload) return checklistGroupIdFromPayload;
  if (!row || typeof row !== 'object') return null;
  const r = row as Record<string, unknown>;
  const pick = (v: unknown) => extractPickerOrIdField(v);

  const top = pick(r[checklistGroupField]);
  if (top) return top;

  const fieldSource = field?.source;
  if (typeof fieldSource === 'string' && fieldSource.trim()) {
    const fieldPath = fieldSource.trim();
    const lastDot = fieldPath.lastIndexOf('.');
    if (lastDot > 0) {
      const pathBase = fieldPath.slice(0, lastDot);
      for (const p of [`${pathBase}.${checklistGroupField}`, `${pathBase}.checklistGroup`]) {
        if (Object.prototype.hasOwnProperty.call(r, p)) {
          const id = pick(r[p]);
          if (id) return id;
        }
      }
    }
  }

  const fieldName = (field?.name || 'checklist').trim() || 'checklist';
  const checklistSuffix = `.${fieldName}`;
  for (const key of Object.keys(r)) {
    if (!key.endsWith(checklistSuffix)) continue;
    const pathBase = key.slice(0, -checklistSuffix.length);
    for (const p of [`${pathBase}.${checklistGroupField}`, `${pathBase}.checklistGroup`]) {
      if (Object.prototype.hasOwnProperty.call(r, p)) {
        const id = pick(r[p]);
        if (id) return id;
      }
    }
  }

  const suffixConfigured = `.${checklistGroupField}`;
  for (const key of Object.keys(r)) {
    if (key === checklistGroupField || key.endsWith(suffixConfigured) || key.endsWith('.checklistGroup')) {
      const id = pick(r[key]);
      if (id) return id;
    }
  }

  const fromField = resolveChecklistGroupIdFromField(field);
  if (fromField) return fromField;

  return null;
}
