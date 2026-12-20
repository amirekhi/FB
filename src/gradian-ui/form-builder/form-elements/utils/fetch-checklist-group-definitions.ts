import type { KeyValueInputItem } from '../components/KeyValueInput';
import {
  mergeKeyValueDefinitionFieldConfigFromPrevious,
  resolveKeyValueRowComponentType,
  resolveKeyValueRowAutoFillInCopy,
  resolveKeyValueRowIncludeInCopy,
  resolveKeyValueRowRequired,
  resolveKeyValueRowUnique,
  sanitizeKeyValueRowFieldConfig,
} from '@/gradian-ui/schema-manager/utils/field-data-source-utils';
import { apiRequest } from '@/gradian-ui/shared/utils/api';
import { buildChecklistGroupIndexedDbKey } from './key-value-checklist-utils';
import { getIndexedDbItem, setIndexedDbItem } from '@/gradian-ui/shared/utils/indexdb-utils';

export type ChecklistGroupDefinitionsResult = {
  definitions: KeyValueInputItem[];
  mustCopyDataFirst: boolean;
  allowCopy: boolean;
};

type ChecklistGroupApiData = {
  checklist?: KeyValueInputItem[];
  mustCopyDataFirst?: boolean;
  allowCopy?: boolean;
};

function normalizeDefinitionRows(rows: KeyValueInputItem[] | undefined): KeyValueInputItem[] {
  if (!Array.isArray(rows)) return [];
  return rows.map((row) =>
    sanitizeKeyValueRowFieldConfig({
      id: row.id ?? `kv-${row.key ?? 'field'}`,
      enabled: row.enabled ?? true,
      key: row.key ?? '',
      label: row.label,
      value: row.value ?? '',
      componentType: resolveKeyValueRowComponentType(row),
      required: resolveKeyValueRowRequired(row),
      inactive: row.inactive ?? false,
      includeInCopy: resolveKeyValueRowIncludeInCopy(row),
      autoFillInCopy: resolveKeyValueRowAutoFillInCopy(row),
      unique: resolveKeyValueRowUnique(row),
      fieldConfig: row.fieldConfig,
    }),
  );
}

const checklistGroupInflight = new Map<string, Promise<ChecklistGroupDefinitionsResult>>();

function inflightKey(checklistGroupId: string, targetSchema: string): string {
  return `${targetSchema}:${checklistGroupId}`;
}

/**
 * Load checklist group field definitions (IndexedDB cache, then authenticated API).
 * Uses {@link apiRequest} so the in-memory Bearer token is sent — raw `fetch` omits it
 * (tokens are memory-only) and silently 401s under REQUIRE_LOGIN.
 */
export async function fetchChecklistGroupDefinitions(
  checklistGroupId: string,
  targetSchema = 'checklist-groups',
): Promise<ChecklistGroupDefinitionsResult> {
  const gid = String(checklistGroupId || '').trim();
  if (!gid) return { definitions: [], mustCopyDataFirst: false, allowCopy: false };

  const key = inflightKey(gid, targetSchema);
  const existing = checklistGroupInflight.get(key);
  if (existing) return existing;

  const task = (async (): Promise<ChecklistGroupDefinitionsResult> => {
    const idbKey = buildChecklistGroupIndexedDbKey(gid);
    let previous: KeyValueInputItem[] = [];
    let cachedMustCopyDataFirst = false;
    let cachedAllowCopy = false;

    try {
      const cached = await getIndexedDbItem<{
        checklist?: KeyValueInputItem[];
        mustCopyDataFirst?: boolean;
        allowCopy?: boolean;
      }>(idbKey, {
        encryptData: true,
        namespace: 'data',
      });
      if (cached?.checklist && Array.isArray(cached.checklist)) {
        previous = normalizeDefinitionRows(cached.checklist);
      }
      if (typeof cached?.mustCopyDataFirst === 'boolean') {
        cachedMustCopyDataFirst = cached.mustCopyDataFirst;
      }
      if (typeof cached?.allowCopy === 'boolean') {
        cachedAllowCopy = cached.allowCopy;
      }
    } catch {
      // ignore cache read errors
    }

    const response = await apiRequest<ChecklistGroupApiData>(
      `/api/data/${encodeURIComponent(targetSchema)}/${encodeURIComponent(gid)}`,
      { disableCache: true, callerName: 'fetchChecklistGroupDefinitions' },
    );

    if (!response.success) {
      if (previous.length > 0) {
        return {
          definitions: previous,
          mustCopyDataFirst: cachedMustCopyDataFirst,
          allowCopy: cachedAllowCopy,
        };
      }
      const message =
        (typeof response.message === 'string' && response.message.trim()) ||
        (typeof response.error === 'string' && response.error.trim()) ||
        'Failed to load checklist group';
      throw new Error(message);
    }

    const checklistRows = normalizeDefinitionRows(response.data?.checklist);
    const mustCopyDataFirst = response.data?.mustCopyDataFirst === true;
    const allowCopy = response.data?.allowCopy === true;
    const merged = mergeKeyValueDefinitionFieldConfigFromPrevious(checklistRows, previous);

    try {
      await setIndexedDbItem(
        idbKey,
        { checklist: checklistRows, mustCopyDataFirst, allowCopy },
        { encryptData: true, namespace: 'data' },
      );
    } catch {
      // ignore cache write errors
    }

    return { definitions: merged, mustCopyDataFirst, allowCopy };
  })();

  checklistGroupInflight.set(key, task);
  try {
    return await task;
  } finally {
    if (checklistGroupInflight.get(key) === task) {
      checklistGroupInflight.delete(key);
    }
  }
}
