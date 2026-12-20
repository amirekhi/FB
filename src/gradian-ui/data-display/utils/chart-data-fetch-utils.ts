// Chart data fetch utilities
'use client';

import { resolveDashboardEffectiveDataSourceUrl } from '@/gradian-ui/data-display/types/dashboard-schema';
import type { DashboardChartComponentType, DashboardSchema } from '@/gradian-ui/data-display/types/dashboard-schema';
import {
  appendChartKeyQueryParam,
  getDataSourcePathname,
} from '@/gradian-ui/analytics/semantic-model/utils/semantic-model-datasources';
import { apiRequest } from '@/gradian-ui/shared/utils/api';
import { resolveRealtimeDataSourceUrl } from '@/gradian-ui/data-display/utils/dashboard-realtime-config';
import { appendDashboardFilterQueryParams } from '@/gradian-ui/data-display/utils/dashboard-filter-query';
import { appendTileFilterQueryParam } from '@/gradian-ui/analytics/charts/shared/tile-filter/serialize-tile-filter-query';
import { appendSkipCacheQueryParam } from '@/gradian-ui/analytics/shared/utils/skip-cache-query.util';
import { applyTileFilterToDataset } from '@/gradian-ui/analytics/charts/shared/tile-filter/apply-tile-filter-to-rows';
import {
  isMeasureValueAnalyticsPath,
  resolveComponentChartDataRequirement,
  resolveKpiChartDataRequirement,
} from '@/gradian-ui/data-display/utils/resolve-dashboard-dynamic-data-source-url';
import { extractDatasetFromUnifiedPayload } from '@/gradian-ui/data-display/utils/extract-dataset-from-unified-payload';
import {
  buildLookupFetchPostBody,
  chartDataFetchFailureMessage,
  chartDatasetFromLookupCache,
  emptyLookupChartDataset,
  ensureLookupCompanyIdFromAppContext,
  isLookupFetchReady,
  lookupPayloadToChartDataset,
  parseLookupFetchDataSource,
} from '@/gradian-ui/data-display/utils/lookup-fetch-data-source.util';
import {
  DASHBOARD_TILE_FETCH_PAGE_QUERY_ALLOWLIST,
  isRelativeAppApiDataSourceUrl,
} from '@/gradian-ui/data-display/utils/validate-tile-data-source-url';

export { appendChartKeyQueryParam };
export {
  isMeasureValueAnalyticsPath,
  resolveComponentChartDataRequirement,
  resolveKpiChartDataRequirement,
  type ResolvedKpiDataSource,
} from '@/gradian-ui/data-display/utils/resolve-dashboard-dynamic-data-source-url';

function assertClientSafeChartFetchUrl(url: string): void {
  const trimmed = url.trim();
  if (!trimmed) {
    throw new Error('Missing chart data source URL');
  }
  // Browser chart traffic must stay on relative /api paths (credentials stay same-origin).
  if (typeof window !== 'undefined' && !isRelativeAppApiDataSourceUrl(trimmed)) {
    throw new Error('Off-origin or non-/api chart data source URL is not allowed');
  }
}

/** Multi‑MB SCM table packages — fetch keyed so default unified stays overview-sized. */
const SCM_HEAVY_RAW_CHART_KEYS = new Set(['scmSupplierSummary', 'scmOrderStatus']);

/** Heavy EQMS packages omitted from default unified payload. */
const EQMS_HEAVY_CHART_KEYS = new Set(['eqmsRecordsTable']);

function isSupplyChainAnalyticsBase(base: string): boolean {
  return /\/api\/analytics\/supply-chain-analytics(?:\?|$)/i.test(base.trim());
}

function isEqmsAnalyticsBase(base: string): boolean {
  return /\/api\/analytics\/eqms-analytics(?:\?|$)/i.test(base.trim()) &&
    !/\/api\/analytics\/eqms-analytics-1(?:\?|$)/i.test(base.trim());
}

