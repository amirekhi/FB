'use client';

import { apiRequest } from '@/gradian-ui/shared/utils/api';
import { useViewAsStore, type ViewAsSubjectSummary } from '@/stores/view-as.store';
import { broadcastViewAsTabSyncEvent } from '@/gradian-ui/shared/utils/view-as-tab-sync';

type ViewAsApiData = {
  active?: boolean;
  actor?: ViewAsSubjectSummary | null;
  subject?: (ViewAsSubjectSummary & { startedAt?: number }) | null;
};

/** Coalesce concurrent hydrates (AuthGuard + /me + SystemAdminRouteGuard + Strict Mode). */
let hydrateViewAsInflight: Promise<boolean> | null = null;
let hydrateViewAsCompletedAt = 0;
const HYDRATE_VIEW_AS_SUCCESS_TTL_MS = 15_000;

function applyViewAsPayload(data: ViewAsApiData | null | undefined): void {
  const store = useViewAsStore.getState();
  if (!data?.active || !data.subject?.id) {
    store.clearViewAs();
    return;
  }
  store.setViewAs({
    active: true,
    actor: data.actor ?? null,
    subject: {
      id: data.subject.id,
      label: data.subject.label || data.subject.id,
      avatar: data.subject.avatar,
      email: data.subject.email,
      username: data.subject.username,
      startedAt: data.subject.startedAt,
    },
  });
}

async function hydrateViewAsFromServerOnce(): Promise<boolean> {
  const store = useViewAsStore.getState();
  try {
    const res = await apiRequest<ViewAsApiData>('/api/auth/view-as', {
      callerName: 'hydrateViewAsFromServer',
    });
    if (!res?.success) {
      store.clearViewAs();
      return false;
    }
    applyViewAsPayload(res.data);
    return Boolean(res.data?.active);
  } catch {
    store.clearViewAs();
    return false;
  } finally {
    // Always mark hydrated — catalogs must not stay skeleton-blocked if /view-as fails.
    // Always mark hydrated — catalogs must not stay skeleton-blocked if /view-as fails.
    useViewAsStore.getState().markHydrated();
  }
}

/**
 * Hydrate UI badge/banner from Redis-backed GET /api/auth/view-as.
 * Safe for all authenticated users (returns active:false when not viewing-as).
 * Concurrent callers share one in-flight request; recent successes are reused.
 */
export async function hydrateViewAsFromServer(options?: {
  force?: boolean;
}): Promise<boolean> {
  const force = options?.force === true;
  const store = useViewAsStore.getState();
  if (
    !force &&
    store.hydrated &&
    Date.now() - hydrateViewAsCompletedAt < HYDRATE_VIEW_AS_SUCCESS_TTL_MS
  ) {
    return store.active;
  }
  if (!force && hydrateViewAsInflight) {
    return hydrateViewAsInflight;
  }

  hydrateViewAsInflight = hydrateViewAsFromServerOnce()
    .then((active) => {
      hydrateViewAsCompletedAt = Date.now();
      return active;
    })
    .finally(() => {
      hydrateViewAsInflight = null;
    });

  return hydrateViewAsInflight;
}

export async function startViewAsSession(userId: string): Promise<{
  ok: boolean;
  error?: string;
  subject?: ViewAsSubjectSummary;
}> {
  const res = await apiRequest<ViewAsApiData>('/api/auth/view-as', {
    method: 'POST',
    body: { userId },
    callerName: 'startViewAsSession',
  });
  if (!res?.success || !res.data?.subject?.id) {
    return {
      ok: false,
      error:
        (typeof res?.error === 'string' && res.error.trim()) ||
        (typeof (res as { message?: unknown })?.message === 'string' &&
          String((res as { message?: string }).message).trim()) ||
        'Failed to start view-as.',
    };
  }
  applyViewAsPayload(res.data);
  hydrateViewAsCompletedAt = Date.now();
  broadcastViewAsTabSyncEvent('start', {
    active: true,
    actor: res.data.actor ?? null,
    subject: {
      id: res.data.subject.id,
      label: res.data.subject.label || res.data.subject.id,
      avatar: res.data.subject.avatar,
      email: res.data.subject.email,
      username: res.data.subject.username,
      startedAt: res.data.subject.startedAt,
    },
  });
  return { ok: true, subject: res.data.subject };
}

export async function stopViewAsSession(): Promise<{ ok: boolean; error?: string }> {
  const res = await apiRequest<ViewAsApiData>('/api/auth/view-as', {
    method: 'DELETE',
    callerName: 'stopViewAsSession',
  });
  useViewAsStore.getState().clearViewAs();
  hydrateViewAsCompletedAt = Date.now();
  broadcastViewAsTabSyncEvent('exit', { active: false });
  if (!res?.success) {
    return {
      ok: false,
      error: typeof res?.error === 'string' ? res.error : 'Failed to exit view-as.',
    };
  }
  return { ok: true };
}

/**
 * Hard-refresh catalogs/roles after view-as start/exit so navigation matches subject.
 */
export async function hardRefreshCatalogsAfterViewAsChange(
  subjectOrActorUserId: string | null | undefined,
): Promise<void> {
  try {
    const { clearClientSchemaCache } = await import(
      '@/gradian-ui/schema-manager/utils/client-schema-cache'
    );
    await clearClientSchemaCache();
  } catch {
    // non-fatal
  }

  try {
    const { ensureCurrentUserRoleIdsCached } = await import(
      '@/gradian-ui/shared/utils/user-role-ids.cache'
    );
    if (subjectOrActorUserId) {
      await ensureCurrentUserRoleIdsCached(subjectOrActorUserId, { forceRefresh: true });
    }
  } catch {
    // non-fatal
  }

  if (typeof window !== 'undefined') {
    try {
      window.dispatchEvent(new CustomEvent('gradian:view-as-catalogs-refresh'));
    } catch {
      // non-fatal
    }
  }
}

/**
 * Refresh catalogs/roles in the background. Do not await `router.refresh()` —
 * it can hang in the App Router and would leave the view-as picker locked.
 */
export function queueViewAsClientRefresh(
  subjectOrActorUserId: string | null | undefined,
  refreshRouter?: () => void,
): void {
  void hardRefreshCatalogsAfterViewAsChange(subjectOrActorUserId).finally(() => {
    try {
      refreshRouter?.();
    } catch {
      // non-fatal
    }
  });
}

/** Reset coalesce state (logout / tests). */
export function resetViewAsHydrateCoalesce(): void {
  hydrateViewAsInflight = null;
  hydrateViewAsCompletedAt = 0;
}

/** @deprecated use resetViewAsHydrateCoalesce */
export function resetViewAsHydrateCoalesceForTests(): void {
  resetViewAsHydrateCoalesce();
}
