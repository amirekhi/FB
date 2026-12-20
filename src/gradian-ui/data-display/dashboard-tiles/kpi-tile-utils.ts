import type {
  DashboardComponentConfig,
  DashboardKpiConfig,
} from '@/gradian-ui/data-display/types/dashboard-schema';
import { resolveDashboardKpiViewChartType } from '@/gradian-ui/analytics/charts/shared/utils/chart-layout-utils';

function toFiniteKpiNumber(value: unknown): number | undefined {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value === 'string' && value.trim().length > 0) {
    const n = Number(value);
    if (Number.isFinite(n)) return n;
  }
  return undefined;
}

export const extractKpiNumber = (payload: unknown): number => {
  if (typeof payload === 'number' && Number.isFinite(payload)) return payload;
  if (payload && typeof payload === 'object') {
    const maybeValue = toFiniteKpiNumber((payload as any).value);
    if (maybeValue !== undefined) return maybeValue;
    const maybePct = toFiniteKpiNumber((payload as any).pct);
    if (maybePct !== undefined) return maybePct;
  }
  return 0;
};

/**
 * Text / localized label for `format: "text"` indicators.
 * Prefers string `value`, then translation-array `value`, then `label`.
 */
export const extractKpiTextValue = (payload: unknown): unknown => {
  if (typeof payload === 'string') return payload;
  if (!payload || typeof payload !== 'object') return undefined;
  const record = payload as Record<string, unknown>;
  if (typeof record.value === 'string') return record.value;
  if (Array.isArray(record.value)) return record.value;
  if (typeof record.label === 'string') return record.label;
  if (Array.isArray(record.label)) return record.label;
  return undefined;
};

export const extractKpiColor = (payload: unknown): string | undefined => {
  if (!payload || typeof payload !== 'object') return undefined;
  const color = (payload as { color?: unknown }).color;
  return typeof color === 'string' && color.trim() ? color.trim() : undefined;
};

export const extractKpiUnitOverride = (payload: unknown): unknown => {
  if (!payload || typeof payload !== 'object') return undefined;
  return (payload as { unit?: unknown }).unit;
};

export const extractKpiPreviousNumber = (payload: unknown): number | undefined => {
  if (!payload || typeof payload !== 'object') return undefined;
  return toFiniteKpiNumber((payload as any).previousValue);
};

export const extractKpiTimeSeries = (payload: unknown): number[] | undefined => {
  if (!payload || typeof payload !== 'object') return undefined;
  const series = (payload as any).timeSeries;
  if (!Array.isArray(series)) return undefined;
  const cleaned = series
    .map((x: unknown) => {
      if (typeof x === 'number' && Number.isFinite(x)) return x;
      if (x && typeof x === 'object' && 'value' in (x as object)) {
        const v = Number((x as { value: unknown }).value);
        return Number.isFinite(v) ? v : NaN;
      }
      const n = Number(x);
      return Number.isFinite(n) ? n : NaN;
    })
    .filter((x: number) => Number.isFinite(x));
  return cleaned.length >= 1 ? cleaned : undefined;
};

export const extractKpiTimeSeriesLabels = (payload: unknown): string[] | undefined => {
  if (!payload || typeof payload !== 'object') return undefined;
  const raw = (payload as { timeSeriesLabels?: unknown }).timeSeriesLabels;
  if (!Array.isArray(raw)) return undefined;
  const cleaned = raw
    .map((x) => (typeof x === 'string' || typeof x === 'number' ? String(x).trim() : ''))
    .filter((x) => x.length > 0);
  return cleaned.length >= 1 ? cleaned : undefined;
};

export const extractKpiTimeSeriesTarget = (payload: unknown): Array<number | null> | undefined => {
  if (!payload || typeof payload !== 'object') return undefined;
  const series = (payload as { timeSeriesTarget?: unknown }).timeSeriesTarget;
  if (!Array.isArray(series)) return undefined;
  const cleaned = series.map((x: unknown) => {
    if (x === null || x === undefined) return null;
    if (typeof x === 'number' && Number.isFinite(x)) return x;
    const n = Number(x);
    return Number.isFinite(n) ? n : null;
  });
  return cleaned.some((x) => x !== null) ? cleaned : undefined;
};

export const extractKpiTargetNumber = (payload: unknown): number | undefined => {
  if (!payload || typeof payload !== 'object') return undefined;
  return toFiniteKpiNumber((payload as any).target);
};

export const extractKpiCurrentTargetNumber = (payload: unknown): number | undefined => {
  if (!payload || typeof payload !== 'object') return undefined;
  return toFiniteKpiNumber((payload as any).currentTarget);
};

/** Cast a dashboard KPI config into a chart component for ChartWrapper (trend card KPI row). */
export function kpiConfigAsChartComponent(kpi: DashboardKpiConfig): DashboardComponentConfig {
  return {
    id: kpi.id,
    label: kpi.label,
    description: kpi.description,
    componentUrl: kpi.componentUrl,
    componentType: kpi.componentType,
    chartKey: kpi.chartKey,
    colSpan: kpi.colSpan,
    dataSourceUrl: kpi.dataSourceUrl,
    icon: kpi.icon,
    color: kpi.color,
    unit: kpi.unit,
    format: kpi.format,
    precision: kpi.precision,
    formatString: kpi.formatString,
    aiAgentId: kpi.aiAgentId,
    columnAliases: kpi.columnAliases,
    columnAliasesByDataSourceId: kpi.columnAliasesByDataSourceId,
    semanticBinding: kpi.semanticBinding,
    columnMapping: kpi.columnMapping,
    filter: kpi.filter,
    config: kpi.config,
  };
}

/** KPI row: always render via trend card UI (including legacy `indicator` schemas). */
export function kpiConfigAsTrendCardComponent(kpi: DashboardKpiConfig): DashboardComponentConfig {
  return {
    ...kpiConfigAsChartComponent(kpi),
    componentType: resolveDashboardKpiViewChartType(kpi.componentType),
  };
}