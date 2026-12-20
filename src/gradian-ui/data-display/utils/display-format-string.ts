import type {
  DashboardChartComponentType,
  DashboardComponentConfig,
  DashboardFormatString,
  DashboardLocalizedText,
} from '@/gradian-ui/data-display/types/dashboard-schema';
import { getDashboardLocalizedText } from '@/gradian-ui/data-display/types/dashboard-schema';
import { TRANSLATION_KEYS } from '@/gradian-ui/shared/translations';
import { getT } from '@/gradian-ui/shared/utils/translation-utils';
import {
  echartsDataLabelFormatter,
  formatChartNumber,
} from '@/gradian-ui/analytics/charts/shared/utils/chart-number-format';
import { CHART_FONT_FAMILY } from '@/gradian-ui/shared/constants/chart-theme';

export const DASHBOARD_FORMAT_STRING_VALUES = [
  'none',
  'kilo',
  'million',
  'billion',
  'trillion',
] as const satisfies readonly DashboardFormatString[];

/** Max fraction digits when displaying kilo/million/billion/trillion scaled values. */
export const DASHBOARD_FORMAT_STRING_MAX_FRACTION_DIGITS = 2;

const FORMAT_STRING_SET = new Set<string>(DASHBOARD_FORMAT_STRING_VALUES);

export function parseDashboardFormatString(raw: unknown): DashboardFormatString {
  if (typeof raw !== 'string') return 'none';
  const t = raw.trim().toLowerCase();
  if (FORMAT_STRING_SET.has(t)) return t as DashboardFormatString;
  return 'none';
}

export function getDashboardFormatStringFactor(formatString: DashboardFormatString): number {
  switch (formatString) {
    case 'kilo':
      return 1_000;
    case 'million':
      return 1_000_000;
    case 'billion':
      return 1_000_000_000;
    case 'trillion':
      return 1_000_000_000_000;
    default:
      return 1;
  }
}

/** Round scaled display values so floating noise never exceeds 2 decimals. */
export function roundDashboardFormatScaledValue(value: number): number {
  if (!Number.isFinite(value)) return value;
  const f = 10 ** DASHBOARD_FORMAT_STRING_MAX_FRACTION_DIGITS;
  return Math.round(value * f) / f;
}

export function scaleDashboardDisplayValue(
  value: number,
  formatString: DashboardFormatString
): number {
  if (!Number.isFinite(value)) return value;
  const factor = getDashboardFormatStringFactor(formatString);
  if (factor === 1) return value;
  return roundDashboardFormatScaledValue(value / factor);
}

export function getDashboardFormatStringTranslationKey(
  formatString: DashboardFormatString
): keyof typeof TRANSLATION_KEYS {
  switch (formatString) {
    case 'kilo':
      return 'DASHBOARD_FORMAT_STRING_KILO';
    case 'million':
      return 'DASHBOARD_FORMAT_STRING_MILLION';
    case 'billion':
      return 'DASHBOARD_FORMAT_STRING_BILLION';
    case 'trillion':
      return 'DASHBOARD_FORMAT_STRING_TRILLION';
    default:
      return 'DASHBOARD_FORMAT_STRING_NONE';
  }
}

export function getDashboardFormatStringLabel(
  formatString: DashboardFormatString,
  lang: string,
  fallbackLang: string
): string {
  return getT(getDashboardFormatStringTranslationKey(formatString), lang, fallbackLang);
}

/** Appends translated scale label to the base unit (e.g. `$` + Million → `$ Million`). */
export function composeDashboardDisplayUnit(
  baseUnit: string | undefined,
  formatString: DashboardFormatString,
  lang: string,
  fallbackLang: string
): string | undefined {
  const unit = baseUnit?.trim() ?? '';
  const scaleLabel =
    formatString === 'none' ? '' : getDashboardFormatStringLabel(formatString, lang, fallbackLang).trim();
  if (!unit && !scaleLabel) return undefined;
  if (!scaleLabel) return unit;
  if (!unit) return scaleLabel;
  const RTL_LANGS = new Set(['ar', 'fa']);
  if (RTL_LANGS.has(lang)) return `${scaleLabel} ${unit}`;
  return `${unit} ${scaleLabel}`;
}

