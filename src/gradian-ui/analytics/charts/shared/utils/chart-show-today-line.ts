import type { DashboardChartComponentType } from '@/gradian-ui/data-display/types/dashboard-schema';

/** Charts that draw a vertical “today” line on the category (time) axis when enabled. */
export function chartTypeSupportsShowTodayLine(t: DashboardChartComponentType | undefined): boolean {
  if (!t) return false;
  return t === 'line' || t === 'area' || t === 'bar' || t === 'candlestick' || t === 'ranking';
}
