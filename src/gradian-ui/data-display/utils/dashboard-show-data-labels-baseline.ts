import type { DashboardChartComponentType } from '@/gradian-ui/data-display/types/dashboard-schema';

/**
 * Chart types where data labels stay off unless the user explicitly enables them
 * (`showDataLabels === true`). Matches drill-down / chart control defaults.
 */
const DATA_LABELS_OPT_IN_TYPES = new Set<DashboardChartComponentType>([
  'boxPlot',
  'controlChart',
  'pareto',
  /** Leaf/employee labels only; category hubs stay labeled via network option builder. */
  'network',
]);

/** Tailwind `md` is 768px — treat below that as mobile for chart label defaults. */
export const CHART_SHOW_DATA_LABELS_MOBILE_MQ = '(max-width: 767px)';

export type ResolveShowDataLabelsBaselineOptions = {
  /**
   * When true, labels default off unless schema/session explicitly sets `showDataLabels: true`.
   * Desktop keeps the previous type-aware baseline.
   */
  isMobile?: boolean;
};

/** Baseline for drill-down / dirty-check when schema omits `showDataLabels`. */
export function resolveShowDataLabelsBaseline(
  componentType: DashboardChartComponentType,
  showDataLabels: boolean | undefined,
  options?: ResolveShowDataLabelsBaselineOptions
): boolean {
  // Mobile: cluttered by default — only show when explicitly enabled.
  if (options?.isMobile) {
    return showDataLabels === true;
  }
  if (DATA_LABELS_OPT_IN_TYPES.has(componentType)) {
    return showDataLabels === true;
  }
  return showDataLabels !== false;
}

export function readIsChartMobileViewport(): boolean {
  if (typeof window === 'undefined') return false;
  return window.matchMedia(CHART_SHOW_DATA_LABELS_MOBILE_MQ).matches;
}