function resolveChartFetchBaseUrl(base: string, chartKey?: string): string {
  const ck = chartKey?.trim();
  if (!ck) return base;
  if (isSupplyChainAnalyticsBase(base) && SCM_HEAVY_RAW_CHART_KEYS.has(ck)) {
    return appendChartKeyQueryParam(base, ck);
  }
  if (isEqmsAnalyticsBase(base) && EQMS_HEAVY_CHART_KEYS.has(ck)) {
    return appendChartKeyQueryParam(base, ck);
  }
  return base;
}

/**
 * Prefetch from `?includeData=1` is often keyed by bare pathname while the live
 * dashboard URL carries `?lang=` / `?calendar=`. Match exact key first, then pathname
 * (and prefer same chartKey query when both sides have one).
 */
export function lookupPrefetchedChartPayload(
  prefetchedByBaseUrl: Record<string, Record<string, unknown>> | undefined,
  base: string,
): Record<string, unknown> | undefined {
  if (!prefetchedByBaseUrl || !base.trim()) return undefined;
  const direct = prefetchedByBaseUrl[base];
  if (direct !== undefined) return direct;

  const path = getDataSourcePathname(base);
  if (!path) return undefined;

  let wantChartKey: string | undefined;
  try {
    wantChartKey =
      new URL(base, 'http://local.invalid').searchParams.get('chartKey')?.trim() || undefined;
  } catch {
    wantChartKey = undefined;
  }

  let pathOnlyMatch: Record<string, unknown> | undefined;
  for (const [key, value] of Object.entries(prefetchedByBaseUrl)) {
    if (getDataSourcePathname(key) !== path) continue;
    let keyChartKey: string | undefined;
    try {
      keyChartKey =
        new URL(key, 'http://local.invalid').searchParams.get('chartKey')?.trim() || undefined;
    } catch {
      keyChartKey = undefined;
    }
    if (wantChartKey) {
      if (keyChartKey === wantChartKey) return value;
      continue;
    }
    if (!keyChartKey) return value;
    pathOnlyMatch ??= value;
  }
  return pathOnlyMatch;
}

/**
 * One row per KPI or tab component. Resolved base URL:
 * - Non-empty `dataSourceUrl` on the row → use it.
 * - Else → dashboard `dataSourceUrl`.
 *
 * **Fetching:** each **distinct** base URL is requested **once** (no `chartKey` query),
 * except heavy SCM raw packages which use `?chartKey=` so overview stays slim.
 * Rows with a `chartKey` get `response.data[chartKey]` in memory; rows without use full `response.data`.
 * Parallel requests only run for **different** base URLs (e.g. dashboard default + a custom component URL).
 */
export type ChartDataRequirement = {
  requirementId: string;
  /** Optional tile id (KPI `id` or component `id`) for unambiguous refresh routing. */
  tileId?: string;
  dataSourceUrl?: string;
  /**
   * When set on the dashboard row (from `config.realtimeDataSourceUrl`), refresh uses this base URL
   * for keyed fetches instead of `dataSourceUrl` (e.g. `/api/analytics/hr-analytics/realtime`).
   */
  realtimeDataSourceUrl?: string;
  /** When set, dataset = unified payload[chartKey] (client-side). */
  chartKey?: string;
  /** Tile chart type (e.g. logger) for realtime merge semantics. */
  componentType?: DashboardChartComponentType;
  /** Optional per-tile filter (serialized as `tileFilter` on refresh URLs; also applied client-side). */
  filter?: import('@/gradian-ui/data-display/types/dashboard-schema').DashboardTileFilter;
};

/**
 * Optional URL with `?chartKey=` for one-off calls (e.g. legacy). Dashboard bulk fetch does not use this.
 */
