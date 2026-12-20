import {
  SCM_INQUIRY_DETAIL_LOOKUP_ID,
  SCM_PART_PROFILE_LOOKUP_ID,
} from '@/domains/scm/constants';
import type { PurchaseInquiryRow } from '@/domains/scm/types';
import {
  SCM_SCATTER_CHART_KEY,
  toInquiryChartRows,
  toInquirySupplierScatterRows,
} from '@/domains/scm/utils/inquiry-chart-mapping.util';
import { getScmInquiryDetailRows } from '@/domains/scm/utils/scm-inquiry-detail-cache.util';
import {
  enrichPartProfileLookupPayload,
  partProfileUnifiedToChartDataset,
} from '@/domains/scm/utils/part-profile.util';
import { getScmPartProfileUnified } from '@/domains/scm/utils/scm-part-profile-cache.util';
import { buildLookupQueryParamsBody, extractLookupRows } from '@/domains/scm/utils/lookup-payload.util';
import { getAppContext } from '@/gradian-ui/shared/utils/app-context.util';

const LOOKUP_FETCH_PATH = /^\/api\/lookups\/fetch\/([^/?#]+)/i;

const SKIP_QUERY_KEYS = new Set([
  'chartKey',
  'refreshSeed',
  'skipCache',
  'nocache',
  'tileFilter',
  'categoryDrillDepthIndex',
  'categoryAxisColumnIndex',
  'format',
  'lang',
  // Dashboard locale/calendar are UI-only; Orchid lookups reject unknown params (e.g. Part/CompanyID only).
  'calendar',
]);

export type LookupFetchDataSource = {
  lookupId: string;
  path: string;
  queryParams: Record<string, string>;
};

/** True when a query value is still an unresolved `{{...}}` template (must not POST to SQL). */
export function isUnresolvedLookupParamValue(value: string | null | undefined): boolean {
  const trimmed = value?.trim() ?? '';
  return !trimmed || /\{\{[^}]+\}\}/.test(trimmed);
}

function usableLookupParamValue(value: string | null | undefined): string {
  const trimmed = value?.trim() ?? '';
  if (!trimmed || /\{\{[^}]+\}\}/.test(trimmed)) return '';
  return trimmed;
}

function pathnameAndSearch(url: string): { pathname: string; search: string } | null {
  const trimmed = url.trim();
  if (!trimmed) return null;
  try {
    const parsed =
      trimmed.startsWith('http://') || trimmed.startsWith('https://')
        ? new URL(trimmed)
        : new URL(trimmed, 'http://local.invalid');
    return { pathname: parsed.pathname, search: parsed.search };
  } catch {
    const [path, search = ''] = trimmed.split('?');
    return { pathname: path, search: search ? `?${search}` : '' };
  }
}

/** Detect `/api/lookups/fetch/:id` dashboard data sources and lift query string into POST queryParams. */
export function parseLookupFetchDataSource(url: string): LookupFetchDataSource | null {
  const parts = pathnameAndSearch(url);
  if (!parts) return null;
  const match = LOOKUP_FETCH_PATH.exec(parts.pathname);
  if (!match?.[1]) return null;
  const lookupId = decodeURIComponent(match[1]).trim();
  if (!lookupId) return null;
  const queryParams: Record<string, string> = {};
  const search = new URLSearchParams(parts.search);
  search.forEach((value, key) => {
    if (SKIP_QUERY_KEYS.has(key)) return;
    const usable = usableLookupParamValue(value);
    if (usable) queryParams[key] = usable;
  });
  return {
    lookupId,
    path: `/api/lookups/fetch/${encodeURIComponent(lookupId)}`,
    queryParams,
  };
}

/** POST body for `/api/lookups/fetch/:id` (nested `queryParams` plus top-level keys). */
export function buildLookupFetchPostBody(
  queryParams: Record<string, string>,
): ReturnType<typeof buildLookupQueryParamsBody> {
  return buildLookupQueryParamsBody(queryParams);
}

/**
 * Query keys declared on the lookup data URL (including empty / still-templated values).
 * UI-only keys in {@link SKIP_QUERY_KEYS} are ignored.
 */
export function listDeclaredLookupQueryKeys(sourceUrl: string): string[] {
  const parts = pathnameAndSearch(sourceUrl);
  if (!parts?.search) return [];
  const keys: string[] = [];
  const seen = new Set<string>();
  new URLSearchParams(parts.search).forEach((_value, key) => {
    if (SKIP_QUERY_KEYS.has(key) || seen.has(key)) return;
    seen.add(key);
    keys.push(key);
  });
  return keys;
}

/**
 * When the data URL declares `CompanyID` but resolution left it blank
 * (or still `{{appContext.selectedCompanyId}}`), fill from the live company store before POST.
 */
