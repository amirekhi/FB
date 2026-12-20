'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLatestRef } from '@/gradian-ui/shared/hooks/use-latest-ref';
import {
  enrichChartRequirementFromTile,
  fetchChartDatasetForRefresh,
  fetchChartDatasets,
  type ChartDataRequirement,
} from '@/gradian-ui/data-display/utils/chart-data-fetch-utils';
import type { DashboardComponentConfig, DashboardKpiConfig } from '@/gradian-ui/data-display/types/dashboard-schema';
import { isDashboardKpiRowComponentType } from '@/gradian-ui/analytics/charts/shared/utils/chart-layout-utils';
import { componentHasStaticInsight } from './insight-tile-utils';

export type DashboardTileDataSource = {
  dataSourceUrl: string;
  kpis?: DashboardKpiConfig[];
  components?: DashboardComponentConfig[];
  /** Context id for refresh API (deck id or dashboard id). */
  contextId?: string;
  enabled?: boolean;
  /** Prefetched payloads keyed by effective base data-source URL. */
  prefetchedByBaseUrl?: Record<string, Record<string, unknown>>;
  /** Seed already-loaded tile datasets (e.g. from live dashboard viewer). */
  initialChartDataByRequirementId?: Record<string, unknown>;
}

export function buildRequirementsFromTiles(
  kpis: DashboardKpiConfig[] = [],
  components: DashboardComponentConfig[] = [],
  dashboardDataSourceUrl?: string
): ChartDataRequirement[] {
  const requirements: ChartDataRequirement[] = [];
  const enrichOpts = dashboardDataSourceUrl?.trim()
    ? { dashboardDataSourceUrl: dashboardDataSourceUrl.trim() }
    : undefined;
  for (const kpi of kpis) {
    if (!isDashboardKpiRowComponentType(kpi.componentType) || !kpi.chartKey) continue;
    const base: ChartDataRequirement = {
      requirementId: kpi.chartKey,
      chartKey: kpi.chartKey,
      tileId: kpi.id,
      dataSourceUrl: kpi.dataSourceUrl,
    };
    requirements.push(enrichChartRequirementFromTile(base, { kind: 'kpi', kpi }, enrichOpts));
  }
  for (const component of components) {
    if (component.componentType === 'insight' && componentHasStaticInsight(component)) {
      continue;
    }
    const requirementId = component.chartKey ?? component.id;
    if (!requirementId) continue;
    const base: ChartDataRequirement = {
      requirementId,
      chartKey: component.chartKey,
      tileId: component.id,
      dataSourceUrl: component.dataSourceUrl,
    };
    requirements.push(
      enrichChartRequirementFromTile(base, { kind: 'component', component }, enrichOpts)
    );
  }
  return requirements;
}

