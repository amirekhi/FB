'use client';

/** React Query roots cleared after login so catalog data is never reused across sessions. */
export const LOGIN_CATALOG_CLEAR_QUERY_KEYS = ['schemas-summary', 'schemas', 'menu-items'] as const;

/**
 * Wipe legacy IndexedDB catalog rows and notify React Query to refetch schema/menu catalog.
 * Called on login (initiating tab) and cross-tab login sync.
 */
export async function clearLoginCatalogCaches(): Promise<void> {
  await Promise.all([
    (async () => {
      try {
        const { clearSchemasSummaryCache } = await import(
          '@/gradian-ui/indexdb-manager/schemas-summary-cache'
        );
        await clearSchemasSummaryCache();
      } catch {
        // non-fatal
      }
    })(),
    (async () => {
      try {
        const { clearClientSchemaCache } = await import(
          '@/gradian-ui/schema-manager/utils/client-schema-cache'
        );
        await clearClientSchemaCache();
      } catch {
        // non-fatal
      }
    })(),
    (async () => {
      try {
        const { clearMenuItemsCache } = await import('@/stores/menu-items.store');
        await clearMenuItemsCache();
      } catch {
        // non-fatal
      }
    })(),
  ]);

  try {
    const { dispatchSchemaCacheClearClient } = await import('./clear-react-query-cache');
    dispatchSchemaCacheClearClient({
      queryKeys: [...LOGIN_CATALOG_CLEAR_QUERY_KEYS],
      preserveAuthStores: true,
    });
  } catch {
    // non-fatal
  }
}
