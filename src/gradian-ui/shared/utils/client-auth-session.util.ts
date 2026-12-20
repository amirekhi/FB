'use client';

import { REQUIRE_LOGIN } from '@/gradian-ui/shared/configs/env-config';

let lastServedCacheUserId: string | null = null;
let lastServedCacheTenantId: string | null = null;

/** Reset identity gate (tests / logout). */
export function resetAuthGatedIndexedDbCacheIdentity(): void {
  lastServedCacheUserId = null;
  lastServedCacheTenantId = null;
}

/**
 * Whether IndexedDB-backed API cache hits are safe to serve without a network call.
 * When login is required: fail closed until a resolved user is in memory.
 * Persist hydration is preferred, but an in-memory user (JWT sync before
 * persist finishes) is enough — waiting on hasHydrated alone blocked catalogs
 * on hard refresh even after AuthGuard restored the session.
 */
export async function shouldServeAuthGatedIndexedDbCache(): Promise<boolean> {
  if (typeof window === 'undefined') return false;
  if (!REQUIRE_LOGIN) return true;

  try {
    const { useUserStore } = await import('@/stores/user.store');
    const user = useUserStore.getState().user;
    if (user === null) return false;

    const persist = useUserStore.persist;
    const hydrated = persist?.hasHydrated?.() ?? true;
    // Before persist rehydrate, only trust an explicitly synced user (not a
    // stale Guest stub). Identity change gate below still protects catalogs.
    if (!hydrated && !user?.id) return false;

    const userId = user?.id != null ? String(user.id) : null;

    let tenantId: string | null = null;
    try {
      const { useTenantStore } = await import('@/stores/tenant.store');
      const tid = useTenantStore.getState().getTenantId();
      tenantId = tid != null ? String(tid) : null;
    } catch {
      // non-fatal
    }

    if (
      lastServedCacheUserId !== null &&
      (lastServedCacheUserId !== userId || lastServedCacheTenantId !== tenantId)
    ) {
      return false;
    }

    lastServedCacheUserId = userId;
    lastServedCacheTenantId = tenantId;
    return true;
  } catch {
    return false;
  }
}
