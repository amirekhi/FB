'use client';

import { useCallback, useEffect, useRef, useState, type MouseEvent } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import {
  cancelInFlightClientNavigation,
  claimNextClientNavigation,
  getCurrentNavigationPath,
  isSameNavigationTarget,
  navigateWithRouterFallback,
  subscribeClientNavigation,
} from '@/gradian-ui/shared/utils/safe-router-refresh';

const BUSY_SAME_TARGET_MS = 400;
const BUSY_MAX_MS = 15_000;
const BUSY_POLL_MS = 120;

/**
 * Lock + spin a nav Link from click until the route changes (or a brief lock when already
 * on the target). Used by sidebar items, home bookmarks, and the open-tasks bento.
 * Modifier / middle-clicks keep native Link behavior.
 *
 * A newer click cancels the previous navigation and clears its spinner. Repeat clicks
 * on the latest target still retry, with a hard assign if the router stalls.
 */
export function useSidebarNavLinkBusy(href: string) {
  const pathname = usePathname();
  const router = useRouter();
  const [isBusy, setIsBusy] = useState(false);
  const clearTimerRef = useRef<number | null>(null);
  const maxTimerRef = useRef<number | null>(null);
  const pollTimerRef = useRef<number | null>(null);
  const startPathRef = useRef<string | null>(null);
  const generationRef = useRef(0);

  const clearTimers = useCallback(() => {
    if (clearTimerRef.current != null) {
      window.clearTimeout(clearTimerRef.current);
      clearTimerRef.current = null;
    }
    if (maxTimerRef.current != null) {
      window.clearTimeout(maxTimerRef.current);
      maxTimerRef.current = null;
    }
    if (pollTimerRef.current != null) {
      window.clearInterval(pollTimerRef.current);
      pollTimerRef.current = null;
    }
  }, []);

  const endBusy = useCallback(() => {
    clearTimers();
    startPathRef.current = null;
    generationRef.current = 0;
    setIsBusy(false);
  }, [clearTimers]);

  const beginBusy = useCallback(() => {
    setIsBusy(true);
    clearTimers();
    maxTimerRef.current = window.setTimeout(endBusy, BUSY_MAX_MS);
    pollTimerRef.current = window.setInterval(() => {
      const start = startPathRef.current;
      if (!start) return;
      const now = getCurrentNavigationPath();
      if (now !== start) {
        endBusy();
      }
    }, BUSY_POLL_MS);
  }, [clearTimers, endBusy]);

  useEffect(() => {
    endBusy();
  }, [pathname, endBusy]);

  useEffect(
    () =>
      subscribeClientNavigation((generation) => {
        if (generationRef.current !== 0 && generationRef.current !== generation) {
          endBusy();
        }
      }),
    [endBusy],
  );

  useEffect(() => () => clearTimers(), [clearTimers]);

  const claimThisNavigation = useCallback(() => {
    claimNextClientNavigation((generation) => {
      generationRef.current = generation;
    });
  }, []);

  const onNavClick = useCallback(
    (event: MouseEvent<HTMLAnchorElement>, onNavigate?: () => void) => {
      if (event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) {
        onNavigate?.();
        return;
      }

      event.preventDefault();
      onNavigate?.();

      if (isSameNavigationTarget(href)) {
        claimThisNavigation();
        cancelInFlightClientNavigation();
        beginBusy();
        startPathRef.current = getCurrentNavigationPath();
        clearTimerRef.current = window.setTimeout(endBusy, BUSY_SAME_TARGET_MS);
        return;
      }

      claimThisNavigation();
      navigateWithRouterFallback(router, href);
      startPathRef.current = getCurrentNavigationPath();
      beginBusy();
    },
    [beginBusy, claimThisNavigation, endBusy, href, router],
  );

  return { isBusy, onNavClick };
};
