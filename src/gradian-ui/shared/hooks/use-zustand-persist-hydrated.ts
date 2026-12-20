'use client';

import { useEffect, useState } from 'react';
import type { ZustandPersistApi } from '@/gradian-ui/shared/utils/zustand-persist-hydration.util';

/**
 * True after a `skipHydration` Zustand persist store has rehydrated.
 *
 * Does **not** call `rehydrate()` — AuthGuardProtected / LayoutDirLang own that.
 * Calling rehydrate from many mounted consumers races React 19 mount and
 * triggers "Can't perform a React state update on a component that hasn't mounted yet"
 * when encrypted storage resolves into useSyncExternalStore subscribers mid-tree.
 *
 * Fail-open after a short timeout so UI cannot hang if a host forgets to rehydrate.
 */
export function useZustandPersistHydrated(
  persist: ZustandPersistApi | undefined,
  timeoutMs = 3000,
): boolean {
  const [hydrated, setHydrated] = useState(() => {
    if (typeof window === 'undefined') return true;
    return persist?.hasHydrated?.() ?? true;
  });

  useEffect(() => {
    if (!persist?.hasHydrated) {
      setHydrated(true);
      return;
    }
    if (persist.hasHydrated()) {
      setHydrated(true);
      return;
    }

    let cancelled = false;
    const markHydrated = () => {
      if (cancelled) return;
      // Defer past the current commit so store notifies never land mid-mount.
      queueMicrotask(() => {
        if (!cancelled) setHydrated(true);
      });
    };

    const unsub = persist.onFinishHydration?.(markHydrated);

    if (persist.hasHydrated()) {
      markHydrated();
    }

    const timer = setTimeout(markHydrated, timeoutMs);

    return () => {
      cancelled = true;
      unsub?.();
      clearTimeout(timer);
    };
  }, [persist, timeoutMs]);

  return hydrated;
}
