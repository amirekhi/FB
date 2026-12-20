'use client';

import { useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { useViewAsStore } from '@/stores/view-as.store';
import {
  hardRefreshCatalogsAfterViewAsChange,
  hydrateViewAsFromServer,
} from '@/gradian-ui/shared/utils/view-as-session.util';
import {
  subscribeViewAsTabSyncEvents,
  type ViewAsTabSyncPayload,
} from '@/gradian-ui/shared/utils/view-as-tab-sync';

/**
 * Sync view-as start/exit across open tabs (storage + BroadcastChannel).
 * Applies sibling payload, then re-hydrates from Redis and refreshes catalogs.
 */
export function ViewAsTabSyncListener() {
  const router = useRouter();
  const inFlight = useRef(false);

  useEffect(() => {
    return subscribeViewAsTabSyncEvents((payload: ViewAsTabSyncPayload) => {
      if (inFlight.current) return;
      inFlight.current = true;

      void (async () => {
        try {
          const store = useViewAsStore.getState();
          if (payload.active && payload.subject?.id) {
            store.setViewAs({
              active: true,
              actor: payload.actor ?? null,
              subject: payload.subject,
            });
          } else {
            store.clearViewAs();
          }

          // Redis is authoritative — reconcile if payload was stale.
          await hydrateViewAsFromServer();

          const subjectOrActor =
            useViewAsStore.getState().subject?.id ||
            useViewAsStore.getState().actor?.id ||
            null;
          await hardRefreshCatalogsAfterViewAsChange(subjectOrActor);
          router.refresh();
        } finally {
          inFlight.current = false;
        }
      })();
    });
  }, [router]);

  return null;
}
