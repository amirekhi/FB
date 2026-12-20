'use client';

import { useQuery } from '@tanstack/react-query';
import { apiRequest } from '@/gradian-ui/shared/utils/api';
import { useTenantStore } from '@/stores/tenant.store';
import { useUserStore } from '@/stores/user.store';
import { useViewAsStore } from '@/stores/view-as.store';

export type UsageStatisticsSchemaCount = {
  schemaId: string;
  count: number;
};

export type UseUsageStatisticsOptions = {
  /** Inclusive ISO date/datetime lower bound on createdAt. */
  from?: string;
  /** Inclusive ISO date/datetime upper bound on createdAt. */
  to?: string;
  enabled?: boolean;
  /** Cap returned rows after server sort (count DESC). */
  limit?: number;
  callerName?: string;
};

export const USAGE_STATISTICS_QUERY_KEY = 'usage-statistics' as const;

/**
 * Non-blocking fetch of per-schema create counts for the authenticated user.
 * Failures resolve to an empty list so chrome search never blocks on this call.
 */
export function useUsageStatistics(options?: UseUsageStatisticsOptions) {
  const { from, to, enabled = true, limit = 6, callerName } = options ?? {};
  const userId = useUserStore((s) => s.user?.id);
  const tenantId = useTenantStore((s) => s.getTenantId());
  const viewAsActive = useViewAsStore((s) => s.active);
  const viewAsSubjectId = useViewAsStore((s) => s.subject?.id?.trim() || '');
  const aclIdentityKey =
    viewAsActive && viewAsSubjectId ? `view-as:${viewAsSubjectId}` : 'self';

  return useQuery({
    queryKey: [
      USAGE_STATISTICS_QUERY_KEY,
      userId ?? 'anon',
      tenantId ?? 'no-tenant',
      aclIdentityKey,
      from ?? '',
      to ?? '',
      limit,
    ],
    enabled: Boolean(enabled && userId),
    staleTime: 5 * 60 * 1000,
    gcTime: 30 * 60 * 1000,
    refetchOnWindowFocus: false,
    retry: 1,
    queryFn: async (): Promise<UsageStatisticsSchemaCount[]> => {
      try {
        const body: { from?: string; to?: string } = {};
        if (from?.trim()) body.from = from.trim();
        if (to?.trim()) body.to = to.trim();

        const response = await apiRequest<UsageStatisticsSchemaCount[]>(
          '/api/statistics/usage',
          {
            method: 'POST',
            body,
            callerName: callerName ?? 'useUsageStatistics',
            disableCache: true,
            suppressConnectionToast: true,
          },
        );

        if (!response.success || !Array.isArray(response.data)) {
          return [];
        }

        return response.data
          .filter(
            (row): row is UsageStatisticsSchemaCount =>
              Boolean(row?.schemaId) && Number(row?.count) > 0,
          )
          .slice(0, Math.max(0, limit));
      } catch {
        return [];
      }
    },
  });
}
