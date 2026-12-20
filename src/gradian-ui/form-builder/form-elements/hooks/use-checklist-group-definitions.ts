'use client';

import { useCallback, useEffect, useState } from 'react';
import type { KeyValueInputItem } from '../components/KeyValueInput';
import { mergeKeyValueDefinitionFieldConfigFromPrevious } from '@/gradian-ui/schema-manager/utils/field-data-source-utils';
import type { ChecklistGroupDefinitionsResult } from '../utils/fetch-checklist-group-definitions';
import { fetchChecklistGroupDefinitions } from '../utils/fetch-checklist-group-definitions';

function areRowsEquivalent(a: KeyValueInputItem[], b: KeyValueInputItem[]): boolean {
  if (a.length !== b.length) return false;
  return a.every((row, index) => {
    const other = b[index];
    return (
      other &&
      row.id === other.id &&
      row.key === other.key &&
      row.componentType === other.componentType &&
      row.required === other.required &&
      row.inactive === other.inactive &&
      row.includeInCopy === other.includeInCopy &&
      row.unique === other.unique &&
      JSON.stringify(row.fieldConfig ?? null) === JSON.stringify(other.fieldConfig ?? null)
    );
  });
}

export function useChecklistGroupDefinitions(
  checklistGroupId: string | undefined,
  targetSchema = 'checklist-groups',
) {
  const hasGroupId = Boolean(String(checklistGroupId || '').trim());
  const [definitions, setDefinitions] = useState<KeyValueInputItem[]>([]);
  const [mustCopyDataFirst, setMustCopyDataFirst] = useState(false);
  const [allowCopy, setAllowCopy] = useState(false);
  /** Start loading when a group id is present so first paint is a skeleton, not an empty state. */
  const [loading, setLoading] = useState(hasGroupId);
  const [error, setError] = useState<string | null>(null);

  const fetchDefinitions = useCallback(async (): Promise<ChecklistGroupDefinitionsResult | null> => {
    const gid = String(checklistGroupId || '').trim();
    if (!gid) {
      setDefinitions([]);
      setMustCopyDataFirst(false);
      setAllowCopy(false);
      setError(null);
      setLoading(false);
      return { definitions: [], mustCopyDataFirst: false, allowCopy: false };
    }

    try {
      setLoading(true);
      setError(null);

      const result = await fetchChecklistGroupDefinitions(gid, targetSchema);
      let mergedRows = result.definitions;
      setDefinitions((prev) => {
        mergedRows = mergeKeyValueDefinitionFieldConfigFromPrevious(result.definitions, prev);
        return areRowsEquivalent(prev, mergedRows) ? prev : mergedRows;
      });
      setMustCopyDataFirst(result.mustCopyDataFirst);
      setAllowCopy(result.allowCopy);
      return {
        definitions: mergedRows,
        mustCopyDataFirst: result.mustCopyDataFirst,
        allowCopy: result.allowCopy,
      };
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load checklist group');
      return null;
    } finally {
      setLoading(false);
    }
  }, [checklistGroupId, targetSchema]);

  useEffect(() => {
    void fetchDefinitions();
  }, [fetchDefinitions]);

  return { definitions, mustCopyDataFirst, allowCopy, loading, error, refresh: fetchDefinitions };
}
