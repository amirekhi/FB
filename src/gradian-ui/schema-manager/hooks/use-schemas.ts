'use client';

import { useCallback, useEffect, useMemo } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { apiRequest } from '@/gradian-ui/shared/utils/api';
import { FormSchema } from '../types/form-schema';
import { getCacheConfigByPath, THIRTY_MINUTES_MS } from '@/gradian-ui/shared/configs/cache-config';
import { useViewAsStore } from '@/stores/view-as.store';
import { useTenantStore } from '@/stores/tenant.store';
import { useZustandPersistHydrated } from '@/gradian-ui/shared/hooks/use-zustand-persist-hydrated';

/** Stable empty array to avoid new [] on every render when data is undefined (prevents effect dependency churn). */
const EMPTY_SCHEMAS: FormSchema[] = [];

/** Ready-but-empty entitlement: revalidate cheaply instead of sticky 30m empty. */
const READY_EMPTY_STALE_TIME_MS = 30_000;

export const SCHEMAS_QUERY_KEY = ['schemas'] as const;
export const SCHEMAS_SUMMARY_QUERY_KEY = ['schemas-summary'] as const;

/** Matches BFF {@link ACL_CATCH_ALL_UNAVAILABLE_CODE}. */
export const ACL_CATCH_ALL_UNAVAILABLE_CODE = 'ACL_CATCH_ALL_UNAVAILABLE';
export const ACL_MEMBERSHIP_UNAVAILABLE_CODE = 'ACL_MEMBERSHIP_UNAVAILABLE';

export class AclCatchAllUnavailableError extends Error {
  readonly code = ACL_CATCH_ALL_UNAVAILABLE_CODE;
  readonly statusCode = 503;

  constructor(message = 'Schema catalog ACL is temporarily unavailable') {
    super(message);
    this.name = 'AclCatchAllUnavailableError';
  }
}

export function isAclCatchAllUnavailableError(
  error: unknown,
): error is AclCatchAllUnavailableError {
  if (error instanceof AclCatchAllUnavailableError) return true;
  if (!error || typeof error !== 'object') return false;
  const code = (error as { code?: unknown }).code;
  return (
    code === ACL_CATCH_ALL_UNAVAILABLE_CODE ||
    code === ACL_MEMBERSHIP_UNAVAILABLE_CODE
  );
}

function normalizeSchemas(raw: unknown): FormSchema[] {
  if (!raw) return [];
  if (Array.isArray(raw)) return raw as FormSchema[];
  if (typeof raw === 'object' && raw !== null && Array.isArray((raw as { data?: unknown }).data)) {
    return (raw as { data: FormSchema[] }).data;
  }
  if (typeof raw === 'object' && raw !== null) {
    return Object.values(raw) as FormSchema[];
  }
  return [];
}

type CatalogAclMeta = {
  aclReady?: boolean;
  aclCatchAllCount?: number;
  aclDegraded?: boolean;
};

function readCatalogAclMeta(response: {
  meta?: unknown;
  data?: unknown;
}): CatalogAclMeta | null {
  const meta = response.meta;
  if (meta && typeof meta === 'object') {
    return meta as CatalogAclMeta;
  }
  // Older envelopes nested meta under data — uncommon but defensive.
  if (
    response.data &&
    typeof response.data === 'object' &&
    !Array.isArray(response.data) &&
    (response.data as { meta?: unknown }).meta &&
    typeof (response.data as { meta?: unknown }).meta === 'object'
  ) {
    return (response.data as { meta: CatalogAclMeta }).meta;
  }
  return null;
}

function schemaHasStampedAccessLevel(schema: FormSchema): boolean {
  const level = (schema as FormSchema & { accessLevel?: string }).accessLevel;
  return level === 'viewer' || level === 'contributor' || level === 'admin';
}

/**
 * Reject success payloads that would sticky-cache a false-empty / unready catalog.
 * Throws {@link AclCatchAllUnavailableError} so React Query retries and does not store [].
 */
export function assertSchemasCatalogAcceptable(
  schemas: FormSchema[],
  meta: CatalogAclMeta | null,
): void {
  if (meta?.aclReady === true) return;

  if (meta?.aclReady === false) {
    // BFF only returns success with aclReady=false for System Admin / DEMO bypass.
    // Non-admins get 503 instead — never a false-empty success.
    return;
  }

  // Legacy servers without meta: empty lists are revalidated via short staleTime.
  // Non-empty rows without any accessLevel look like a redacted/deny-shaped poison.
  if (schemas.length > 0 && !schemas.some(schemaHasStampedAccessLevel)) {
    throw new AclCatchAllUnavailableError(
      'Schema catalog missing aclReady meta and accessLevel stamps',
    );
  }
}

async function resolveCatalogCacheScope(): Promise<{ userId: string; tenantId: string }> {
  let userId = 'anonymous';
  let tenantId = 'all-tenants';
  try {
    const { useUserStore } = await import('@/stores/user.store');
    const user = useUserStore.getState().user;
    if (user?.id) userId = String(user.id);
  } catch {
    // non-fatal
  }
  try {
    const { useTenantStore } = await import('@/stores/tenant.store');
    const tid = useTenantStore.getState().getTenantId();
    if (tid != null && String(tid).trim()) tenantId = String(tid);
  } catch {
    // non-fatal
  }
  return { userId, tenantId };
}