export function buildDashboardDataFetchUrl(baseUrl: string, chartKey?: string): string {
  const base = baseUrl.trim();
  const ck = chartKey?.trim();
  if (!base || !ck) return base;

  try {
    const u = new URL(base, 'http://local.invalid');
    u.searchParams.set('chartKey', ck);
    return `${u.pathname}${u.search}`;
  } catch {
    const sep = base.includes('?') ? '&' : '?';
    return `${base}${sep}chartKey=${encodeURIComponent(ck)}`;
  }
}

/** Appends `refreshSeed` so demo / realtime tile refreshes can return varying slices (e.g. HR attendance). */
function appendRefreshSeedQueryParam(url: string, refreshSeed: string): string {
  const base = url.trim();
  if (!base) return base;
  try {
    const resolved =
      base.startsWith('http://') || base.startsWith('https://')
        ? new URL(base)
        : new URL(base, 'http://local.invalid');
    resolved.searchParams.set('refreshSeed', refreshSeed);
    if (base.startsWith('http://') || base.startsWith('https://')) {
      return resolved.toString();
    }
    return `${resolved.pathname}${resolved.search}${resolved.hash}`;
  } catch {
    const sep = base.includes('?') ? '&' : '?';
    return `${base}${sep}refreshSeed=${encodeURIComponent(refreshSeed)}`;
  }
}

/**
 * Refetches a single chart/KPI: **GET** the effective data source URL with `?chartKey=` when `chartKey` is set
 * (same contract as dashboard AI preload routes). Skips bulk unified fetch so refresh hits the keyed endpoint.
 *
 * Measure-value tiles (`config.measureTargetId` / `measureTargetIds` / `measureAlign`) call
 * `/api/analytics/measure-value?...` directly — they do not go through `/api/dashboards/.../fetch`.
 */