export function buildDashboardFormatStringSelectOptions(lang: string, fallbackLang: string) {
  return DASHBOARD_FORMAT_STRING_VALUES.map((id) => ({
    id,
    label: getDashboardFormatStringLabel(id, lang, fallbackLang),
  }));
}

export function resolveDashboardKpiPresentation(params: {
  value: number;
  previousValue?: number;
  targetValue?: number;
  currentTargetValue?: number;
  timeSeries?: number[];
  timeSeriesTarget?: Array<number | null>;
  baseUnit?: DashboardLocalizedText;
  formatString?: unknown;
  /** Schema precision; capped at {@link DASHBOARD_FORMAT_STRING_MAX_FRACTION_DIGITS} when formatString is set. */
  precision?: number;
  lang: string;
  fallbackLang: string;
}): {
  value: number;
  previousValue?: number;
  targetValue?: number;
  currentTargetValue?: number;
  timeSeries?: number[];
  timeSeriesTarget?: Array<number | null>;
  unit?: string;
  precision: number;
} {
  const formatString = parseDashboardFormatString(params.formatString);
  const baseUnit = getDashboardLocalizedText(params.baseUnit, params.lang, params.fallbackLang) || undefined;
  const unit = composeDashboardDisplayUnit(baseUnit, formatString, params.lang, params.fallbackLang);
  const scale = (n: number | undefined) =>
    n === undefined ? undefined : scaleDashboardDisplayValue(n, formatString);
  const schemaPrecision =
    typeof params.precision === 'number' && Number.isFinite(params.precision)
      ? Math.max(0, Math.trunc(params.precision))
      : 0;
  // kilo/million/billion/trillion: always show at most 2 fraction digits (and default to 2).
  const precision =
    formatString === 'none' ? schemaPrecision : DASHBOARD_FORMAT_STRING_MAX_FRACTION_DIGITS;

  return {
    value: scaleDashboardDisplayValue(params.value, formatString),
    previousValue: scale(params.previousValue),
    targetValue: scale(params.targetValue),
    currentTargetValue: scale(params.currentTargetValue),
    timeSeries: params.timeSeries?.map((n) => scaleDashboardDisplayValue(n, formatString)),
    timeSeriesTarget: params.timeSeriesTarget?.map((n) =>
      n === null ? null : scaleDashboardDisplayValue(n, formatString),
    ),
    unit,
    precision,
  };
}

function scaleEchartsDataItem(item: unknown, factor: number): unknown {
  if (typeof item === 'number' && Number.isFinite(item)) {
    return roundDashboardFormatScaledValue(item / factor);
  }
  if (item == null) return item;
  if (Array.isArray(item)) {
    // Scatter / multi-dim points: scale every finite number (category charts use plain number[]).
    return item.map((v) =>
      typeof v === 'number' && Number.isFinite(v) ? roundDashboardFormatScaledValue(v / factor) : v
    );
  }
  if (typeof item === 'object') {
    const obj = item as Record<string, unknown>;
    const next: Record<string, unknown> = { ...obj };
    if ('value' in obj) {
      next.value = scaleEchartsDataItem(obj.value, factor);
    }
    // Treemap / tree nodes: scale nested children too (parents may omit `value`).
    if (Array.isArray(obj.children)) {
      next.children = obj.children.map((child) => scaleEchartsDataItem(child, factor));
    }
    return next;
  }
  return item;
}

/**
 * Divides cartesian/pie series numeric `data` by the dashboard formatString factor
 * so axes, labels, and tooltips all show scaled values (e.g. Million).
 * Caps display formatters at {@link DASHBOARD_FORMAT_STRING_MAX_FRACTION_DIGITS}.
 */
