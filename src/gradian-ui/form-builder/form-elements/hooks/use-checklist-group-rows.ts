'use client';

import { useEffect, useState } from 'react';

import type { KeyValueInputItem } from '../components/KeyValueInput';
import { fetchChecklistGroupDefinitions } from '../utils/fetch-checklist-group-definitions';

async function fetchChecklistRows(referenceEntityId: string): Promise<KeyValueInputItem[]> {
  const id = String(referenceEntityId).trim();
  if (!id) return [];

  // Shares in-flight `/api/data/checklist-groups/:id` with useChecklistGroupDefinitions.
  const result = await fetchChecklistGroupDefinitions(id, 'checklist-groups');
  return result.definitions.filter((r) => r.enabled !== false && r.inactive !== true);
}

/**
 * Cached checklist definition rows for a checklist-groups document id (`referenceEntityId`).
 */
export function useChecklistGroupRows(referenceEntityId: string | undefined) {
  const [rows, setRows] = useState<KeyValueInputItem[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const id = String(referenceEntityId ?? '').trim();
    if (!id) {
      setRows([]);
      return;
    }

    let cancelled = false;
    setLoading(true);
    void fetchChecklistRows(id).then((next) => {
      if (!cancelled) {
        setRows(next);
        setLoading(false);
      }
    });

    return () => {
      cancelled = true;
    };
  }, [referenceEntityId]);

  return { checklistRows: rows, loading };
}

/** Preload multiple checklist groups into a ref-id → rows map. */
export function useChecklistGroupsByRefIds(referenceEntityIds: string[]) {
  const [byRefId, setByRefId] = useState<Record<string, KeyValueInputItem[]>>({});
  const [loading, setLoading] = useState(false);

  const key = referenceEntityIds.filter(Boolean).sort().join('|');

  useEffect(() => {
    const ids = key.split('|').filter(Boolean);
    if (ids.length === 0) {
      setByRefId({});
      return;
    }

    let cancelled = false;
    setLoading(true);
    void (async () => {
      const next: Record<string, KeyValueInputItem[]> = {};
      await Promise.all(
        ids.map(async (id) => {
          next[id] = await fetchChecklistRows(id);
        }),
      );
      if (!cancelled) {
        setByRefId(next);
        setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [key]);

  return { checklistByRefId: byRefId, loading };
}
