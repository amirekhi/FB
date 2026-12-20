import {
  replaceDynamicContext,
  type DynamicContextData,
} from '@/gradian-ui/form-builder/utils/dynamic-context-replacer';
import type {
  DashboardColumnMappingEntry,
  DashboardComponentConfig,
  DashboardKpiConfig,
} from '@/gradian-ui/data-display/types/dashboard-schema';
import { getDataSourcePathname } from '@/gradian-ui/analytics/semantic-model/utils/semantic-model-datasources';
import { resolveMeasureKpiAggregation } from '@/gradian-ui/analytics/measure-value/measure-kpi-aggregation';

/** True when a dashboard data URL still contains unresolved `{{...}}` placeholders. */
export function dashboardDataSourceHasUnresolvedPlaceholders(url: string): boolean {
  return /\{\{[^}]+\}\}/.test(url);
}

/**
 * Resolves dashboard / tile `dataSourceUrl` templates such as
 * `/api/analytics/...?schemaId={{formData.schemaId}}&instanceId={{formData.instanceId}}`.
 */
export function resolveDashboardDynamicDataSourceUrl(
  template: string | undefined | null,
  dynamicContext?: DynamicContextData | null,
): string {
  const raw = typeof template === 'string' ? template.trim() : '';
  if (!raw) return '';
  if (!raw.includes('{{')) return raw;
  // Always run replacement so `{{appContext.*}}` / `{{pageData.*}}` resolve even when
  // the caller did not pass an explicit dynamicContext (e.g. bare /dashboards/:id).
  return replaceDynamicContext(raw, dynamicContext ?? undefined).trim();
}

// --- Measure-value KPI / chart data sources ---

export const MEASURE_VALUE_ANALYTICS_PATH = '/api/analytics/measure-value';
export const CEO_ANALYTICS_PATH = '/api/analytics/ceo-analytics';

export function isMeasureValueAnalyticsPath(pathOrUrl: string): boolean {
  const path = getDataSourcePathname(pathOrUrl.trim());
  return path === MEASURE_VALUE_ANALYTICS_PATH || path.endsWith(MEASURE_VALUE_ANALYTICS_PATH);
}

export function isCeoAnalyticsPath(pathOrUrl: string): boolean {
  const path = getDataSourcePathname(pathOrUrl.trim());
  return path === CEO_ANALYTICS_PATH || path.endsWith(CEO_ANALYTICS_PATH);
}

/** Unified CEO BFF slice key for a measure KPI (`kpi-10`, …). */
export function buildCeoUnifiedKpiChartKey(measureTargetId: string): string {
  return `kpi-${measureTargetId.trim()}`;
}

function getMeasureTargetIdFromConfig(config: unknown): string | undefined {
  const cfg = config as Record<string, unknown> | undefined;
  const fromConfig = cfg?.measureTargetId;
  if (typeof fromConfig === 'string' && fromConfig.trim()) return fromConfig.trim();
  if (typeof fromConfig === 'number' && Number.isFinite(fromConfig)) return String(fromConfig);
  return undefined;
}

function getMeasureTargetIdsFromConfig(config: unknown): string[] {
  const cfg = config as Record<string, unknown> | undefined;
  const raw = cfg?.measureTargetIds;
  if (!Array.isArray(raw)) return [];
  const ids: string[] = [];
  for (const item of raw) {
    const id =
      typeof item === 'string'
        ? item.trim()
        : typeof item === 'number' && Number.isFinite(item)
          ? String(item)
          : '';
    if (id && !ids.includes(id)) ids.push(id);
  }
  return ids;
}

export type MeasureAlignConfig = {
  xMeasureTargetId: string;
  yMeasureTargetId: string;
  /**
   * @deprecated Prefer {@link joinColumnIds}. Single join column (still supported).
   */
  joinColumnId?: string;
  /**
   * Join x/y measure rows on these columns as a composite key
   * (e.g. `["DetailAccountTitle","CalendarYear"]`).
   * Omit / empty / date-only → join by GregorianDate / CalendarYearMonthID.
   */
  joinColumnIds?: string[];
};

export function getMeasureAlignFromConfig(config: unknown): MeasureAlignConfig | null {
  const cfg = config as Record<string, unknown> | undefined;
  const align = cfg?.measureAlign;
  if (!align || typeof align !== 'object' || Array.isArray(align)) return null;
  const a = align as Record<string, unknown>;
  const x =
    typeof a.xMeasureTargetId === 'string'
      ? a.xMeasureTargetId.trim()
      : typeof a.xMeasureTargetId === 'number' && Number.isFinite(a.xMeasureTargetId)
        ? String(a.xMeasureTargetId)
        : '';
  const y =
    typeof a.yMeasureTargetId === 'string'
      ? a.yMeasureTargetId.trim()
      : typeof a.yMeasureTargetId === 'number' && Number.isFinite(a.yMeasureTargetId)
        ? String(a.yMeasureTargetId)
        : '';
  if (!x || !y) return null;

  const joinColumnIds = normalizeJoinColumnIdsFromUnknown(a.joinColumnIds, a.joinColumnId);
  return {
    xMeasureTargetId: x,
    yMeasureTargetId: y,
    ...(joinColumnIds.length === 1
      ? { joinColumnId: joinColumnIds[0], joinColumnIds }
      : joinColumnIds.length > 1
        ? { joinColumnIds }
        : {}),
  };
}