async function fetchSchemasFromNetwork(
  apiPath: string,
  queryParams: Record<string, string>,
  callerName?: string,
): Promise<FormSchema[]> {
  const response = await apiRequest<FormSchema[]>(apiPath, {
    params: Object.keys(queryParams).length > 0 ? queryParams : undefined,
    callerName,
  });

  const statusCode = (response as { statusCode?: number }).statusCode;
  const code = (response as { code?: string }).code;
  if (
    !response.success &&
    (code === ACL_CATCH_ALL_UNAVAILABLE_CODE ||
      code === ACL_MEMBERSHIP_UNAVAILABLE_CODE ||
      statusCode === 503)
  ) {
    throw new AclCatchAllUnavailableError(
      response.error || 'Schema catalog ACL is temporarily unavailable',
    );
  }

  if (!response.success || !response.data) {
    throw new Error(response.error || 'Failed to fetch schemas');
  }

  const schemas = normalizeSchemas(response.data);
  const meta = readCatalogAclMeta(response as { meta?: unknown; data?: unknown });
  assertSchemasCatalogAcceptable(schemas, meta);
  return schemas;
}

async function readSummaryFailoverIfNeeded(viewAsActive: boolean): Promise<FormSchema[] | null> {
  if (viewAsActive) return null;
  try {
    const { userId, tenantId } = await resolveCatalogCacheScope();
    const { readSchemasSummaryFromFailoverCache } = await import(
      '@/gradian-ui/indexdb-manager/schemas-summary-cache'
    );
    const failover = await readSchemasSummaryFromFailoverCache(userId, tenantId);
    if (failover.hit && failover.schemas.length > 0) {
      return failover.schemas;
    }
  } catch {
    // non-fatal
  }
  return null;
}

async function persistSummaryFailoverIfNeeded(
  viewAsActive: boolean,
  schemas: FormSchema[],
): Promise<void> {
  if (viewAsActive || schemas.length === 0) return;
  try {
    const { userId, tenantId } = await resolveCatalogCacheScope();
    const { persistSchemasSummaryToFailoverCache } = await import(
      '@/gradian-ui/indexdb-manager/schemas-summary-cache'
    );
    await persistSchemasSummaryToFailoverCache(schemas, userId, tenantId);
  } catch {
    // non-fatal
  }
}

/**
 * Hook to fetch schemas with client-side caching using React Query
 * This deduplicates requests and shares cache across all components
 * Uses the QueryClient from QueryClientProvider context automatically
 */
/**
 * Prefer `summary: true` for catalog lists (Redis + IndexedDB).
 * Use `summary: false` only when every schema's fields/sections are required.
 */
interface UseSchemasOptions {
  enabled?: boolean;
  summary?: boolean;
  includeStatistics?: boolean;
  tenantIds?: string[] | string;
  callerName?: string;
}

function hasExplicitTenantIds(tenantIds: string[] | string | undefined): boolean {
  if (tenantIds == null) return false;
  const ids = Array.isArray(tenantIds) ? tenantIds : [tenantIds];
  return ids.some((id) => String(id).trim().length > 0);
}