export function useDashboardTileData({
  dataSourceUrl,
  kpis = [],
  components = [],
  contextId = 'presentation',
  enabled = true,
  prefetchedByBaseUrl,
  initialChartDataByRequirementId,
}: DashboardTileDataSource) {
  const [chartDataByRequirementId, setChartDataByRequirementId] = useState<Record<string, unknown>>(
    () => ({ ...(initialChartDataByRequirementId ?? {}) })
  );
  const [loadingRequirementIds, setLoadingRequirementIds] = useState<Record<string, boolean>>({});
  const [refreshNonceByRequirementId, setRefreshNonceByRequirementId] = useState<Record<string, number>>({});
  const [error, setError] = useState<string | null>(null);

  const chartDataRef = useRef(chartDataByRequirementId);
  const loadingRef = useRef(loadingRequirementIds);
  const prefetchedByBaseUrlRef = useLatestRef(prefetchedByBaseUrl);

  useEffect(() => {
    if (!initialChartDataByRequirementId) return;
    setChartDataByRequirementId((prev) => {
      let changed = false;
      const next = { ...prev };
      for (const [key, value] of Object.entries(initialChartDataByRequirementId)) {
        if (next[key] === undefined && value !== undefined) {
          next[key] = value;
          changed = true;
        }
      }
      return changed ? next : prev;
    });
  }, [initialChartDataByRequirementId]);

  useEffect(() => {
    chartDataRef.current = chartDataByRequirementId;
  }, [chartDataByRequirementId]);

  useEffect(() => {
    loadingRef.current = loadingRequirementIds;
  }, [loadingRequirementIds]);

  const requirements = useMemo(
    () => buildRequirementsFromTiles(kpis, components, dataSourceUrl),
    [kpis, components, dataSourceUrl]
  );

  const requirementKey = useMemo(
    () => requirements.map((r) => r.requirementId).join(','),
    [requirements]
  );

  useEffect(() => {
    if (!enabled || !dataSourceUrl?.trim() || requirements.length === 0) return;

    let cancelled = false;

    const load = async () => {
      const toLoad = requirements.filter((r) => {
        const id = r.requirementId;
        return chartDataRef.current[id] === undefined && loadingRef.current[id] !== true;
      });
      if (toLoad.length === 0) return;

      const ids = toLoad.map((r) => r.requirementId);
      setLoadingRequirementIds((prev) => {
        const next = { ...prev };
        ids.forEach((id) => {
          next[id] = true;
        });
        return next;
      });

      try {
        const dataMap = await fetchChartDatasets({
          dashboardDataSourceUrl: dataSourceUrl,
          requirements: toLoad,
          callerName: 'useDashboardTileData',
          prefetchedByBaseUrl: prefetchedByBaseUrlRef.current,
        });
        if (cancelled) return;
        setChartDataByRequirementId((prev) => ({ ...prev, ...dataMap }));
      } catch (e) {
        if (!cancelled) {
          setError(e instanceof Error ? e.message : String(e));
        }
      } finally {
        if (cancelled) return;
        setLoadingRequirementIds((prev) => {
          const next = { ...prev };
          ids.forEach((id) => {
            delete next[id];
          });
          return next;
        });
      }
    };

    void load();
    return () => {
      cancelled = true;
    };
  }, [enabled, dataSourceUrl, requirementKey, requirements]);

  const refreshRequirement = useCallback(
    async (req: ChartDataRequirement, options?: { optimisticClear?: boolean }) => {
      const requirementId = req.requirementId;
      if (!requirementId || !dataSourceUrl?.trim()) return;
      const optimisticClear = options?.optimisticClear ?? true;

      const kpiMatch = kpis.find((k) => k.id === req.tileId || k.chartKey === requirementId);
      const componentMatch = components.find(
        (c) => c.id === req.tileId || (c.chartKey ?? c.id) === requirementId
      );
      const enrichOpts = { dashboardDataSourceUrl: dataSourceUrl };
      const enriched = kpiMatch
        ? enrichChartRequirementFromTile(req, { kind: 'kpi', kpi: kpiMatch }, enrichOpts)
        : componentMatch
          ? enrichChartRequirementFromTile(req, { kind: 'component', component: componentMatch }, enrichOpts)
          : req;

      if (optimisticClear) {
        setChartDataByRequirementId((prev) => {
          const next = { ...prev };
          delete next[requirementId];
          return next;
        });
      }

      setLoadingRequirementIds((prev) => ({ ...prev, [requirementId]: true }));

      try {
        const dataMap = await fetchChartDatasetForRefresh({
          dashboardDataSourceUrl: dataSourceUrl,
          requirement: enriched,
          dashboardId: contextId,
          tileId: enriched.tileId,
          callerName: 'useDashboardTileData(refresh)',
        });
        setChartDataByRequirementId((prev) => ({ ...prev, ...dataMap }));
        setRefreshNonceByRequirementId((prev) => ({
          ...prev,
          [requirementId]: (prev[requirementId] ?? 0) + 1,
        }));
      } catch (e) {
        setError(e instanceof Error ? e.message : String(e));
      } finally {
        setLoadingRequirementIds((prev) => {
          const next = { ...prev };
          delete next[requirementId];
          return next;
        });
      }
    },
    [components, contextId, dataSourceUrl, kpis]
  );

  return {
    chartDataByRequirementId,
    loadingRequirementIds,
    refreshNonceByRequirementId,
    refreshRequirement,
    error,
    requirements,
  };
}
