'use client';

import { useEffect } from 'react';
import {
  handleCrossTabLogin,
  handleCrossTabLogout,
  subscribeAuthTabSyncEvents,
} from '../utils/auth-tab-sync';

/**
 * Listens for cross-tab auth events (login/logout) via localStorage storage
 * events and BroadcastChannel. Mounted on authenticated shells and
 * authentication routes so login tabs receive sibling login broadcasts.
 */
export function AuthTabSyncListener() {
  useEffect(() => {
    return subscribeAuthTabSyncEvents((event) => {
      if (event === 'logout') {
        void handleCrossTabLogout();
        return;
      }
      if (event === 'login') {
        void handleCrossTabLogin();
      }
    });
  }, []);

  return null;
}
