export type KpiTrendDirection = 'higher-is-better' | 'lower-is-better';

function asTrendDirection(value: unknown): KpiTrendDirection | undefined {
  if (value === 'lower-is-better' || value === 'higher-is-better') return value;
  return undefined;
}

/**
 * Resolve KPI polarity from component/kpi `config`.
 * Prefers nested `config.trend.direction` (schema), then flat aliases used by editors.
 */
export function resolveDashboardKpiTrendDirection(
  config: Record<string, unknown> | null | undefined
): KpiTrendDirection {
  if (!config || typeof config !== 'object') return 'higher-is-better';

  const trend =
    config.trend && typeof config.trend === 'object' && !Array.isArray(config.trend)
      ? (config.trend as Record<string, unknown>)
      : undefined;

  return (
    asTrendDirection(trend?.direction) ??
    asTrendDirection(config.trendDirection) ??
    asTrendDirection(config.direction) ??
    asTrendDirection(config.deviationDirection) ??
    'higher-is-better'
  );
}

/** Persist editor `trendDirection` into both flat + nested `trend.direction` keys. */
export function patchKpiConfigWithTrendDirection(
  config: Record<string, unknown> | null | undefined,
  direction: KpiTrendDirection
): Record<string, unknown> {
  const next = { ...(config ?? {}) };
  const prevTrend =
    next.trend && typeof next.trend === 'object' && !Array.isArray(next.trend)
      ? (next.trend as Record<string, unknown>)
      : {};
  next.trendDirection = direction;
  next.trend = { ...prevTrend, direction };
  return next;
}
