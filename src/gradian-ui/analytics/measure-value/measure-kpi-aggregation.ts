/**
 * Shared KPI rollup helpers for measure-value OVERVIEW tiles.
 * Kept outside `app/api` so client dashboard URL builders can import safely.
 */

export type MeasureKpiAggregation = 'last' | 'sum' | 'avg';

/**
 * Percentage / ratio measures must average member values in OVERVIEW KPIs (never sum).
 * Keep in sync with CEO KPI ids `3` (Income vs. Cost), `16` (Force Order Percentage),
 * and `28` (Project Progress).
 */
export const MEASURE_KPI_AVG_IDS = new Set<string>(['3', '16', '28']);

/**
 * Additive currency / quantity totals — sum members within a period (never pick a single RN).
 * Matches upstream `TargetType=SUM` for sales / cost style measures.
 */
export const MEASURE_KPI_SUM_IDS = new Set<string>(['4', '10', '11', '13', '18', '19', '26']);

/**
 * Measures whose Value is a 0–1 ratio (e.g. 0.55) that must display as percent points (55).
 * Force Order (`16`) and Project Progress (`28`) already arrive as percent points — do not include them here.
 */
export const MEASURE_KPI_RATIO_AS_PERCENT_IDS = new Set<string>(['3']);

/** Resolve KPI rollup: explicit request wins, else avg/sum for known measures, else last-period snapshot. */
export function resolveMeasureKpiAggregation(
  measureTargetId: string,
  requested?: string | null
): MeasureKpiAggregation {
  const raw = requested?.trim().toLowerCase();
  if (raw === 'avg' || raw === 'average') return 'avg';
  if (raw === 'sum') return 'sum';
  if (raw === 'last' || raw === 'first' || raw === 'none') return 'last';
  const id = measureTargetId.trim();
  if (MEASURE_KPI_AVG_IDS.has(id)) return 'avg';
  if (MEASURE_KPI_SUM_IDS.has(id)) return 'sum';
  return 'last';
}

export function measureKpiStoresRatioAsPercent(measureTargetId: string): boolean {
  return MEASURE_KPI_RATIO_AS_PERCENT_IDS.has(measureTargetId.trim());
}

/** Convert 0–1 ratio fields to percent points for display (0.55 → 55). */
export function scaleMeasureKpiRatioToPercent<
  T extends {
    value: number;
    previousValue?: number;
    target?: number;
    currentTarget?: number;
    timeSeries?: number[];
    timeSeriesTarget?: Array<number | null>;
  },
>(payload: T): T {
  const scale = (n: number) => Math.round(n * 10000) / 100;
  return {
    ...payload,
    value: scale(payload.value),
    ...(payload.previousValue !== undefined ? { previousValue: scale(payload.previousValue) } : {}),
    ...(payload.target !== undefined ? { target: scale(payload.target) } : {}),
    ...(payload.currentTarget !== undefined ? { currentTarget: scale(payload.currentTarget) } : {}),
    ...(payload.timeSeries ? { timeSeries: payload.timeSeries.map(scale) } : {}),
    ...(payload.timeSeriesTarget
      ? {
          timeSeriesTarget: payload.timeSeriesTarget.map((n) => (n === null ? null : scale(n))),
        }
      : {}),
  };
}
