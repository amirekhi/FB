'use client';

import { useEffect, useState } from 'react';
import { applySessionUserToStore } from './apply-session-user-to-store';
import { useTenantStore } from '@/stores/tenant.store';

/** Coalesce concurrent /api/auth/me hydrates across AuthGuard + SystemAdminRouteGuard. */
let fetchMeInflight: Promise<Record<string, unknown> | null> | null = null;
let hydrateMeInflight: Promise<boolean> | null = null;

export type SessionMeFetchStatus = 'pending' | 'ok' | 'unauthenticated' | 'unavailable';

let lastMeFetchStatus: SessionMeFetchStatus = 'pending';

export function getLastMeFetchStatus(): SessionMeFetchStatus {
  return lastMeFetchStatus;
}

/**
 * True once /api/auth/me has been attempted at least once this browser session.
 * Ensures entityType is always refreshed from Genora on first mount even when
 * the encrypted store already has a (potentially stale) ACL profile.
 */
let sessionHydrateDone = false;
const sessionHydrateListeners = new Set<() => void>();

function markSessionHydrateDone(): void {
  if (sessionHydrateDone) return;
  sessionHydrateDone = true;
  for (const listener of sessionHydrateListeners) {
    listener();
  }
}

export async function fetchSessionUserFromMe(): Promise<Record<string, unknown> | null> {
  if (typeof window === 'undefined') return null;
  if (fetchMeInflight) return fetchMeInflight;

  fetchMeInflight = (async () => {
    try {
      const tenantId = useTenantStore.getState().getTenantId();
      const tenantQuery =
        tenantId != null && tenantId !== -1 && String(tenantId).trim()
          ? `?tenantIds=${encodeURIComponent(String(tenantId))}`
          : '';
      const response = await fetch(`/api/auth/me${tenantQuery}`, {
        method: 'GET',
        credentials: 'include',
      });
      if (response.status === 401 || response.status === 403) {
        lastMeFetchStatus = 'unauthenticated';
        return null;
      }
      if (!response.ok) {
        lastMeFetchStatus = 'unavailable';
        return null;
      }
      const data = (await response.json()) as { user?: Record<string, unknown> | null };
      if (!data.user || typeof data.user !== 'object') {
        lastMeFetchStatus = 'unauthenticated';
        return null;
      }
      lastMeFetchStatus = 'ok';
      return data.user;
    } catch {
      lastMeFetchStatus = 'unavailable';
      return null;
    } finally {
      fetchMeInflight = null;
    }
  })();

  return fetchMeInflight;
}

/**
 * True if /api/auth/me hasn't been called yet this browser session.
 * Callers can use this to decide whether to force a hydrate even when the
 * store already has a complete ACL profile (e.g. stale entityType in localStorage).
 */
export function isSessionHydratePending(): boolean {
  return !sessionHydrateDone;
}

/** Subscribe to the first /api/auth/me attempt finishing (success or failure). */
export function subscribeSessionUserHydrated(listener: () => void): () => void {
  sessionHydrateListeners.add(listener);
  return () => {
    sessionHydrateListeners.delete(listener);
  };
}

/** Reactive: true after the first /api/auth/me attempt this session. */
export function useSessionUserHydrated(): boolean {
  const [done, setDone] = useState(() => sessionHydrateDone);

  useEffect(() => {
    if (sessionHydrateDone) {
      setDone(true);
      return;
    }
    return subscribeSessionUserHydrated(() => setDone(true));
  }, []);

  return done;
}

/** Load authoritative user row when encrypted store is empty (cold profile). */
export async function hydrateUserStoreFromMe(): Promise<boolean> {
  // Concurrent AuthGuard + SystemAdminRouteGuard + Strict Mode share one /me.
  if (hydrateMeInflight) {
    return hydrateMeInflight;
  }

  hydrateMeInflight = (async () => {
    try {
      const user = await fetchSessionUserFromMe();
      if (!user) return false;
      const applied = applySessionUserToStore(user);
      if (applied) {
        const userId = String(user.id ?? user.userId ?? user.sub ?? '').trim();
        if (userId) {
          try {
            const { ensureCurrentUserRoleIdsCached } = await import(
              '@/gradian-ui/shared/utils/user-role-ids.cache'
            );
            void ensureCurrentUserRoleIdsCached(userId);
          } catch {
            // non-fatal
          }
        }
        try {
          const { hydrateViewAsFromServer } = await import(
            '@/gradian-ui/shared/utils/view-as-session.util'
          );
          // Coalesced with AuthGuard's dedicated view-as probe.
          const active = await hydrateViewAsFromServer();
          if (active) {
            const subjectId = (
              await import('@/stores/view-as.store')
            ).useViewAsStore.getState().subject?.id;
            if (subjectId) {
              const { ensureCurrentUserRoleIdsCached } = await import(
                '@/gradian-ui/shared/utils/user-role-ids.cache'
              );
              void ensureCurrentUserRoleIdsCached(subjectId, { forceRefresh: true });
            }
          }
        } catch {
          // non-fatal
        }
      }
      return applied;
    } finally {
      // Always release welcome-title waiting, even when /me fails.
      markSessionHydrateDone();
    }
  })().finally(() => {
    hydrateMeInflight = null;
  });

  return hydrateMeInflight;
}

/** Reset coalesce state (logout / tests). */
export function resetMeHydrateCoalesce(): void {
  fetchMeInflight = null;
  hydrateMeInflight = null;
  sessionHydrateDone = false;
  lastMeFetchStatus = 'pending';
}

/** @deprecated use resetMeHydrateCoalesce */
export function resetMeHydrateCoalesceForTests(): void {
  resetMeHydrateCoalesce();
}
