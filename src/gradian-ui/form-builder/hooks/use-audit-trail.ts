'use client';

import { useCallback, useEffect, useState } from 'react';
import { fetchAuditTrail } from '../utils/audit-trail-api';
import type { AuditTrailEntry } from '../utils/audit-trail-types';

export interface UseAuditTrailOptions {
  schemaId: string | undefined;
  instanceId: string | undefined;
  enabled?: boolean;
}

export interface UseAuditTrailReturn {
  entries: AuditTrailEntry[];
  isLoading: boolean;
  error: string | null;
  refetch: () => Promise<void>;
}

export function useAuditTrail({
  schemaId,
  instanceId,
  enabled = true,
}: UseAuditTrailOptions): UseAuditTrailReturn {
  const [entries, setEntries] = useState<AuditTrailEntry[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!enabled || !schemaId || !instanceId) {
      setEntries([]);
      setIsLoading(false);
      setError(null);
      return;
    }

    setIsLoading(true);
    setError(null);
    try {
      const list = await fetchAuditTrail({ schemaId, instanceId });
      setEntries(list);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load audit trail');
      setEntries([]);
    } finally {
      setIsLoading(false);
    }
  }, [enabled, schemaId, instanceId]);

  useEffect(() => {
    load();
  }, [load]);

  return { entries, isLoading, error, refetch: load };
}
