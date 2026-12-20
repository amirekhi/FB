'use client';

import { loggingCustom } from '@/gradian-ui/shared/utils/logging-custom';
import { LogType } from '@/gradian-ui/shared/configs/log-config';
import {
  clearSessionTenantAndCompanyIndexedDb,
  removeAllMenuItemsDataRowsFromCache,
} from '@/gradian-ui/indexdb-manager/data-record-cache';
import {
  dispatchUserClearCacheFromApiResponse,
  type SchemaCacheClearClientDetail,
} from '@/gradian-ui/shared/utils/clear-react-query-cache';

async function clearUserGraphDesignerIndexedDb(): Promise<void> {
  try {
    const graphDb = await import('@/domains/graph-designer/utils/graph-db');
    await graphDb.clearAllGraphDesignerDb();
    const outgoingKinds = await import(
      '@/domains/graph-designer/utils/graph-navigation/outgoing-kinds-cache'
    );
    await outgoingKinds.clearOutgoingKindsCache();
  } catch (error) {
    loggingCustom(
      LogType.CLIENT_LOG,
      'warn',
      `[clear-user-client] Graph designer IndexedDB clear failed: ${error instanceof Error ? error.message : String(error)}`,
    );
  }
}

/** Session-scoped IndexedDB rows (tenant, company, menu-items) without wiping shared catalog caches. */
export async function clearUserScopedClientIndexedDb(): Promise<void> {
  try {
    await clearSessionTenantAndCompanyIndexedDb();
  } catch (error) {
    loggingCustom(
      LogType.CLIENT_LOG,
      'warn',
      `[clear-user-client] Session tenant/company IndexedDB clear failed: ${error instanceof Error ? error.message : String(error)}`,
    );
  }
  try {
    await removeAllMenuItemsDataRowsFromCache();
  } catch (error) {
    loggingCustom(
      LogType.CLIENT_LOG,
      'warn',
      `[clear-user-client] Menu items IndexedDB clear failed: ${error instanceof Error ? error.message : String(error)}`,
    );
  }
  // Do not clear shared schema catalog caches here — user-scoped logout/clear must
  // leave schemas-summary warm so sibling tabs keep their sidebar.
  await clearUserGraphDesignerIndexedDb();
}

/**
 * User-scoped client wipe: dispatches React Query invalidation; IndexedDB handled in QueryProvider.
 */
export async function clearUserClientAppCaches(
  detail?: Partial<SchemaCacheClearClientDetail>,
): Promise<void> {
  dispatchUserClearCacheFromApiResponse({
    reactQueryKeys: detail?.queryKeys ?? ['user', 'entities'],
    skipRefetch: detail?.skipRefetch,
  });
}
