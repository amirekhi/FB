'use client';

import { useEffect } from 'react';
import { CLEAR_CACHE_INITIATOR_HEADER } from '../utils/clear-cache-client';
import { isApiActivityUrl, touchUserActivity } from '../utils/user-activity';

let installCount = 0;
/** Active wrapper identity — used so uninstall never clobbers a newer patch. */
let installedWrapper: typeof window.fetch | null = null;
/** Snapshot of `window.fetch` at install time (closed over by the wrapper). */
let previousFetch: typeof window.fetch | null = null;

function installFetchInterceptor(): void {
  if (typeof window === 'undefined' || typeof window.fetch !== 'function') return;
  // Already the active patch — Strict Mode remount / multi-consumer.
  if (installedWrapper && window.fetch === installedWrapper) return;

  // Always snapshot the current fetch. Never read a mutable module binding at
  // call time — that races with other fetch patches (e.g. AntV infographic) and
  // can bind the wrapper to itself → Maximum call stack size exceeded.
  const underlying = window.fetch.bind(window);
  previousFetch = underlying;

  const wrapper: typeof window.fetch = async (input, init) => {
    const url =
      typeof input === 'string'
        ? input
        : input instanceof URL
          ? input.href
          : input.url;

    if (process.env.NODE_ENV !== 'production') {
      try {
        const path = new URL(url, window.location.origin).pathname;
        if (path.includes('/api/schemas/clear-cache')) {
          const headers = new Headers(
            init?.headers ?? (input instanceof Request ? input.headers : undefined),
          );
          if (!headers.get(CLEAR_CACHE_INITIATOR_HEADER)) {
            console.warn(
              '[clear-cache] fetch without X-Gradian-Initiator — raw caller (Network Initiator may be empty):',
              url,
            );
            console.trace();
          }
        }
      } catch {
        // ignore URL parse errors
      }
    }

    const response = await underlying(input, init);

    try {
      if (response.ok && isApiActivityUrl(url)) {
        touchUserActivity();
      }
    } catch {
      // ignore URL parse errors
    }

    return response;
  };

  installedWrapper = wrapper;
  window.fetch = wrapper;
}

function uninstallFetchInterceptor(): void {
  if (typeof window === 'undefined' || installCount > 0 || !installedWrapper) return;
  // Only restore if we are still the topmost patch; otherwise a newer wrapper
  // owns window.fetch and will unwind itself.
  if (window.fetch === installedWrapper && previousFetch) {
    window.fetch = previousFetch;
  }
  installedWrapper = null;
  previousFetch = null;
}

/**
 * Records successful same-origin /api/ responses as user activity
 * (covers raw fetch paths such as task inbox that bypass apiRequest).
 * In dev, logs a stack trace for clear-cache calls missing X-Gradian-Initiator.
 */
export function UserActivityFetchInterceptor() {
  useEffect(() => {
    installCount += 1;
    installFetchInterceptor();

    return () => {
      installCount = Math.max(0, installCount - 1);
      uninstallFetchInterceptor();
    };
  }, []);

  return null;
}

/** Test-only: install without React (ref-count +1). */
export function installUserActivityFetchInterceptorForTests(): void {
  installCount += 1;
  installFetchInterceptor();
}

/** Test-only: release without React (ref-count -1). */
export function releaseUserActivityFetchInterceptorForTests(): void {
  installCount = Math.max(0, installCount - 1);
  uninstallFetchInterceptor();
}

/** Test-only reset. */
export function resetUserActivityFetchInterceptorForTests(): void {
  if (typeof window !== 'undefined' && installedWrapper && window.fetch === installedWrapper && previousFetch) {
    window.fetch = previousFetch;
  }
  installCount = 0;
  installedWrapper = null;
  previousFetch = null;
}
