import type {
  DashboardChartComponentType,
  DashboardComponentConfig,
} from '@/gradian-ui/data-display/types/dashboard-schema';
import { mergeDashboardComponentConfigOverlay } from '@/gradian-ui/data-display/utils/dashboard-component-config-overlay';

/**
 * Chart types where axis zoom (ECharts dataZoom) defaults **on** unless the user turns it off
 * (`enableAxisZoom === false`).
 */
export const ENABLE_AXIS_ZOOM_DEFAULT_ON_TYPES = new Set<DashboardChartComponentType>([
  'line',
  'area',
  'bar',
  'horizontalBar',
  'scatter',
  'quadrant',
  'boxPlot',
]);

export function resolveEnableAxisZoomBaseline(component: DashboardComponentConfig): boolean {
  const c = mergeDashboardComponentConfigOverlay(component);
  if (ENABLE_AXIS_ZOOM_DEFAULT_ON_TYPES.has(c.componentType)) {
    return c.enableAxisZoom !== false;
  }
  return c.enableAxisZoom === true;
}

/** Alias for dirty-check naming. */
export const baselineEnableAxisZoom = resolveEnableAxisZoomBaseline;

/** Types that support the Zoom toolbar toggle (cartesian-ish charts with axes). */
export function chartSupportsEnableAxisZoomToggle(
  componentType: DashboardChartComponentType | undefined
): boolean {
  if (!componentType) return false;
  return (
    ENABLE_AXIS_ZOOM_DEFAULT_ON_TYPES.has(componentType) ||
    componentType === 'quadrant' ||
    componentType === 'candlestick' ||
    componentType === 'controlChart' ||
    componentType === 'distributionChart' ||
    componentType === 'ranking' ||
    componentType === 'pareto'
  );
}
