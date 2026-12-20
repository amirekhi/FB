import type { DashboardChartViewClientState } from '@/gradian-ui/data-display/utils/is-dashboard-chart-view-dirty';
import type { MapType, MapValueMode } from '@/gradian-ui/data-display/types/dashboard-schema';

/**
 * In-session chart toolbar state (sort, stack, drill, etc.) shared across remounts
 * so presentation mode matches the live dashboard viewer tiles.
 */
export type DashboardChartViewSessionState = DashboardChartViewClientState & {
  barRaceCompareSelectedIds?: string[];
  mapType?: MapType;
  mapValueMode?: MapValueMode;
};

const sessions = new Map<string, DashboardChartViewSessionState>();

/** Live compare picker selection per tile (used by overall/section AI preload). */
const compareSelections = new Map<string, string[]>();

export function dashboardChartViewSessionKey(
  dashboardId: string,
  componentId: string
): string {
  return `${dashboardId.trim()}::${componentId.trim()}`;
}

export function getDashboardChartViewSession(
  dashboardId: string | undefined,
  componentId: string | undefined
): DashboardChartViewSessionState | undefined {
  const d = dashboardId?.trim();
  const c = componentId?.trim();
  if (!d || !c) return undefined;
  return sessions.get(dashboardChartViewSessionKey(d, c));
}

export function setDashboardChartViewSession(
  dashboardId: string | undefined,
  componentId: string | undefined,
  state: DashboardChartViewSessionState
): void {
  const d = dashboardId?.trim();
  const c = componentId?.trim();
  if (!d || !c) return;
  sessions.set(dashboardChartViewSessionKey(d, c), state);
  const compareIds = state.barRaceCompareSelectedIds;
  if (compareIds && compareIds.length > 0) {
    compareSelections.set(dashboardChartViewSessionKey(d, c), [...compareIds]);
  } else {
    compareSelections.delete(dashboardChartViewSessionKey(d, c));
  }
}

export function setDashboardChartCompareSelection(
  dashboardId: string | undefined,
  componentId: string | undefined,
  selectedIds: string[] | undefined
): void {
  const d = dashboardId?.trim();
  const c = componentId?.trim();
  if (!d || !c) return;
  const key = dashboardChartViewSessionKey(d, c);
  const cleaned = (selectedIds ?? []).map((s) => String(s).trim()).filter(Boolean);
  if (cleaned.length === 0) {
    compareSelections.delete(key);
    const prev = sessions.get(key);
    if (prev) {
      sessions.set(key, { ...prev, barRaceCompareSelectedIds: [] });
    }
    return;
  }
  compareSelections.set(key, cleaned);
  const prev = sessions.get(key);
  if (prev) {
    sessions.set(key, { ...prev, barRaceCompareSelectedIds: cleaned });
  }
}

/** Prefer dedicated compare map; fall back to full chart view session. */
export function getDashboardChartCompareSelection(
  dashboardId: string | undefined,
  componentId: string | undefined
): string[] | undefined {
  const d = dashboardId?.trim();
  const c = componentId?.trim();
  if (!d || !c) return undefined;
  const key = dashboardChartViewSessionKey(d, c);
  const fromMap = compareSelections.get(key);
  if (fromMap && fromMap.length > 0) return fromMap;
  const fromSession = sessions.get(key)?.barRaceCompareSelectedIds;
  return fromSession && fromSession.length > 0 ? fromSession : undefined;
}

export function clearDashboardChartViewSession(
  dashboardId: string | undefined,
  componentId: string | undefined
): void {
  const d = dashboardId?.trim();
  const c = componentId?.trim();
  if (!d || !c) return;
  const key = dashboardChartViewSessionKey(d, c);
  sessions.delete(key);
  compareSelections.delete(key);
}

/** Test helper — clears all sessions. */
export function clearAllDashboardChartViewSessions(): void {
  sessions.clear();
  compareSelections.clear();
}
