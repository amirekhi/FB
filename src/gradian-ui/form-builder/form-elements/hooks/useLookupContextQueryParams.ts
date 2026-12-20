'use client';

import { useEffect, useMemo, useState } from 'react';
import { apiRequest } from '@/gradian-ui/shared/utils/api';
import { useCompanyStore } from '@/stores/company.store';
import { useUserStore } from '@/stores/user.store';
import {
  buildDefaultLookupContextQueryParams,
  LOOKUP_COMPANY_QUERY_PARAM_KEYS,
  type LookupContextQueryParams,
  type LookupParameterItem,
} from '../../utils/lookup-context-query-params.util';

export type UseLookupContextQueryParamsOptions = {
  lookupId?: string | null;
  baseQueryParams?: LookupContextQueryParams;
  enabled?: boolean;
};

export type UseLookupContextQueryParamsResult = {
  queryParams: LookupContextQueryParams | undefined;
  isLoading: boolean;
};

const lookupParametersCache = new Map<string, LookupParameterItem[]>();
const lookupParametersInflight = new Map<string, Promise<LookupParameterItem[] | null>>();

function pickEntityRecord(
  value: unknown,
  recordId?: string,
): Record<string, unknown> | null {
  if (!value || typeof value !== 'object') return null;
  if (Array.isArray(value)) {
    const objects = value.filter(
      (row): row is Record<string, unknown> =>
        row != null && typeof row === 'object' && !Array.isArray(row),
    );
    if (recordId) {
      const match = objects.find((row) => String(row.id ?? '') === recordId);
      if (match) return match;
    }
    return objects.length === 1 ? objects[0] : null;
  }
  return value as Record<string, unknown>;
}

/** Genora by-id shapes: `{ data: row }`, `{ data: [row] }`, or the row itself. */
function extractLookupParameters(
  payload: unknown,
  lookupId?: string,
): LookupParameterItem[] | null {
  if (!payload || typeof payload !== 'object') return null;

  const root = payload as Record<string, unknown>;
  const data = root.data;
  const record =
    pickEntityRecord(data, lookupId) ||
    (data && typeof data === 'object' && !Array.isArray(data)
      ? pickEntityRecord((data as Record<string, unknown>).data, lookupId) ||
        pickEntityRecord((data as Record<string, unknown>).record, lookupId) ||
        pickEntityRecord((data as Record<string, unknown>).item, lookupId) ||
        pickEntityRecord((data as Record<string, unknown>).result, lookupId) ||
        pickEntityRecord((data as Record<string, unknown>).entity, lookupId)
      : null) ||
    (!('success' in root) ? pickEntityRecord(root, lookupId) : null);

  if (!record) return null;
  const params = record.lookupParameters;
  return Array.isArray(params) ? (params as LookupParameterItem[]) : null;
}

function hasCompanyQueryParam(params: LookupContextQueryParams | undefined): boolean {
  if (!params) return false;
  for (const key of LOOKUP_COMPANY_QUERY_PARAM_KEYS) {
    const value = params[key];
    if (value !== undefined && value !== null && String(value).trim() !== '') {
      return true;
    }
  }
  return false;
}

/** Cached lookupParameters for PopupPicker PASS_SEARCH_KEYWORD injection. */
export function getCachedLookupParameters(
  lookupId: string | null | undefined,
): LookupParameterItem[] | undefined {
  const id = lookupId?.trim();
  if (!id) return undefined;
  return lookupParametersCache.get(id);
}

export async function ensureLookupParametersLoaded(
  lookupId: string | null | undefined,
): Promise<LookupParameterItem[] | undefined> {
  const id = lookupId?.trim();
  if (!id) return undefined;
  const loaded = await loadLookupParameters(id);
  return loaded ?? undefined;
}