export function ensureLookupCompanyIdFromAppContext(
  lookup: LookupFetchDataSource,
  sourceUrl: string,
): LookupFetchDataSource {
  if (!isUnresolvedLookupParamValue(lookup.queryParams.CompanyID)) return lookup;
  if (!listDeclaredLookupQueryKeys(sourceUrl).includes('CompanyID')) return lookup;
  const companyId = getAppContext().selectedCompanyId?.trim() ?? '';
  if (!companyId || isUnresolvedLookupParamValue(companyId)) return lookup;
  return {
    ...lookup,
    queryParams: { ...lookup.queryParams, CompanyID: companyId },
  };
}

/**
 * Ready when every param declared on the lookup **data-source contract** URL has a
 * concrete value in `lookup.queryParams`.
 *
 * Pass the pre-filter resolved dataSourceUrl as `contractUrl` (not the filter-merged
 * URL): Clear removes managed filter keys from the request URL, but those keys are
 * still required by the template (e.g. `Part={{formData.Part}}`).
 *
 * Works for any lookup — no per-dashboard id hardcoding. Callers resolve
 * `{{formData.*}}` / `{{appContext.*}}` first; empty/template values ⇒ not ready.
 */
export function isLookupFetchReady(
  lookup: LookupFetchDataSource,
  contractUrl: string,
): boolean {
  for (const key of listDeclaredLookupQueryKeys(contractUrl)) {
    if (isUnresolvedLookupParamValue(lookup.queryParams[key])) return false;
  }
  return true;
}

/** Empty chart envelope used when a lookup is not ready to execute. */
export function emptyLookupChartDataset(): Record<string, unknown> {
  return { data: [] };
}

/** Prefer API `message`, then `error`, for dashboard tile fetch failures. */
export function chartDataFetchFailureMessage(
  res: { success?: boolean; message?: unknown; error?: unknown } | null | undefined,
  fallback = 'Dashboard data fetch failed',
): string {
  if (typeof res?.message === 'string' && res.message.trim()) return res.message.trim();
  if (typeof res?.error === 'string' && res.error.trim()) return res.error.trim();
  return fallback;
}

/** Stamp SCM inquiry rows for dashboard charts (line-level box plot + deduped supplier scatter slice). */
export function enrichScmInquiryLookupChartPayload(rows: PurchaseInquiryRow[]): Record<string, unknown> {
  const lineRows = toInquiryChartRows(rows);
  const scatterRows = toInquirySupplierScatterRows(rows);
  return {
    data: lineRows,
    [SCM_SCATTER_CHART_KEY]: { data: scatterRows },
  };
}

/** Multi-chartKey part-profile packages → unified keyed dataset + KPI indicators. */
export function enrichScmPartProfileLookupChartPayload(payload: unknown): Record<string, unknown> {
  const { unified, kpis } = enrichPartProfileLookupPayload(payload);
  return partProfileUnifiedToChartDataset(unified, { kpis });
}

/**
 * Reuse detail-page lookup rows for SCM inquiry charts (avoids a second
 * `/api/lookups/fetch/:detailId` with `lang` appended by the dashboard).
 */
export function chartDatasetFromLookupCache(
  lookup: LookupFetchDataSource,
): Record<string, unknown> | null {
  if (lookup.lookupId === SCM_INQUIRY_DETAIL_LOOKUP_ID) {
    const inquiryId = lookup.queryParams.InquiryID?.trim();
    if (!inquiryId) return null;
    const rows = getScmInquiryDetailRows(inquiryId);
    if (!rows) return null;
    return enrichScmInquiryLookupChartPayload(rows);
  }

  if (lookup.lookupId === SCM_PART_PROFILE_LOOKUP_ID) {
    const companyId = lookup.queryParams.CompanyID?.trim() ?? '';
    const partId = lookup.queryParams.Part?.trim() ?? '';
    if (!companyId || !partId) return null;
    const unified = getScmPartProfileUnified(companyId, partId);
    if (!unified) return null;
    return partProfileUnifiedToChartDataset(unified);
  }

  return null;
}

/** Chart tiles expect a series envelope; lookup fetch returns rows in various wrappers. */
export function lookupPayloadToChartDataset(
  payload: unknown,
  options?: { lookupId?: string },
): Record<string, unknown> {
  if (options?.lookupId === SCM_INQUIRY_DETAIL_LOOKUP_ID) {
    const rows = extractLookupRows(payload);
    return enrichScmInquiryLookupChartPayload(rows as PurchaseInquiryRow[]);
  }
  if (options?.lookupId === SCM_PART_PROFILE_LOOKUP_ID) {
    return enrichScmPartProfileLookupChartPayload(payload);
  }
  const rows = extractLookupRows(payload);
  return { data: rows };
}