export async function fetchChartDatasetForRefresh<T = unknown>(params: {
  dashboardDataSourceUrl: string;
  requirement: ChartDataRequirement;
  /**
   * Optional: when provided, refresh uses the hidden tile layer API
   * (`GET /api/dashboards/:dashboardId/:tileId/fetch`) instead of calling
   * the upstream effective data URL directly — unless the requirement already
   * resolves to measure-value (parametric measure charts/KPIs).
   */
  dashboardId?: string;
  /** KPI id or tab component id. */
  tileId?: string;
  callerName?: string;
}): Promise<Record<string, T>> {
  const { dashboardDataSourceUrl, requirement, callerName, dashboardId, tileId } = params;
  const requirementId = requirement.requirementId?.trim();
  if (!requirementId) return {} as Record<string, T>;

  const preferred = requirement.realtimeDataSourceUrl?.trim()
    ? requirement.realtimeDataSourceUrl
    : requirement.dataSourceUrl;
  const base = resolveDashboardEffectiveDataSourceUrl(
    { dataSourceUrl: preferred },
    dashboardDataSourceUrl.trim()
  );
  const measureValue = isMeasureValueAnalyticsPath(base);

  const did = dashboardId?.trim();
  const tid = tileId?.trim();
  const refreshSeed = String(Date.now());

  // Parametric measure-value charts/KPIs must hit measure-value directly (not the CEO tile wrapper).
  if (did && tid && !measureValue) {
    let route = `/api/dashboards/${encodeURIComponent(did)}/${encodeURIComponent(tid)}/fetch`;
    // Forward instance/context query params from the resolved dashboard data URL
    // so server-side tile fetch can run {@link resolveDashboardDynamicDataSourceUrl}.
    try {
      const resolved =
        dashboardDataSourceUrl.trim().startsWith('http://') ||
        dashboardDataSourceUrl.trim().startsWith('https://')
          ? new URL(dashboardDataSourceUrl.trim())
          : new URL(dashboardDataSourceUrl.trim(), 'http://local.invalid');
      resolved.searchParams.forEach((value, key) => {
        if (key === 'chartKey' || key === 'refreshSeed') return;
        if (!value.trim()) return;
        const sep = route.includes('?') ? '&' : '?';
        route = `${route}${sep}${encodeURIComponent(key)}=${encodeURIComponent(value.trim())}`;
      });
    } catch {
      // ignore malformed dashboard URLs
    }
    // Forward only allowlisted page query params (plus module-level filters below).
    if (typeof window !== 'undefined') {
      try {
        const pageParams = new URLSearchParams(window.location.search);
        const allowKeys = new Set<string>(DASHBOARD_TILE_FETCH_PAGE_QUERY_ALLOWLIST);
        for (const key of allowKeys) {
          const parts = [
            ...new Set(
              pageParams
                .getAll(key)
                .flatMap((entry) => entry.split(','))
                .map((part) => part.trim())
                .filter(Boolean),
            ),
          ];
          if (parts.length === 0) continue;
          if (route.includes(`${encodeURIComponent(key)}=`)) continue;
          const sep = route.includes('?') ? '&' : '?';
          route = `${route}${sep}${encodeURIComponent(key)}=${encodeURIComponent(parts.join(','))}`;
        }
      } catch {
        // ignore
      }
    }
    // Module-level dashboard filters (pre-plan, AI platform, etc.) must reach `/api/dashboards/.../fetch`.
    const seeded = appendSkipCacheQueryParam(
      appendRefreshSeedQueryParam(appendDashboardFilterQueryParams(route), refreshSeed),
    );
    const withTileFilter = appendTileFilterQueryParam(seeded, requirement.filter);
    assertClientSafeChartFetchUrl(withTileFilter);
    const res = await apiRequest<T>(withTileFilter, {
      method: 'GET',
      callerName,
      disableCache: true,
    });
    if (!res?.success) {
      // Avoid leaking internal error details in UI, but provide something actionable to logs/console.
      const err = typeof (res as any)?.error === 'string' ? (res as any).error : 'Tile fetch failed';
      throw new Error(err);
    }
    return {
      [requirementId]: applyTileFilterToDataset(res.data as T, requirement.filter),
    } as Record<string, T>;
  }

  // Honor applied/cleared dashboard filters (e.g. Part) even when the page URL /
  // formData template still lags behind Apply/Clear.
  // `base` = resolved dataSourceUrl contract; `filtered*` may drop cleared filter keys.
  const filteredLookupBase = appendDashboardFilterQueryParams(base);
  const lookupRaw = parseLookupFetchDataSource(filteredLookupBase);
  if (lookupRaw) {
    const lookup = ensureLookupCompanyIdFromAppContext(lookupRaw, base);
    const cached = chartDatasetFromLookupCache(lookup);
    const payload =
      cached ??
      (!isLookupFetchReady(lookup, base)
        ? emptyLookupChartDataset()
        : await (async () => {
            assertClientSafeChartFetchUrl(lookup.path);
            const res = await apiRequest<unknown>(lookup.path, {
              method: 'POST',
              callerName,
              disableCache: true,
              body: buildLookupFetchPostBody(lookup.queryParams),
            });
            if (!res?.success) {
              throw new Error(chartDataFetchFailureMessage(res));
            }
            return lookupPayloadToChartDataset(res.data, { lookupId: lookup.lookupId });
          })());
    const dataset = applyTileFilterToDataset(
      extractDatasetFromUnifiedPayload<T>(payload, measureValue ? undefined : requirement.chartKey),
      requirement.filter,
    );
    return { [requirementId]: dataset } as Record<string, T>;
  }

  const ck = requirement.chartKey?.trim();
  const requestUrl = appendTileFilterQueryParam(
    appendSkipCacheQueryParam(
      appendRefreshSeedQueryParam(
        appendDashboardFilterQueryParams(measureValue || !ck ? base : appendChartKeyQueryParam(base, ck)),
        refreshSeed,
      ),
    ),
    requirement.filter,
  );

  assertClientSafeChartFetchUrl(requestUrl);
  const res = await apiRequest<Record<string, unknown>>(requestUrl, {
    method: 'GET',
    callerName,
    disableCache: true,
  });

  const payload = (res?.success ? (res.data ?? {}) : {}) as Record<string, unknown>;
  const dataset = applyTileFilterToDataset(
    extractDatasetFromUnifiedPayload<T>(payload, measureValue ? undefined : requirement.chartKey),
    requirement.filter
  );

  return { [requirementId]: dataset } as Record<string, T>;
}

