'use client';

import { useQuery } from '@tanstack/react-query';
import { apiRequest } from '@/gradian-ui/shared/utils/api';
import { getCacheConfigByPath } from '@/gradian-ui/shared/configs/cache-config';
import type { CompanyRecord } from '@/gradian-ui/indexdb-manager/types';
import { resolveLocalizedField } from '@/gradian-ui/shared/utils/localization';
import {
  buildCompaniesDataSchemaCacheId,
  readDataSchemaRowsFromCache,
  persistDataSchemaRowsToCache,
} from '@/gradian-ui/indexdb-manager/data-record-cache';
import { shouldCacheDataSchema } from '@/gradian-ui/shared/configs/app-cache-registry';
import { useTenantStore } from '@/stores/tenant.store';

interface Company {
  id: string | number;
  name: string;
  logo?: string;
  [key: string]: any;
}

/**
 * Hook to fetch companies with client-side caching using React Query
 * This deduplicates requests and shares cache across all components
 * Uses the QueryClient from QueryClientProvider context automatically
 *
 * Cache keys are tenant-scoped so Tenant A company rows cannot leak into
 * Tenant B list filters (which previously required "Clear cache all").
 */
export function useCompanies() {
  const cacheConfig = getCacheConfigByPath('/api/data/companies');
  const tenantId = useTenantStore((s) => s.selectedTenant?.id ?? null);
  const cacheSchemaId = buildCompaniesDataSchemaCacheId(tenantId);
  const tenantKey = tenantId != null && String(tenantId).trim() !== '' ? String(tenantId) : 'none';

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['companies', tenantKey],
    queryFn: async () => {
      if (shouldCacheDataSchema(cacheSchemaId) || shouldCacheDataSchema('companies')) {
        try {
          const rows = await readDataSchemaRowsFromCache<CompanyRecord>(cacheSchemaId);
          if (Array.isArray(rows) && rows.length > 0) {
            return buildCompaniesListFromRows(rows);
          }
        } catch (cacheReadError) {
          console.warn('[useCompanies] Failed to read companies cache', cacheReadError);
        }
      }

      const response = await apiRequest<CompanyRecord[]>('/api/data/companies', {
        // Always hit network for the active tenant scope; IndexedDB is only a warm start above.
        disableCache: true,
      });
      if (!response.success || !response.data) {
        throw new Error(response.error || 'Failed to fetch companies');
      }

      const normalized = response.data.map(normalizeCompanyRecord);

      try {
        if (shouldCacheDataSchema(cacheSchemaId) || shouldCacheDataSchema('companies')) {
          await persistDataSchemaRowsToCache(cacheSchemaId, normalized);
        }
      } catch (cacheError) {
        console.warn('[useCompanies] Failed to persist companies cache', cacheError);
      }

      return buildCompaniesListFromRows(normalized);
    },
    staleTime: cacheConfig.staleTime ?? 15 * 60 * 1000,
    gcTime: cacheConfig.gcTime ?? 30 * 60 * 1000,
    // Refetch when the hook remounts after a tenant switch (new queryKey also remounts the query).
    refetchOnMount: true,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });

  const companies = data ?? [];
  const isInitialLoading = isLoading && companies.length === 0;

  return {
    companies,
    isLoading: isInitialLoading,
    isHydratingFromCache: false,
    error,
    refetch,
  };
}

function buildCompaniesListFromRows(rows: CompanyRecord[]): Company[] {
  const allCompaniesOption: Company = { id: -1, name: 'All Companies' };
  return [allCompaniesOption, ...rows.map(normalizeCompanyRecord)];
}

function normalizeCompanyRecord(company: CompanyRecord): Company {
  if (!company) {
    return { id: 'unknown', name: 'Untitled company' };
  }

  const trimmedName = deriveCompanyName(company);
  return {
    ...company,
    name: trimmedName || 'Untitled company',
  };
}

function deriveCompanyName(company?: CompanyRecord | null): string {
  if (!company) {
    return 'Untitled company';
  }

  const candidateValues = [
    company.name,
    (company as any)?.companyTitle,
    (company as any)?.label,
    (company as any)?.title,
    (company as any)?.companyName,
    (company as any)?.company_name,
    (company as any)?.displayName,
    (company as any)?.metadata?.name,
    (company as any)?.profile?.name,
  ];

  for (const value of candidateValues) {
    if (value == null) continue;
    if (typeof value === 'string' && value.trim().length > 0) {
      return value.trim();
    }
    const resolved = resolveLocalizedField(value, 'en', 'en');
    if (resolved && resolved.trim().length > 0) {
      return resolved.trim();
    }
  }

  if (company.abbreviation && typeof company.abbreviation === 'string') {
    return company.abbreviation.trim();
  }

  if (company.id !== undefined && company.id !== null) {
    const idString = String(company.id);
    if (idString.trim()) {
      return `Company ${idString.slice(-4)}`;
    }
  }

  return 'Untitled company';
}
