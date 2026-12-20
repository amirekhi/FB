import type { DashboardChartComponentType, HeatmapViewMode } from '@/gradian-ui/data-display/types/dashboard-schema';
import { parseHeatmapViewMode } from '@/gradian-ui/data-display/types/dashboard-schema';

export function chartTypeSupportsHeatmapViewMode(componentType: DashboardChartComponentType): boolean {
  return componentType === 'heatmap' || componentType === 'calendar' || componentType === 'covarianceMatrix';
}

export function chartTypeUsesHeatmapColorScale(componentType: DashboardChartComponentType): boolean {
  return componentType === 'heatmap' || componentType === '3dHeatmap' || componentType === 'calendar';
}

export function chartTypeHidesHeatmapLegend(componentType: DashboardChartComponentType): boolean {
  return componentType === 'heatmap' || componentType === '3dHeatmap' || componentType === 'calendar';
}

export function resolveEffectiveHeatmapViewMode(
  componentType: DashboardChartComponentType,
  raw: unknown
): HeatmapViewMode {
  if (componentType === '3dHeatmap') return '3d';
  if (!chartTypeSupportsHeatmapViewMode(componentType)) return '2d';
  return parseHeatmapViewMode(raw);
}

export function chartUsesBar3DHeatmap(componentType: DashboardChartComponentType, raw: unknown): boolean {
  return resolveEffectiveHeatmapViewMode(componentType, raw) === '3d';
}