/**
 * True when a chart/KPI payload is settled enough to paint (including intentionally empty).
 * Empty `{}` (from `success: true, data: null`) must not count as loaded — otherwise tiles
 * stay blank until a manual refresh bypasses the "already loaded" guard.
 *
 * Empty `{ data: [] }` / `{ rows: [] }` / `[]` **do** count as loaded so Overview/Auth/Postgres
 * tabs stop showing an infinite skeleton when a series has no points.
 *
 * @param options.expectRows - When true (tab charts), reject KPI-shaped `{ value }` payloads so a
 *   measure OVERVIEW response can never satisfy a DETAIL/trend chart requirement.
 */
export function isUsableDashboardChartDataset(
  data: unknown,
  options?: { expectRows?: boolean }
): boolean {
  if (data == null) return false;
  // Empty array = settled empty series (show empty chart, not skeleton).
  if (Array.isArray(data)) return true;
  if (typeof data !== 'object') return !options?.expectRows;

  const rec = data as Record<string, unknown>;
  // Explicit series/table containers — including empty — count as settled.
  if (Array.isArray(rec.rows)) return true;
  if (Array.isArray(rec.data)) return true;

  if (options?.expectRows) {
    // Line/bar/scatter charts need row series — not a flat KPI overview tile.
    return false;
  }

  if (typeof rec.value === 'number' && Number.isFinite(rec.value)) {
    return true;
  }
  return Object.keys(rec).length > 0;
}

/**
 * One GET per distinct base URL; slice by `chartKey` in memory for each requirement.
 * Concurrent callers that hit the same base URL share one in-flight request (dedupe).
 * Optional `onRequirementData` streams each base's tiles into the UI as soon as that GET finishes.
 */
const inflightChartBaseFetches = new Map<string, Promise<Record<string, unknown> | null>>();

function inflightChartBaseKey(base: string, disableCache?: boolean): string {
  // Lookup POSTs are expensive and identical for skipCache vs cache — share one in-flight
  // so schema load + forceNetwork / tab effects do not hit `/api/lookups/fetch/:id` twice.
  if (parseLookupFetchDataSource(base)) {
    return `lookup::${base}`;
  }
  return disableCache ? `${base}::skipCache` : base;
}

