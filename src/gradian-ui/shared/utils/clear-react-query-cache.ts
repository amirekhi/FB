'use client';

import { QueryClient } from '@tanstack/react-query';

/** Payload for `react-query-cache-clear` and matching `localStorage` sync (see QueryProvider). */
export type SchemaCacheClearClientDetail = {
  /** Top-level React Query roots to invalidate after a full clear (e.g. `schemas`, `companies`). */
  queryKeys?: string[];
  /** When true, only remove listed IndexedDB keys and narrow React Query invalidation — no global `clear()`. */
  selective?: boolean;
  /** Exact IndexedDB `kvStore.key` values to delete (e.g. `enc:schemas:tasks`). */
  indexedDbKeysToRemove?: string[];
  /** Schema ids derived from `indexedDbKeysToRemove` for `['schemas', id]` invalidation. */
  reactQuerySchemaIds?: string[];
  /**
   * When true, skip clearing tenant/company Zustand stores during a full cache clear.
   * Use for tenant switches so selection is not wiped and re-validated against an empty list.
   */
  preserveAuthStores?: boolean;
  /** When true, clear caches but do not refetch active queries (avoids 401 loops during logout). */
  skipRefetch?: boolean;
  /** When true, wipe the entire Gradian UI IndexedDB kvStore (clear cache all). */
  clearAllIndexedDb?: boolean;
  /** When true, clear session/user IndexedDB rows only (clear cache user). */
  clearUserIndexedDb?: boolean;
};

/**
 * Notify the app (and other tabs) to apply cache-clear behavior after `/api/schemas/clear-cache`.
 *
 * Cross-tab sync uses a single `localStorage.setItem` ping. Do not `removeItem` afterward —
 * that fires a second storage event with `newValue === null`, which other tabs used to treat
 * as a full schemas/companies wipe (sidebar + schema list refresh).
 */
export function dispatchSchemaCacheClearClient(detail: SchemaCacheClearClientDetail): void {
  if (typeof window === 'undefined') {
    return;
  }
  window.dispatchEvent(new CustomEvent<SchemaCacheClearClientDetail>('react-query-cache-clear', { detail }));
  try {
    window.localStorage.setItem(
      'react-query-cache-cleared',
      JSON.stringify({ ...detail, clearedAt: Date.now() }),
    );
  } catch {
    // ignore quota / private mode
  }
}

/** Apply client cache clear after POST `/api/schemas/clear-cache/all`. */
export function dispatchFullClearCacheFromApiResponse(data: {
  reactQueryKeys?: string[];
  clearAllIndexedDb?: boolean;
  preserveAuthStores?: boolean;
}): void {
  const queryKeys =
    Array.isArray(data.reactQueryKeys) && data.reactQueryKeys.length > 0
      ? data.reactQueryKeys
      : ['schemas', 'companies'];
  dispatchSchemaCacheClearClient({
    queryKeys,
    clearAllIndexedDb: data.clearAllIndexedDb === true,
    preserveAuthStores: data.preserveAuthStores === true,
  });
}

/** Apply client cache clear after POST `/api/schemas/clear-cache` (user scope). */
export function dispatchUserClearCacheFromApiResponse(data: {
  reactQueryKeys?: string[];
  skipRefetch?: boolean;
}): void {
  const queryKeys =
    Array.isArray(data.reactQueryKeys) && data.reactQueryKeys.length > 0
      ? data.reactQueryKeys
      : ['user', 'entities'];
  dispatchSchemaCacheClearClient({
    queryKeys,
    clearUserIndexedDb: true,
    skipRefetch: data.skipRefetch === true,
    preserveAuthStores: true,
  });
}

/**
 * Clear React Query caches for schemas and companies
 * This should be called from the clear-cache API route or client-side
 */
export async function clearReactQueryCache(queryClient?: QueryClient) {
  // If queryClient is provided, use it directly (client-side)
  if (queryClient) {
    // Invalidate all schema-related queries
    await queryClient.invalidateQueries({ queryKey: ['schemas'] });
    // Invalidate all company-related queries
    await queryClient.invalidateQueries({ queryKey: ['companies'] });
    return;
  }

  // If no queryClient provided, dispatch a custom event for client-side handling
  // This is useful when called from server-side API routes
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('react-query-cache-clear', { detail: { queryKeys: ['schemas', 'companies'] } }));
  }
}

