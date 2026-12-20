'use client';

import { useEffect, useState } from 'react';
import { getCachedUserRoleIds } from '@/gradian-ui/shared/utils/user-role-ids.cache';

/**
 * Loads HAS_MEMBER user-role ids for one or more users (logged-in + view-as)
 * and returns the union. `ready` is true when fetch finished (or skipped).
 * Uses shared memory + encrypted IndexedDB cache.
 */
export function useUserRoleIds(
  userIds: Array<string | null | undefined>,
  enabled: boolean,
): { roleIds: string[]; ready: boolean } {
  const normalizedKey = [
    ...new Set(
      userIds
        .map((id) => (typeof id === 'string' ? id.trim() : ''))
        .filter(Boolean),
    ),
  ]
    .sort()
    .join('|');

  const [roleIds, setRoleIds] = useState<string[]>([]);
  const [ready, setReady] = useState(!enabled);

  useEffect(() => {
    if (!enabled) {
      setRoleIds((prev) => (prev.length === 0 ? prev : []));
      setReady(true);
      return;
    }

    const ids = normalizedKey ? normalizedKey.split('|').filter(Boolean) : [];
    if (ids.length === 0) {
      setRoleIds((prev) => (prev.length === 0 ? prev : []));
      setReady(true);
      return;
    }

    let cancelled = false;
    setReady(false);

    void (async () => {
      try {
        const lists = await Promise.all(ids.map((id) => getCachedUserRoleIds(id)));
        if (cancelled) return;
        const union = [...new Set(lists.flat())];
        setRoleIds(union);
      } catch {
        if (!cancelled) setRoleIds([]);
      } finally {
        if (!cancelled) setReady(true);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [enabled, normalizedKey]);

  return { roleIds, ready };
}