export async function fetchChartDatasets<T = unknown>(params: {
  dashboardDataSourceUrl: string;
  requirements: ChartDataRequirement[];
  callerName?: string;
  /** Unified payloads per base URL (e.g. from `GET /api/dashboards/:id?includeData=1`). Skips network for those bases. */
  prefetchedByBaseUrl?: Record<string, Record<string, unknown>>;
  /** Bypass IndexedDB and server analytics TTL caches (dashboard refresh). */
  disableCache?: boolean;
  /**
   * Called as soon as each distinct base URL resolves, with only the requirements for that base.
   * Use this to paint KPI/chart tiles progressively instead of waiting for Promise.all.
   */
  onRequirementData?: (partial: Record<string, T>) => void;
  /** Raw unified payload per base URL (e.g. for dashboard filter option pickers). */
  onBasePayloadResolved?: (base: string, payload: Record<string, unknown>) => void;
}): Promise<Record<string, T>> {
  const {
    dashboardDataSourceUrl,
    requirements,
    callerName,
    prefetchedByBaseUrl,
    disableCache,
    onRequirementData,
    onBasePayloadResolved,
  } = params;

  const dashboardUrl = dashboardDataSourceUrl.trim();
  const effectiveRequirements = requirements.filter((r) => r.requirementId);

  const requirementsByBase = new Map<string, ChartDataRequirement[]>();
  for (const req of effectiveRequirements) {
    const base = resolveDashboardEffectiveDataSourceUrl(
      { dataSourceUrl: req.dataSourceUrl },
      dashboardUrl
    );
    const fetchBase = resolveChartFetchBaseUrl(base, req.chartKey);
    const group = requirementsByBase.get(fetchBase);
    if (group) group.push(req);
    else requirementsByBase.set(fetchBase, [req]);
  }

  const uniqueBases = Array.from(requirementsByBase.keys());

  const fetchBasePayload = async (base: string): Promise<Record<string, unknown> | null> => {
    if (!disableCache) {
      const prefetched = lookupPrefetchedChartPayload(prefetchedByBaseUrl, base);
      if (prefetched) return prefetched;
    }

    const filteredBase = appendDashboardFilterQueryParams(base);
    const key = inflightChartBaseKey(filteredBase, disableCache);
    const existing = inflightChartBaseFetches.get(key);
    if (existing) return existing;

    const pending = (async () => {
      // Values from filteredBase (Apply/Clear); readiness from `base` contract keys.
      const lookupRaw = parseLookupFetchDataSource(filteredBase);
      if (lookupRaw) {
        const lookup = ensureLookupCompanyIdFromAppContext(lookupRaw, base);
        const cached = chartDatasetFromLookupCache(lookup);
        if (cached) return cached;
        if (!isLookupFetchReady(lookup, base)) return emptyLookupChartDataset();
        assertClientSafeChartFetchUrl(lookup.path);
        const res = await apiRequest<unknown>(lookup.path, {
          method: 'POST',
          callerName,
          disableCache: true,
          body: buildLookupFetchPostBody(lookup.queryParams),
        });
        if (!res?.success) {
          throw new Error(chartDataFetchFailureMessage(res));
        }
        if (res.data == null) {
          throw new Error(chartDataFetchFailureMessage(res, 'Dashboard lookup returned no data'));
        }
        return lookupPayloadToChartDataset(res.data, { lookupId: lookup.lookupId });
      }

      const requestUrl = disableCache ? appendSkipCacheQueryParam(filteredBase) : filteredBase;
      assertClientSafeChartFetchUrl(requestUrl);
      const res = await apiRequest<Record<string, unknown>>(requestUrl, {
        method: 'GET',
        callerName,
        disableCache,
      });
      if (!res?.success) {
        throw new Error(chartDataFetchFailureMessage(res));
      }
      if (res.data == null) {
        return null;
      }
      if (typeof res.data !== 'object') {
        return { value: res.data } as Record<string, unknown>;
      }
      return res.data as Record<string, unknown>;
    })();

    inflightChartBaseFetches.set(key, pending);
    try {
      return await pending;
    } finally {
      if (inflightChartBaseFetches.get(key) === pending) {
        inflightChartBaseFetches.delete(key);
      }
    }
  };

  const out: Record<string, T> = {};

  await Promise.all(
    uniqueBases.map(async (base) => {
      const payload = await fetchBasePayload(base);
      const group = requirementsByBase.get(base) ?? [];
      const partial: Record<string, T> = {};

      if (payload == null) {
        // Only settle empty on a skip-cache / force-network pass. Settling `{ data: [] }` on the
        // first cache/prefetch attempt marks tiles "loaded" and blocks the force-network retry —
        // trend cards then paint header chrome with a blank body forever.
        if (!disableCache) return;
        for (const req of group) {
          const empty = { data: [] } as T;
          partial[req.requirementId] = empty;
          out[req.requirementId] = empty;
        }
        if (Object.keys(partial).length > 0) {
          onRequirementData?.(partial);
        }
        return;
      }

      // Keyed table slices are not unified payloads — don't overwrite filterOptions.
      if (!/[?&]chartKey=/i.test(base)) {
        onBasePayloadResolved?.(base, payload);
      }

      for (const req of group) {
        const measureBase = resolveDashboardEffectiveDataSourceUrl(
          { dataSourceUrl: req.dataSourceUrl },
          dashboardUrl,
        );
        const dataset = applyTileFilterToDataset(
          extractDatasetFromUnifiedPayload<T>(payload, isMeasureValueAnalyticsPath(measureBase) ? undefined : req.chartKey),
          req.filter
        );
        const expectRows =
          isMeasureValueAnalyticsPath(measureBase) &&
          !/[?&]mode=OVERVIEW\b/i.test(measureBase) &&
          !/[?&]align-x-measure-target-id=/i.test(measureBase);
        if (!isUsableDashboardChartDataset(dataset, { expectRows })) continue;
        partial[req.requirementId] = dataset;
        out[req.requirementId] = dataset;
      }

      if (Object.keys(partial).length > 0) {
        onRequirementData?.(partial);
      }
    })
  );

  return out;
}