function normalizeJoinColumnIdsFromUnknown(joinColumnIds: unknown, joinColumnId: unknown): string[] {
  const fromArr = Array.isArray(joinColumnIds)
    ? joinColumnIds.map((v) => String(v ?? '').trim()).filter(Boolean)
    : typeof joinColumnIds === 'string' && joinColumnIds.trim()
      ? joinColumnIds.split(',').map((s) => s.trim()).filter(Boolean)
      : [];
  if (fromArr.length > 0) {
    return fromArr.filter((id, i, arr) => arr.indexOf(id) === i);
  }
  if (typeof joinColumnId === 'string' && joinColumnId.trim()) return [joinColumnId.trim()];
  if (typeof joinColumnId === 'number' && Number.isFinite(joinColumnId)) return [String(joinColumnId)];
  return [];
}

/** Read measure target id from KPI config or numeric KPI id. */
export function getMeasureTargetIdFromKpi(kpi: Pick<DashboardKpiConfig, 'id' | 'config'>): string | undefined {
  const fromConfig = getMeasureTargetIdFromConfig(kpi.config);
  if (fromConfig) return fromConfig;

  const id = kpi.id?.trim();
  if (id && /^\d+$/.test(id)) return id;
  return undefined;
}

/** Read measure target id from a chart component `config.measureTargetId`. */
export function getMeasureTargetIdFromComponent(
  component: Pick<DashboardComponentConfig, 'config'>
): string | undefined {
  return getMeasureTargetIdFromConfig(component.config);
}

/** Read aggregation override from the first `currentValue` mapping entry. */
export function getKpiValueAggregation(
  kpi: Pick<DashboardKpiConfig, 'id' | 'config' | 'columnMapping'>
): string | undefined {
  const entries = kpi.columnMapping?.currentValue as DashboardColumnMappingEntry[] | undefined;
  const first = entries?.[0];
  if (first && typeof first === 'object' && typeof first.aggregation === 'string') {
    const agg = first.aggregation.trim();
    if (agg) return agg;
  }
  const measureTargetId = getMeasureTargetIdFromKpi(kpi);
  if (!measureTargetId) return undefined;
  const resolved = resolveMeasureKpiAggregation(measureTargetId);
  return resolved === 'last' ? undefined : resolved;
}

export function buildMeasureValueKpiDataSourceUrl(
  measureTargetId: string,
  options?: { mode?: 'OVERVIEW'; companyUid?: string; aggregation?: string }
): string {
  const params = new URLSearchParams({
    'measure-target-id': measureTargetId.trim(),
  });
  if (options?.mode) params.set('mode', options.mode);
  if (options?.companyUid?.trim()) params.set('company-uid', options.companyUid.trim());
  const aggregation = resolveMeasureKpiAggregation(measureTargetId, options?.aggregation);
  if (aggregation !== 'last') params.set('aggregation', aggregation);
  return `${MEASURE_VALUE_ANALYTICS_PATH}?${params.toString()}`;
}

export function buildMeasureValueChartDataSourceUrl(options: {
  measureTargetIds?: string[];
  measureAlign?: MeasureAlignConfig | null;
  companyUid?: string;
}): string | undefined {
  const params = new URLSearchParams();
  if (options.companyUid?.trim()) params.set('company-uid', options.companyUid.trim());

  if (options.measureAlign) {
    params.set('align-x-measure-target-id', options.measureAlign.xMeasureTargetId);
    params.set('align-y-measure-target-id', options.measureAlign.yMeasureTargetId);
    const joinIds =
      options.measureAlign.joinColumnIds?.map((id) => id.trim()).filter(Boolean) ??
      (options.measureAlign.joinColumnId?.trim() ? [options.measureAlign.joinColumnId.trim()] : []);
    if (joinIds.length > 0) {
      params.set('align-join-column-id', joinIds.join(','));
    }
    return `${MEASURE_VALUE_ANALYTICS_PATH}?${params.toString()}`;
  }

  const ids = (options.measureTargetIds ?? []).map((id) => id.trim()).filter(Boolean);
  if (ids.length === 0) return undefined;
  if (ids.length === 1) {
    params.set('measure-target-id', ids[0]);
  } else {
    params.set('measure-target-ids', ids.join(','));
  }
  return `${MEASURE_VALUE_ANALYTICS_PATH}?${params.toString()}`;
}

