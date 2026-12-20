/* AUTO-GENERATED stand-in — third-app / host module excluded from form-builder extraction */
'use client';

import { useEffect } from 'react';
import { useUserStore } from '@/stores/user.store';
import { useTenantStore } from '@/stores/tenant.store';
import { useCompanyStore } from '@/stores/company.store';
import { useViewAsStore } from '@/stores/view-as.store';

// gradian-app: AUTH_SESSION_BOOTSTRAP_WAIT_MS in gradian-ui/shared/utils/auth-session-bootstrap.ts
const VIEW_AS_FAIL_OPEN_MS = 12_000;

/**
 * The store bootstrap AuthGuardProtected owns in gradian-app (login / token probing is
 * not extracted). Stores use `skipHydration`, and catalog hooks such as useSchemas stay
 * in their loading state until the tenant store rehydrates and view-as hydrates.
 */
export function HostSessionBootstrap() {
  useEffect(() => {
    // setTimeout(0) waits for sibling mount effects so async decrypt does not notify
    // useSyncExternalStore subscribers mid-mount (React 19).
    const rehydrateTimer = window.setTimeout(() => {
      void useUserStore.persist.rehydrate();
      void useTenantStore.persist.rehydrate();
      void useCompanyStore.persist.rehydrate();
    }, 0);
    return () => window.clearTimeout(rehydrateTimer);
  }, []);

  useEffect(() => {
    let cancelled = false;
    const failOpenTimer = window.setTimeout(() => {
      if (!cancelled && !useViewAsStore.getState().hydrated) {
        useViewAsStore.getState().markHydrated();
      }
    }, VIEW_AS_FAIL_OPEN_MS);

    void import('@/gradian-ui/shared/utils/view-as-session.util').then(({ hydrateViewAsFromServer }) => {
      if (!cancelled) void hydrateViewAsFromServer();
    });

    return () => {
      cancelled = true;
      window.clearTimeout(failOpenTimer);
    };
  }, []);

  return null;
}
