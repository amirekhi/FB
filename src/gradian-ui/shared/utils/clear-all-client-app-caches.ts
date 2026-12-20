'use client';

import { getAllReactQueryKeys } from '@/gradian-ui/shared/configs/cache-config';
import { loggingCustom } from '@/gradian-ui/shared/utils/logging-custom';
import { LogType } from '@/gradian-ui/shared/configs/log-config';
import {
  dispatchFullClearCacheFromApiResponse,
  type SchemaCacheClearClientDetail,
} from '@/gradian-ui/shared/utils/clear-react-query-cache';

/** Non-auth localStorage keys cleared during a full "clear cache all" (user stays signed in). */
const FULL_CLEAR_LOCAL_STORAGE_KEYS = [
  'menu-items-store',
  'encrypted:menu-items-store',
  'graph-viewer-data',
  'last_interaction',
  // Intentionally omit react-query-cache-cleared: removing it fires a storage event
  // with null newValue in sibling tabs (handled as no-op now, but leave the ping key alone).
  'sidebar-collapsed',
  'sidebar-accordion-state',
  'kanban-column-order',
  'health-failed-cycles',
  'chat-list-cache',
  'agent-next-action',
  'markdown-editor-draft',
  'graph-embedded-handoff',
  'skip_key',
] as const;

function removeLocalStorageKeys(keys: readonly string[]): void {
  if (typeof window === 'undefined' || typeof localStorage === 'undefined') return;
  for (const key of keys) {
    try {
      localStorage.removeItem(key);
    } catch (error) {
      loggingCustom(LogType.CLIENT_LOG, 'warn', `[clear-all-client] Failed to remove localStorage key ${key}: ${error instanceof Error ? error.message : String(error)}`);
    }
  }
}

/**
 * Full client wipe: localStorage (non-auth), then React Query + IndexedDB (incl. graph designer)
 * via the clear-cache event — avoids a second Dexie.delete racing the handler.
 */
export async function clearAllClientAppCaches(
  detail?: Partial<SchemaCacheClearClientDetail>,
): Promise<void> {
  removeLocalStorageKeys(FULL_CLEAR_LOCAL_STORAGE_KEYS);

  try {
    const { clearCompanySelectorResolvedOptionsCache } = await import(
      '@/gradian-ui/shared/utils/company-bootstrap'
    );
    clearCompanySelectorResolvedOptionsCache();
  } catch (error) {
    loggingCustom(
      LogType.CLIENT_LOG,
      'warn',
      `[clear-all-client] Company bootstrap memory clear failed: ${error instanceof Error ? error.message : String(error)}`,
    );
  }

  dispatchFullClearCacheFromApiResponse({
    reactQueryKeys: detail?.queryKeys ?? getAllReactQueryKeys(),
    clearAllIndexedDb: true,
    preserveAuthStores: detail?.preserveAuthStores ?? true,
  });
}