export function applyDashboardFormatStringToEChartsOption(
  option: Record<string, unknown>,
  formatStringRaw: unknown
): Record<string, unknown> {
  const formatString = parseDashboardFormatString(formatStringRaw);
  const factor = getDashboardFormatStringFactor(formatString);
  if (factor === 1) return option;

  const series = option.series;
  if (!Array.isArray(series) || series.length === 0) return option;

  const digits = DASHBOARD_FORMAT_STRING_MAX_FRACTION_DIGITS;
  const labelFormatter = echartsDataLabelFormatter(digits);
  const valueAxisTick = (v: string | number) => {
    const n = typeof v === 'number' ? v : Number(v);
    return Number.isFinite(n) ? formatChartNumber(n, digits) : String(v);
  };

  /** Graph-family tiles already encode category (+ value) in their own label formatter. */
  const preservesNameBasedLabelFormatter = (type: unknown): boolean =>
    type === 'treemap' || type === 'tree' || type === 'sankey' || type === 'graph';

  const patchValueAxis = (axis: unknown): unknown => {
    if (!axis) return axis;
    if (Array.isArray(axis)) return axis.map(patchValueAxis);
    if (typeof axis !== 'object') return axis;
    const a = axis as Record<string, unknown>;
    if (a.type !== 'value') return a;
    // Leave secondary / percent axes alone (e.g. Pareto cumulative %).
    if (a.position === 'right' || a.max === 100) return a;
    const prevLabel =
      a.axisLabel && typeof a.axisLabel === 'object' && !Array.isArray(a.axisLabel)
        ? (a.axisLabel as Record<string, unknown>)
        : {};
    return {
      ...a,
      axisLabel: { ...prevLabel, formatter: valueAxisTick },
    };
  };

  const scaledSeries = series.map((entry) => {
    if (!entry || typeof entry !== 'object' || Array.isArray(entry)) return entry;
    const s = entry as Record<string, unknown>;
    if (!Array.isArray(s.data)) return s;
    // Skip non-measure series (Pareto cumulative %, etc.).
    if (s.yAxisIndex === 1 || s.disableFormatStringScale === true) {
      return s;
    }
    const keepNameLabel = preservesNameBasedLabelFormatter(s.type);
    const next: Record<string, unknown> = {
      ...s,
      data: s.data.map((item) => scaleEchartsDataItem(item, factor)),
    };
    if (!keepNameLabel && s.label && typeof s.label === 'object' && !Array.isArray(s.label)) {
      const prev = s.label as Record<string, unknown>;
      next.label = { ...prev, formatter: labelFormatter };
    }
    if (!keepNameLabel && s.emphasis && typeof s.emphasis === 'object' && !Array.isArray(s.emphasis)) {
      const emph = s.emphasis as Record<string, unknown>;
      if (emph.label && typeof emph.label === 'object' && !Array.isArray(emph.label)) {
        next.emphasis = {
          ...emph,
          label: { ...(emph.label as Record<string, unknown>), formatter: labelFormatter },
        };
      }
    }
    return next;
  });

  return {
    ...option,
    xAxis: patchValueAxis(option.xAxis),
    yAxis: patchValueAxis(option.yAxis),
    series: scaledSeries,
  };
}

const VALUE_AXIS_UNIT_CHART_TYPES = new Set<DashboardChartComponentType>([
  'line',
  'area',
  'bar',
  'horizontalBar',
  'pareto',
]);

/** Translated unit + format scale (e.g. `IRR Million` / `ریال میلیون`). */
export function resolveDashboardValueAxisUnitLabel(
  componentConfig: DashboardComponentConfig | undefined,
  lang: string,
  fallbackLang: string
): string | undefined {
  if (!componentConfig) return undefined;
  const formatString = parseDashboardFormatString(componentConfig.formatString);
  const baseUnit = getDashboardLocalizedText(componentConfig.unit, lang, fallbackLang) || undefined;
  const label = composeDashboardDisplayUnit(baseUnit, formatString, lang, fallbackLang)?.trim();
  return label || undefined;
}