export function useSchemas(options?: UseSchemasOptions) {
  const { enabled, summary, includeStatistics, callerName } = options || {};
  const tenantIdsOptionProvided = options != null && Object.prototype.hasOwnProperty.call(options, 'tenantIds');
  const selectedTenant = useTenantStore((s) => s.selectedTenant);
  const tenantStoreHydrated = useZustandPersistHydrated(useTenantStore.persist);
  const storeTenantIds = useMemo(() => {
    if (!selectedTenant || selectedTenant.id === -1 || selectedTenant.id == null) return undefined;
    if (String(selectedTenant.name ?? '').toLowerCase() === 'local') return undefined;
    const id = String(selectedTenant.id).trim();
    return id.length > 0 ? id : undefined;
  }, [selectedTenant]);
  // Callers that omit tenantIds still need the selected tenant on non-localhost hosts.
  // Explicit `tenantIds` (including undefined for the "local" tenant) wins.
  const tenantIds = tenantIdsOptionProvided ? options?.tenantIds : storeTenantIds;
  const queryClient = useQueryClient();
  const isSummary = summary === true;
  const includeStats = includeStatistics === true;
  const viewAsActive = useViewAsStore((s) => s.active);
  const viewAsSubjectId = useViewAsStore((s) => s.subject?.id) ?? null;
  const viewAsReady = useViewAsStore((s) => s.hydrated);
  const aclIdentityKey =
    viewAsActive && viewAsSubjectId ? `view-as:${viewAsSubjectId}` : 'self';
  // Tenant persist uses skipHydration. Firing /api/schemas before it restores
  // selectedTenant omits tenantIds and crashes on non-localhost hosts.
  const tenantScopeReady = tenantStoreHydrated || hasExplicitTenantIds(tenantIds);

  let normalizedTenantIds: string[] | undefined;
  let tenantIdsKey: string = 'all-tenants';
  if (tenantIds) {
    const idsArray = Array.isArray(tenantIds) ? tenantIds : [tenantIds];
    const cleaned = idsArray.map((id) => String(id).trim()).filter((id) => id.length > 0);
    if (cleaned.length > 0) {
      normalizedTenantIds = cleaned.sort();
      tenantIdsKey = normalizedTenantIds.join(',');
    }
  }

  const queryParams = useMemo(() => {
    const params: Record<string, string> = {};
    if (isSummary) {
      params.summary = 'true';
    }
    if (includeStats) {
      params.includeStatistics = 'true';
    }
    if (normalizedTenantIds && normalizedTenantIds.length > 0) {
      params.tenantIds = tenantIdsKey;
    }
    return params;
  }, [isSummary, includeStats, normalizedTenantIds, tenantIdsKey]);
  const apiPath = '/api/schemas';
  const cachePath = isSummary ? `${apiPath}?summary=true` : apiPath;
  const cacheConfig = getCacheConfigByPath(cachePath);
  const defaultStaleTime = cacheConfig.staleTime ?? THIRTY_MINUTES_MS;

  const queryKey = isSummary
    ? includeStats
      ? [...SCHEMAS_SUMMARY_QUERY_KEY, 'with-statistics', tenantIdsKey, aclIdentityKey]
      : [...SCHEMAS_SUMMARY_QUERY_KEY, tenantIdsKey, aclIdentityKey]
    : [...SCHEMAS_QUERY_KEY, tenantIdsKey, aclIdentityKey];

  const queryFn = useCallback(async (): Promise<FormSchema[]> => {
    try {
      const schemas = await fetchSchemasFromNetwork(apiPath, queryParams, callerName);
      if (isSummary) {
        void persistSummaryFailoverIfNeeded(viewAsActive, schemas);
      }
      return schemas;
    } catch (error) {
      // Never treat ACL-unavailable as a network miss — do not serve IDB failover.
      if (isAclCatchAllUnavailableError(error)) {
        throw error;
      }
      if (isSummary) {
        const failover = await readSummaryFailoverIfNeeded(viewAsActive);
        if (failover) {
          return failover;
        }
      }
      throw error;
    }
  }, [apiPath, callerName, isSummary, queryParams, viewAsActive]);

  const queryEnabled = enabled !== false && viewAsReady && tenantScopeReady;

  // New tab: React Query is empty. Paint IndexedDB failover under the same key
  // while Redis/API loads so Applications nav is not a blank hole.
  useEffect(() => {
    if (!isSummary || viewAsActive || includeStats || !tenantScopeReady) return;
    let cancelled = false;
    void readSummaryFailoverIfNeeded(false).then((rows) => {
      if (cancelled || !rows?.length) return;
      queryClient.setQueryData<FormSchema[]>(queryKey, (existing) => {
        if (Array.isArray(existing) && existing.length > 0) return existing;
        return rows;
      });
    });
    return () => {
      cancelled = true;
    };
  }, [isSummary, viewAsActive, includeStats, tenantScopeReady, queryClient, queryKey]);

  const { data, isLoading, isFetching, error, refetch, isError, failureCount, status } = useQuery({
    queryKey,
    queryFn,
    enabled: queryEnabled,
    staleTime: (query) => {
      if (viewAsActive) return 0;
      const rows = query.state.data;
      if (Array.isArray(rows) && rows.length === 0) {
        return READY_EMPTY_STALE_TIME_MS;
      }
      return defaultStaleTime;
    },
    gcTime: cacheConfig.gcTime ?? 30 * 60 * 1000,
    refetchOnMount: (query) => {
      if (viewAsActive) return 'always';
      const rows = query.state.data;
      if (Array.isArray(rows) && rows.length === 0) return 'always';
      return false;
    },
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
    retry: (failureCount, err) => {
      if (isAclCatchAllUnavailableError(err)) {
        return failureCount < 3;
      }
      return failureCount < 1;
    },
    retryDelay: (attempt, err) => {
      if (isAclCatchAllUnavailableError(err)) {
        return Math.min(1000 * 2 ** attempt, 5000);
      }
      return 1000;
    },
    placeholderData: viewAsActive || includeStats
      ? undefined
      : (previousData) => {
          if (Array.isArray(previousData) && previousData.length > 0) {
            return previousData;
          }
          return undefined;
        },
  });

  const refetchFresh = useCallback(async () => {
    await queryClient.invalidateQueries({ queryKey });
    return queryClient.fetchQuery({
      queryKey,
      queryFn,
      staleTime: 0,
    });
  }, [queryClient, queryFn, queryKey]);

  const aclUnavailable = isAclCatchAllUnavailableError(error);

  return {
    schemas: data ?? EMPTY_SCHEMAS,
    isLoading: enabled === false ? isLoading : isLoading || !viewAsReady || !tenantScopeReady,
    isFetching,
    error,
    isError,
    /** True when BFF refused the catalog because catch-all ACL was cold. */
    aclUnavailable,
    failureCount,
    status,
    refetch,
    refetchFresh,
  };
}
