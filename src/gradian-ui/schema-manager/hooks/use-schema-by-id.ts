'use client';

import React from 'react';
import { useQuery, QueryClientContext } from '@tanstack/react-query';
import { FormSchema } from '../types/form-schema';
import { getStaleTimeForPath, getGcTimeForPath } from '@/gradian-ui/shared/configs/cache-config';
import { cacheSchemaClientSide } from '../utils/schema-client-cache';
import {
  ensureSchemaInClientCache,
  hasMinimalSchemaDefinition,
  pickRicherSchemaDefinition,
  stampTrustedSchemaPageAcl,
} from '../utils/client-schema-cache';
import { useTenantStore } from '@/stores/tenant.store';
import { useZustandPersistHydrated } from '@/gradian-ui/shared/hooks/use-zustand-persist-hydrated';

/**
 * Hook to fetch a single schema by ID with client-side caching using React Query
 * This deduplicates requests and shares cache across all components
 * Uses the QueryClient from QueryClientProvider context when available (graceful when absent, e.g. SSR)
 */
export function useSchemaById(
  schemaId: string | null | undefined,
  options?: { enabled?: boolean; initialData?: FormSchema; forceRefresh?: boolean; trustInitialData?: boolean },
) {
  const queryClient = React.useContext(QueryClientContext);
  const trustInitialData = options?.trustInitialData === true && !!options?.initialData;
  // Tenant persist uses skipHydration. Fetching /api/schemas/[id] before restore
  // omits tenantIds and 400s on non-localhost (same hazard as use-schemas).
  const tenantStoreHydrated = useZustandPersistHydrated(useTenantStore.persist);

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['schemas', schemaId],
    queryFn: async () => {
      if (!schemaId) {
        throw new Error('Schema ID is required');
      }
      const schema = await ensureSchemaInClientCache(schemaId, {
        fallback: options?.initialData,
        forceRefresh: options?.forceRefresh,
      });
      const resolved = pickRicherSchemaDefinition(schema, options?.initialData);
      if (!resolved) {
        throw new Error('Failed to fetch schema');
      }
      // Page SSR ACL wins over stale RQ/IDB viewer stamps when trustInitialData is set.
      const withTrustedAcl = trustInitialData
        ? stampTrustedSchemaPageAcl(resolved, options?.initialData) ?? resolved
        : resolved;
      if (queryClient) {
        await cacheSchemaClientSide(withTrustedAcl, { queryClient, persist: false });
      }
      return withTrustedAcl;
    },
    enabled: options?.enabled !== false && !!schemaId && tenantStoreHydrated,
    initialData: options?.initialData,
    staleTime: getStaleTimeForPath(`/api/schemas/${schemaId || ''}`),
    gcTime: getGcTimeForPath(`/api/schemas/${schemaId || ''}`),
    refetchOnMount: (query) => {
      if (!hasMinimalSchemaDefinition(query.state.data as FormSchema | undefined)) {
        return 'always';
      }
      return trustInitialData ? false : 'always';
    },
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
    retry: 2,
    retryDelay: 1000,
    // Global QueryClient enables throwOnError; embedded markdown forms must handle errors locally.
    throwOnError: false,
  });

  React.useEffect(() => {
    if (!trustInitialData || !schemaId || !options?.initialData) return;
    if (!tenantStoreHydrated) return;
    // SSR already has a full definition — do not recache on every /page/:id open.
    if (hasMinimalSchemaDefinition(options.initialData)) return;
    void ensureSchemaInClientCache(schemaId, { fallback: options.initialData }).then((cached) => {
      const resolved =
        stampTrustedSchemaPageAcl(
          pickRicherSchemaDefinition(cached, options.initialData),
          options.initialData,
        ) ?? pickRicherSchemaDefinition(cached, options.initialData);
      if (resolved && queryClient) {
        void cacheSchemaClientSide(resolved, { queryClient, persist: false });
      }
    });
  }, [trustInitialData, schemaId, options?.initialData, queryClient, tenantStoreHydrated]);

  const merged = pickRicherSchemaDefinition(data, options?.initialData) ?? data ?? null;
  // Soft-nav first paint: RQ may already hold a stale viewer stamp; prefer this page's SSR ACL.
  const schema = trustInitialData
    ? stampTrustedSchemaPageAcl(merged, options?.initialData) ?? merged
    : merged;

  return {
    schema,
    isLoading,
    error,
    refetch,
  };
}
