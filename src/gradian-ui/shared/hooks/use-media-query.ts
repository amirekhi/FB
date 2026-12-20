'use client';

import { useSyncExternalStore } from 'react';

/**
 * Subscribe to a CSS media query. Server snapshot should match the most common
 * first paint (usually desktop) to avoid hydration mismatches.
 */
export function useMediaQuery(query: string, serverSnapshot = false): boolean {
  return useSyncExternalStore(
    (onStoreChange) => {
      const mediaQuery = window.matchMedia(query);
      mediaQuery.addEventListener('change', onStoreChange);
      return () => mediaQuery.removeEventListener('change', onStoreChange);
    },
    () => window.matchMedia(query).matches,
    () => serverSnapshot,
  );
}
