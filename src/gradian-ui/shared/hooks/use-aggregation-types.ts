'use client';

import { useQuery } from '@tanstack/react-query';
import { apiRequest } from '@/gradian-ui/shared/utils/api';
import { useZustandPersistHydrated } from '@/gradian-ui/shared/hooks/use-zustand-persist-hydrated';
import { useTenantStore } from '@/stores/tenant.store';
import {
  readDataSchemaRowsFromCache,
  persistDataSchemaRowsToCache,
} from '@/gradian-ui/indexdb-manager/data-record-cache';
import { shouldCacheDataSchema } from '@/gradian-ui/shared/configs/app-cache-registry';

export interface AggregationType {
  id: string;
  name: string;
  title: string;
  symbol: string;
  color?: string;
  sqlEquivalent?: string;
  description?: string;
}

/** Shared with business rules and schema builder (relation list calculations). */
const AGGREGATION_TYPES_QUERY_KEY = ['business-rules', 'aggregation-types'] as const;
const AGGREGATION_TYPES_SCHEMA_ID = 'aggregation-types';

function mapAggregationType(type: any): AggregationType {
  return {
    id: type.id,
    name: type.name,
    title: type.title,
    symbol: type.symbol,
    color: type.color,
    sqlEquivalent: type.sqlEquivalent,
    description: type.description,
  };
}

export function useAggregationTypes() {
  // Tenant persist uses skipHydration. Fetching before it restores omits tenantIds
  // and the data API rejects the call on non-localhost hosts.
  const tenantStoreHydrated = useZustandPersistHydrated(useTenantStore.persist);

  const { data: aggregationTypes = [], isLoading, error } = useQuery({
    queryKey: AGGREGATION_TYPES_QUERY_KEY,
    enabled: tenantStoreHydrated,
    throwOnError: false,
    queryFn: async () => {
      const cacheEnabled = shouldCacheDataSchema(AGGREGATION_TYPES_SCHEMA_ID);
      if (cacheEnabled) {
        const cachedRows = await readDataSchemaRowsFromCache<any>(AGGREGATION_TYPES_SCHEMA_ID);
        if (Array.isArray(cachedRows) && cachedRows.length > 0) {
          return cachedRows.map(mapAggregationType);
        }
      }

      const result = await apiRequest<any[]>('/api/data/aggregation-types', {
        callerName: 'useAggregationTypes',
      });
      if (!result.success || !Array.isArray(result.data)) {
        throw new Error(result.error || 'Failed to fetch aggregation types');
      }

      const transformedTypes: AggregationType[] = result.data.map(mapAggregationType);
      if (cacheEnabled) {
        await persistDataSchemaRowsToCache(AGGREGATION_TYPES_SCHEMA_ID, result.data);
      }
      return transformedTypes;
    },
    // Prefer warm reads: same IndexedDB `enc:data:aggregation-types` path as business rules; avoid constant refetch.
    staleTime: 1000 * 60 * 60,
    gcTime: 1000 * 60 * 60 * 24,
    refetchOnMount: false,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });

  return {
    aggregationTypes,
    isLoading: !tenantStoreHydrated || isLoading,
    error: error ? (error instanceof Error ? error.message : 'Failed to load aggregation types') : null,
  };
}