/**
 * Appends translated unit/scale in minimal parentheses: `Title (IRR Million)`.
 * No-ops when unit is empty or already present on the title.
 */
export function formatDashboardChartTitleWithUnit(
  title: string,
  unitLabel: string | undefined
): string {
  const t = title.trim();
  const u = unitLabel?.trim();
  if (!u) return t;
  if (!t) return `(${u})`;
  if (t.includes(`(${u})`)) return t;
  return `${t} (${u})`;
}

function patchAxisWithUnitName(
  axis: unknown,
  params: {
    name: string;
    nameLocation: 'start' | 'middle' | 'end';
    nameGap: number;
    nameTextStyle: Record<string, unknown>;
    /** When true, only patch the primary (left/bottom) axis in a dual-axis array. */
    primaryOnly?: boolean;
  }
): unknown {
  if (!axis) return axis;
  if (Array.isArray(axis)) {
    return axis.map((entry, idx) => {
      if (params.primaryOnly && idx > 0) return entry;
      return patchAxisWithUnitName(entry, { ...params, primaryOnly: false });
    });
  }
  if (typeof axis !== 'object') return axis;
  const a = axis as Record<string, unknown>;
  if (a.type !== 'value') return a;
  if (a.position === 'right' || a.max === 100) return a;
  const prevNameStyle =
    a.nameTextStyle && typeof a.nameTextStyle === 'object' && !Array.isArray(a.nameTextStyle)
      ? (a.nameTextStyle as Record<string, unknown>)
      : {};
  return {
    ...a,
    name: params.name,
    nameLocation: params.nameLocation,
    nameGap: params.nameGap,
    nameTextStyle: { ...prevNameStyle, ...params.nameTextStyle },
  };
}

/**
 * Minimal translated unit/scale label on the value axis for line, area, bar, horizontalBar, pareto.
 * Placed at the axis end, outside the plot (`nameLocation: 'end'`).
 * - Vertical / Pareto: top of the Y value axis
 * - Horizontal bar: right end of the X value axis
 */
export function applyValueAxisUnitLabelToEChartsOption(
  option: Record<string, unknown>,
  componentType: DashboardChartComponentType,
  unitLabel: string | undefined,
  isDark: boolean
): Record<string, unknown> {
  const name = unitLabel?.trim();
  if (!name || !VALUE_AXIS_UNIT_CHART_TYPES.has(componentType)) return option;

  const nameTextStyle: Record<string, unknown> = {
    fontSize: 8,
    fontWeight: 500,
    color: isDark ? 'rgba(148, 163, 184, 0.9)' : 'rgba(100, 116, 139, 0.95)',
    fontFamily: CHART_FONT_FAMILY,
  };

  if (componentType === 'horizontalBar') {
    return {
      ...option,
      xAxis: patchAxisWithUnitName(option.xAxis, {
        name,
        nameLocation: 'middle',
        nameGap: 22,
        nameTextStyle: { ...nameTextStyle, align: 'center', padding: [0, 0, 0, 0] },
      }),
    };
  }

  // Leave room above the plot so the unit sits outside the axes (esp. Pareto dual-axis + legend).
  const prevGrid =
    option.grid && typeof option.grid === 'object' && !Array.isArray(option.grid)
      ? (option.grid as Record<string, unknown>)
      : {};
  const prevTop = typeof prevGrid.top === 'number' ? prevGrid.top : undefined;
  const nextGrid =
    componentType === 'pareto'
      ? { ...prevGrid, top: Math.max(prevTop ?? 72, 80) }
      : option.grid;

  return {
    ...option,
    ...(componentType === 'pareto' ? { grid: nextGrid } : {}),
    yAxis: patchAxisWithUnitName(option.yAxis, {
      name,
      nameLocation: 'end',
      nameGap: 10,
      nameTextStyle: { ...nameTextStyle, align: 'right', padding: [0, 8, 0, 0] },
      primaryOnly: true,
    }),
  };
}