export function buildChartRequirementIndexFromSchema(
  schema: Pick<DashboardSchema, 'kpis' | 'tabs' | 'dataSourceUrl'>
): Map<string, ChartDataRequirement> {
  const dashboardDataSourceUrl = schema.dataSourceUrl?.trim() ?? '';
  const requirementByChartKey = new Map<string, ChartDataRequirement>();
  for (const kpi of schema.kpis ?? []) {
    const resolved = resolveKpiChartDataRequirement(kpi, { dashboardDataSourceUrl });
    if (!resolved) continue;
    const kpiCfg = kpi.config as Record<string, unknown> | undefined;
    requirementByChartKey.set(resolved.requirementId, {
      requirementId: resolved.requirementId,
      tileId: resolved.tileId,
      chartKey: resolved.chartKey,
      dataSourceUrl: resolved.dataSourceUrl,
      realtimeDataSourceUrl: resolveRealtimeDataSourceUrl(kpiCfg),
      filter: kpi.filter,
    });
  }
  for (const tab of schema.tabs ?? []) {
    for (const component of tab.components ?? []) {
      const resolved = resolveComponentChartDataRequirement(component);
      if (!resolved) continue;
      const compCfg = component.config as Record<string, unknown> | undefined;
      requirementByChartKey.set(resolved.requirementId, {
        requirementId: resolved.requirementId,
        tileId: resolved.tileId,
        chartKey: resolved.chartKey,
        dataSourceUrl: resolved.dataSourceUrl,
        realtimeDataSourceUrl: resolveRealtimeDataSourceUrl(compCfg),
        componentType: component.componentType,
        filter: component.filter,
      });
    }
  }
  return requirementByChartKey;
}

/**
 * Prefer resolved measure-value (or explicit tile) URLs over a bare chartKey + dashboard URL.
 * Used on refresh so parametric measure charts hit `/api/analytics/measure-value?...` directly.
 */
export function enrichChartRequirementFromTile(
  req: ChartDataRequirement,
  tile:
    | { kind: 'kpi'; kpi: import('@/gradian-ui/data-display/types/dashboard-schema').DashboardKpiConfig }
    | { kind: 'component'; component: import('@/gradian-ui/data-display/types/dashboard-schema').DashboardComponentConfig }
    | null
    | undefined,
  options?: { dashboardDataSourceUrl?: string }
): ChartDataRequirement {
  if (!tile) return req;
  const resolved =
    tile.kind === 'kpi'
      ? resolveKpiChartDataRequirement(tile.kpi, {
          dashboardDataSourceUrl: options?.dashboardDataSourceUrl,
        })
      : resolveComponentChartDataRequirement(tile.component);
  if (!resolved?.dataSourceUrl?.trim()) return req;
  return {
    ...req,
    requirementId: req.requirementId || resolved.requirementId,
    tileId: req.tileId || resolved.tileId,
    dataSourceUrl: resolved.dataSourceUrl,
    chartKey: resolved.chartKey,
    filter: tile.kind === 'kpi' ? tile.kpi.filter : tile.component.filter,
  };
}
