import type {
  DashboardChartComponentType,
  DashboardComponentConfig,
} from '@/gradian-ui/data-display/types/dashboard-schema';
import { mergeDashboardComponentConfigOverlay } from '@/gradian-ui/data-display/utils/dashboard-component-config-overlay';

/**
 * Chart types where the value axis does **not** default to min=0 unless the user turns "Scale from zero" on
 * (`component.scaleFromZero === true`). Matches line/candle/control-style readability (vary axis to data range).
 */
const SCALE_FROM_ZERO_OPT_IN_TYPES = new Set<DashboardChartComponentType>([
  'boxPlot',
  'controlChart',
  'distributionChart',
  'line',
  'area',
  'candlestick',
]);

export function resolveScaleFromZeroBaseline(component: DashboardComponentConfig): boolean {
  const c = mergeDashboardComponentConfigOverlay(component);
  if (SCALE_FROM_ZERO_OPT_IN_TYPES.has(c.componentType)) {
    return c.scaleFromZero === true;
  }
  return c.scaleFromZero !== false;
}

/** Alias for {@link resolveScaleFromZeroBaseline} (dirty-check naming). */
export const baselineScaleFromZero = resolveScaleFromZeroBaseline;