export type ResolvedKpiDataSource = {
  requirementId: string;
  tileId: string;
  dataSourceUrl?: string;
  /** Omitted for parametric measure-value KPIs (flat payload). */
  chartKey?: string;
};

export function resolveKpiChartDataRequirement(
  kpi: DashboardKpiConfig,
  options?: { dashboardDataSourceUrl?: string }
): ResolvedKpiDataSource | null {
  const measureTargetId = getMeasureTargetIdFromKpi(kpi);
  const requirementId = (kpi.chartKey ?? kpi.id ?? measureTargetId ?? '').trim();
  if (!requirementId) return null;

  const tileId = (kpi.id?.trim() || measureTargetId || requirementId).trim();
  const dashboardDataSourceUrl = options?.dashboardDataSourceUrl?.trim() ?? '';

  if (measureTargetId) {
    const explicit = kpi.dataSourceUrl?.trim();
    if (explicit) {
      return {
        requirementId,
        tileId,
        dataSourceUrl: explicit,
        chartKey: undefined,
      };
    }
    // CEO dashboard: one unified BFF GET, slice by kpi-{measureId} (not 8× measure-value).
    if (isCeoAnalyticsPath(dashboardDataSourceUrl)) {
      return {
        requirementId,
        tileId,
        dataSourceUrl: CEO_ANALYTICS_PATH,
        chartKey: buildCeoUnifiedKpiChartKey(measureTargetId),
      };
    }
    return {
      requirementId,
      tileId,
      dataSourceUrl: buildMeasureValueKpiDataSourceUrl(measureTargetId, {
        mode: 'OVERVIEW',
        aggregation: getKpiValueAggregation(kpi),
      }),
      chartKey: undefined,
    };
  }

  return {
    requirementId,
    tileId,
    dataSourceUrl: kpi.dataSourceUrl,
    chartKey: kpi.chartKey,
  };
}

export function resolveKpiTileFetchSpec(
  kpi: DashboardKpiConfig,
  dashboardDataSourceUrl: string
): { dataSourceUrl?: string; chartKey?: string } {
  const resolved = resolveKpiChartDataRequirement(kpi, { dashboardDataSourceUrl });
  if (!resolved) {
    return { dataSourceUrl: kpi.dataSourceUrl, chartKey: kpi.chartKey };
  }
  if (resolved.dataSourceUrl) {
    return { dataSourceUrl: resolved.dataSourceUrl, chartKey: resolved.chartKey };
  }
  return { dataSourceUrl: dashboardDataSourceUrl, chartKey: kpi.chartKey };
}

/**
 * Chart tiles bind to measure-value via:
 * - `config.measureTargetId` (single)
 * - `config.measureTargetIds` (multi-series merge)
 * - `config.measureAlign` (date-aligned scatter x/y)
 * - or an explicit `dataSourceUrl`
 *
 * ChartKey is kept as the client requirement id only; measure-value fetches are not sliced by chartKey.
 */
export function resolveComponentChartDataRequirement(
  component: DashboardComponentConfig
): ResolvedKpiDataSource | null {
  const requirementId = (component.chartKey ?? component.id ?? '').trim();
  if (!requirementId) return null;

  const tileId = (component.id?.trim() || requirementId).trim();
  const explicit = component.dataSourceUrl?.trim();
  const measureAlign = getMeasureAlignFromConfig(component.config);
  const measureTargetIds = getMeasureTargetIdsFromConfig(component.config);
  const measureTargetId = getMeasureTargetIdFromComponent(component);
  const ids = measureTargetIds.length > 0 ? measureTargetIds : measureTargetId ? [measureTargetId] : [];

  const built = buildMeasureValueChartDataSourceUrl({
    measureTargetIds: ids,
    measureAlign,
  });

  if (built || explicit) {
    return {
      requirementId,
      tileId,
      dataSourceUrl: explicit || built,
      chartKey: undefined,
    };
  }

  return {
    requirementId,
    tileId,
    dataSourceUrl: component.dataSourceUrl,
    chartKey: component.chartKey,
  };
}

export function resolveComponentTileFetchSpec(
  component: DashboardComponentConfig,
  dashboardDataSourceUrl: string
): { dataSourceUrl?: string; chartKey?: string } {
  const resolved = resolveComponentChartDataRequirement(component);
  if (!resolved) {
    return { dataSourceUrl: component.dataSourceUrl, chartKey: component.chartKey };
  }
  if (resolved.dataSourceUrl) {
    return { dataSourceUrl: resolved.dataSourceUrl, chartKey: resolved.chartKey };
  }
  return { dataSourceUrl: dashboardDataSourceUrl, chartKey: component.chartKey };
}