async function loadLookupParameters(
  lookupId: string,
): Promise<LookupParameterItem[] | null> {
  if (lookupParametersCache.has(lookupId)) {
    return lookupParametersCache.get(lookupId) ?? null;
  }

  const inflight = lookupParametersInflight.get(lookupId);
  if (inflight) return inflight;

  const request = (async () => {
    try {
      const response = await apiRequest<unknown>(
        `/api/lookups/${encodeURIComponent(lookupId)}`,
        { disableCache: true },
      );
      // Some proxies return 200 + data without a boolean `success` field.
      const hasData = response.data !== undefined || (response as { id?: unknown }).id != null;
      if (response.success === false && !hasData) {
        return null;
      }
      const params = extractLookupParameters(response, lookupId);
      if (params) {
        lookupParametersCache.set(lookupId, params);
      }
      return params;
    } catch {
      // Do not cache failures — next open can retry.
      return null;
    } finally {
      lookupParametersInflight.delete(lookupId);
    }
  })();

  lookupParametersInflight.set(lookupId, request);
  return request;
}

/**
 * Merges PASS_COMPANY_ID / PASS_USERNAME defaults into picker queryParams (URS-SCH-009).
 *
 * Server routes re-apply identity from the JWT and reject conflicting PASS_USERNAME
 * values. Client injection is convenience only — never authoritative for Username.
 */
export function useLookupContextQueryParams({
  lookupId,
  baseQueryParams,
  enabled = true,
}: UseLookupContextQueryParamsOptions): UseLookupContextQueryParamsResult {
  const normalizedLookupId = lookupId?.trim() || null;

  const selectedCompanyId = useCompanyStore((state) => {
    const id = state.selectedCompany?.id;
    if (id === null || id === undefined || id === -1) return null;
    return String(id);
  });
  const username = useUserStore((state) => {
    const value = state.user?.username;
    return typeof value === 'string' && value.trim() ? value.trim() : undefined;
  });

  const [lookupParameters, setLookupParameters] = useState<
    LookupParameterItem[] | null | undefined
  >(() =>
    normalizedLookupId && lookupParametersCache.has(normalizedLookupId)
      ? lookupParametersCache.get(normalizedLookupId)
      : undefined,
  );

  useEffect(() => {
    if (!enabled || !normalizedLookupId) {
      setLookupParameters(undefined);
      return;
    }

    let cancelled = false;
    if (lookupParametersCache.has(normalizedLookupId)) {
      setLookupParameters(lookupParametersCache.get(normalizedLookupId));
      return;
    }

    setLookupParameters(undefined);
    void loadLookupParameters(normalizedLookupId).then((params) => {
      if (!cancelled) {
        setLookupParameters(params);
      }
    });

    return () => {
      cancelled = true;
    };
  }, [enabled, normalizedLookupId]);

  const isLoading = Boolean(
    enabled && normalizedLookupId && lookupParameters === undefined,
  );

  const queryParams = useMemo(() => {
    if (!enabled || !normalizedLookupId) {
      return baseQueryParams;
    }

    // While loading, keep base params; callers wait on isLoading before fetching options.
    if (lookupParameters === undefined) {
      return baseQueryParams;
    }

    const merged = buildDefaultLookupContextQueryParams(
      lookupParameters ?? undefined,
      baseQueryParams,
      {
        companyId: selectedCompanyId ?? undefined,
        username,
      },
    );

    // If lookup definition could not be loaded (or PASS_COMPANY_ID was missing client-side),
    // still forward selected company as CompanyID so options/fetch do not 400 on required CompanyID.
    // Server stripUndeclaredCompanyLookupParams removes it when the lookup does not declare it.
    if (selectedCompanyId && !hasCompanyQueryParam(merged)) {
      merged.CompanyID = selectedCompanyId;
    }

    return merged;
  }, [
    enabled,
    normalizedLookupId,
    lookupParameters,
    baseQueryParams,
    selectedCompanyId,
    username,
  ]);

  return {
    queryParams,
    isLoading,
  };
}
