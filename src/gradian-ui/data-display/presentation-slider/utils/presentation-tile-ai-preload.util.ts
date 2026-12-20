import { resolveDashboardEffectiveDataSourceUrl } from '@/gradian-ui/data-display/types/dashboard-schema';
import type {
  DashboardComponentConfig,
  DashboardKpiConfig,
} from '@/gradian-ui/data-display/types/dashboard-schema';

/** Effective data source for AI preload on presentation analytics tiles. */
export function resolvePresentationTileAiPreloadUrl(
  tile: DashboardComponentConfig | DashboardKpiConfig,
  slideDataSourceUrl: string
): string {
  return resolveDashboardEffectiveDataSourceUrl(
    { dataSourceUrl: tile.dataSourceUrl },
    slideDataSourceUrl.trim()
  );
}
