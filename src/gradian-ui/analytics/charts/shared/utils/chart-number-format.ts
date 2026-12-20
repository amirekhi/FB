const intlByMaxFraction = new Map<number, Intl.NumberFormat>();

function getFormatter(maximumFractionDigits: number): Intl.NumberFormat {
  let f = intlByMaxFraction.get(maximumFractionDigits);
  if (!f) {
    f = new Intl.NumberFormat(undefined, {
      useGrouping: true,
      maximumFractionDigits: maximumFractionDigits,
      minimumFractionDigits: 0,
    });
    intlByMaxFraction.set(maximumFractionDigits, f);
  }
  return f;
}

/**
 * Formats numeric chart values with locale-aware grouping (thousand separators).
 * Non-finite or non-numeric values fall back to `String(value)` (empty for null/undefined).
 */
export function formatChartNumber(value: unknown, maximumFractionDigits = 20): string {
  if (value === null || value === undefined) return '';
  if (typeof value === 'number' && Number.isFinite(value)) {
    return getFormatter(maximumFractionDigits).format(value);
  }
  if (typeof value === 'string') {
    const t = value.trim();
    if (t === '') return '';
    const n = Number(t);
    if (Number.isFinite(n)) return getFormatter(maximumFractionDigits).format(n);
  }
  return String(value);
}

/**
 * Resolve a finite number from ECharts tooltip/label payloads.
 * Handles plain numbers, numeric strings, multi-dim arrays, and `{ value }` data items
 * (e.g. horizontal bars with per-point `itemStyle`).
 */
export function resolveEchartsNumericValue(value: unknown): number | null {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value === 'string') {
    const t = value.trim();
    if (!t) return null;
    const n = Number(t);
    return Number.isFinite(n) ? n : null;
  }
  if (Array.isArray(value)) {
    for (let i = value.length - 1; i >= 0; i -= 1) {
      const n = resolveEchartsNumericValue(value[i]);
      if (n != null) return n;
    }
    return null;
  }
  if (value && typeof value === 'object' && 'value' in (value as object)) {
    return resolveEchartsNumericValue((value as { value: unknown }).value);
  }
  return null;
}

/** Resolve a numeric value from ECharts series label callback params. */
export function formatEchartsDataLabelValue(param: unknown, maximumFractionDigits = 20): string {
  if (param == null) return '';
  if (typeof param === 'number' && Number.isFinite(param)) {
    return formatChartNumber(param, maximumFractionDigits);
  }
  if (typeof param === 'string') {
    const n = resolveEchartsNumericValue(param);
    return n != null ? formatChartNumber(n, maximumFractionDigits) : param;
  }
  if (Array.isArray(param)) {
    const n = resolveEchartsNumericValue(param);
    return n != null ? formatChartNumber(n, maximumFractionDigits) : '';
  }
  if (typeof param !== 'object') return '';
  const p = param as Record<string, unknown>;
  const fromValue = resolveEchartsNumericValue(p.value);
  if (fromValue != null) return formatChartNumber(fromValue, maximumFractionDigits);
  const fromData = resolveEchartsNumericValue(p.data);
  if (fromData != null) return formatChartNumber(fromData, maximumFractionDigits);
  return formatChartNumber(p.value, maximumFractionDigits);
}

const defaultEchartsDataLabelFormatter = (param: unknown) => formatEchartsDataLabelValue(param);

/** Shared formatter for ECharts `label` / `emphasis.label` on cartesian series. */
export function echartsDataLabelFormatter(maximumFractionDigits = 20) {
  if (maximumFractionDigits === 20) return defaultEchartsDataLabelFormatter;
  return (param: unknown) => formatEchartsDataLabelValue(param, maximumFractionDigits);
}

export type EchartsDataLabelFormatter = string | ((param: unknown) => string);

/**
 * Normalize a label formatter candidate for ECharts `label.formatter`.
 * Preserves non-empty string templates (`{b}`, `{b}: {c}`, …) so name-based
 * series (graph / sankey / tree / treemap) keep category labels.
 * Function candidates are wrapped to always return a string.
 */
export function coerceEchartsDataLabelFormatter(candidate: unknown): EchartsDataLabelFormatter {
  if (typeof candidate === 'function') {
    const fn = candidate as (param: unknown) => unknown;
    return (param: unknown) => {
      try {
        const out = fn(param);
        return out == null ? '' : String(out);
      } catch {
        return '';
      }
    };
  }
  if (typeof candidate === 'string' && candidate.length > 0) {
    return candidate;
  }
  return defaultEchartsDataLabelFormatter;
}

/** Value axis tick that appends a percent sign (e.g. 100% → formatted + %). */
export function formatChartPercentAxisValue(value: string | number): string {
  const n = typeof value === 'number' ? value : Number(value);
  if (Number.isFinite(n)) return `${formatChartNumber(n)}%`;
  return String(value);
}

const compactAxisFormatter = new Intl.NumberFormat(undefined, {
  notation: 'compact',
  compactDisplay: 'short',
  maximumFractionDigits: 1,
});

/**
 * Compact axis ticks (e.g. 400M) so large magnitudes do not inflate `containLabel` side gaps
 * or overlap on horizontal value axes (bar / bar-race).
 */
export function formatCompactAxisNumber(value: number): string {
  if (!Number.isFinite(value)) return '';
  const abs = Math.abs(value);
  if (abs >= 10_000) return compactAxisFormatter.format(value);
  return formatChartNumber(value, abs >= 10 ? 1 : 2);
}

export function valueAxisTickLabelFormatter(v: string | number): string {
  const n = typeof v === 'number' ? v : Number(v);
  if (Number.isFinite(n)) return formatCompactAxisNumber(n);
  return String(v);
}

/** Scatter / quadrant value-axis ticks — cap fraction digits so padded max labels stay readable. */
export function scatterValueAxisTickFormatter(v: string | number): string {
  const n = typeof v === 'number' ? v : Number(v);
  if (!Number.isFinite(n)) return String(v);
  return formatCompactAxisNumber(n);
}

/** Merges theme `axisLabel` with a compact numeric tick formatter (grouping / K-M-B). */
export function mergeThemeValueAxisLabel(themeAxisLabel: unknown): Record<string, unknown> {
  const base =
    themeAxisLabel && typeof themeAxisLabel === 'object' && !Array.isArray(themeAxisLabel)
      ? { ...(themeAxisLabel as Record<string, unknown>) }
      : {};
  return {
    ...base,
    hideOverlap: true,
    formatter: valueAxisTickLabelFormatter,
  };
}
