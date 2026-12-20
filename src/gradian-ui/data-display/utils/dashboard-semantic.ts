import {
  isAxisColumnMapping,
  isGraphColumnMapping,
  type DashboardColumnMapping,
  type DashboardComponentConfig,
  type DashboardKpiConfig,
  type DashboardSchema,
  type DashboardSemanticBinding,
  type LocalizedLabel,
} from '@/gradian-ui/data-display/types/dashboard-schema';
import type { SemanticDataModel } from '@/gradian-ui/analytics/semantic-model/types/semantic-data-model';
import { getEffectiveSemanticTables } from '@/gradian-ui/analytics/semantic-model/mapping/build-model-tables';
import { collectGraphMappingColumnIds } from '@/gradian-ui/analytics/semantic-model/join/graph-column-mapping-materialize';

export type SemanticModelDashboardUsageKind = 'modelRefs' | 'kpiBinding' | 'componentBinding';

export type SemanticModelDashboardUsage = {
  id: string;
  title: LocalizedLabel;
  usageKinds: SemanticModelDashboardUsageKind[];
};

/**
 * Dashboards that reference a semantic model via modelRefs and/or per-visual semanticBinding.
 */
export function listDashboardsUsingSemanticModel(
  modelId: string,
  dashboards: DashboardSchema[]
): SemanticModelDashboardUsage[] {
  const mid = modelId.trim();
  if (!mid) return [];

  const out: SemanticModelDashboardUsage[] = [];

  for (const d of dashboards) {
    const kinds = new Set<SemanticModelDashboardUsageKind>();
    if (d.modelRefs?.some((r) => String(r).trim() === mid)) {
      kinds.add('modelRefs');
    }
    for (const k of d.kpis ?? []) {
      if (k.semanticBinding?.semanticModelId?.trim() === mid) {
        kinds.add('kpiBinding');
      }
    }
    for (const tab of d.tabs ?? []) {
      for (const c of tab.components) {
        if (c.semanticBinding?.semanticModelId?.trim() === mid) {
          kinds.add('componentBinding');
        }
      }
    }
    if (kinds.size > 0) {
      out.push({
        id: d.id,
        title: d.title,
        usageKinds: Array.from(kinds).sort(),
      });
    }
  }

  return out.sort((a, b) => a.id.localeCompare(b.id));
}

export function dashboardUsesSemanticLayer(schema: DashboardSchema): boolean {
  if (schema.modelRefs && schema.modelRefs.length > 0) return true;
  for (const k of schema.kpis ?? []) {
    if (k.semanticBinding?.semanticModelId) return true;
  }
  for (const tab of schema.tabs ?? []) {
    for (const c of tab.components) {
      if (c.semanticBinding?.semanticModelId) return true;
    }
  }
  return false;
}

export function collectSemanticModelIds(schema: DashboardSchema): string[] {
  const s = new Set<string>();
  for (const id of schema.modelRefs ?? []) {
    if (id.trim()) s.add(id.trim());
  }
  for (const k of schema.kpis ?? []) {
    const m = k.semanticBinding?.semanticModelId?.trim();
    if (m) s.add(m);
  }
  for (const tab of schema.tabs ?? []) {
    for (const c of tab.components) {
      const m = c.semanticBinding?.semanticModelId?.trim();
      if (m) s.add(m);
    }
  }
  return Array.from(s);
}

export function inferSemanticModelIdFromBindingOrModelRefs(
  schema: DashboardSchema,
  binding?: { semanticModelId?: string } | null
): string | undefined {
  const explicit = binding?.semanticModelId?.trim();
  if (explicit) return explicit;
  const refs = (schema.modelRefs ?? []).map((r) => String(r).trim()).filter(Boolean);
  return refs.length === 1 ? refs[0] : undefined;
}

/** True when a tile should use the semantic fetch path (explicit binding + loaded model). */
export function isSemanticModelResolvable(
  schema: DashboardSchema,
  binding: { semanticModelId?: string } | null | undefined,
  modelsById: Map<string, SemanticDataModel> | null | undefined
): boolean {
  if (!binding) return false;
  const modelId = inferSemanticModelIdFromBindingOrModelRefs(schema, binding);
  return Boolean(modelId && modelsById?.has(modelId));
}

export function resolveKpiSemanticMetricKey(kpi: DashboardKpiConfig, binding?: DashboardSemanticBinding): string {
  return (binding?.kpiMetricKey ?? kpi.chartKey).trim();
}

/** Unified KPI payload: first data source without a `chartKey` slice (full JSON), else first source. */
export function pickKpiUnifiedPayloadDatasourceId(model: SemanticDataModel): string | undefined {
  const noSlice = model.dataSources.find((d) => !d.chartKey?.trim());
  return noSlice?.id ?? model.dataSources[0]?.id;
}

/**
 * Which `dataSources[].id` holds the payload for this slice id (matches `chartKey` on a source, or explicit
 * `chartSlices[].dataSourceId`, else unified source without `chartKey`).
 */
export function resolveSemanticSliceDataSourceId(model: SemanticDataModel, sliceId: string): string | undefined {
  const trimmed = sliceId.trim();
  if (!trimmed) return undefined;
  const explicit = model.chartSlices?.find((s) => s.id === trimmed);
  if (explicit?.dataSourceId) return explicit.dataSourceId;
  const byChartKey = model.dataSources.find((d) => d.chartKey?.trim() === trimmed);
  if (byChartKey) return byChartKey.id;
  return model.dataSources.find((d) => !d.chartKey?.trim())?.id ?? model.dataSources[0]?.id;
}

export function resolveComponentSemanticSliceId(
  component: DashboardComponentConfig,
  requirementId: string,
  binding?: DashboardSemanticBinding
): string {
  return (binding?.chartSliceId ?? component.chartKey ?? requirementId).trim();
}

/**
 * Resolves dashboard-level `columnAliases` / `columnAliasesByDataSourceId` to a per–data-source-id map
 * for {@link buildAllTableRowsets} (implicit `chartKey` rows).
 */
export function resolveColumnAliasesForSemanticComponent(
  model: SemanticDataModel,
  component: DashboardComponentConfig,
  opts: {
    columnMapping?: DashboardColumnMapping | null;
    sliceId?: string;
  }
): Record<string, Array<{ sourceField: string; columnId: string }>> | undefined {
  const byDs = component.columnAliasesByDataSourceId;
  if (byDs && Object.keys(byDs).length > 0) {
    return byDs;
  }
  const flat = component.columnAliases;
  if (!flat?.length) return undefined;

  if (isAxisColumnMapping(opts.columnMapping)) {
    const cm = opts.columnMapping;
    const toColId = (e: string | { columnId: string }): string => (typeof e === 'string' ? e.trim() : e.columnId.trim());
    const valueIds = (cm.value ?? []).map(toColId).filter(Boolean);
    const primarySet = new Set(valueIds);
    const secondaryIds = (cm.secondary ?? [])
      .map(toColId)
      .filter(Boolean)
      .filter((id) => !primarySet.has(id));
    const seriesIds = (cm.series ?? []).map(toColId).filter(Boolean);
    const measureCols = new Set([...valueIds, ...secondaryIds, ...seriesIds]);
    let tables = getEffectiveSemanticTables(model).filter((t) =>
      t.columns.some((c) => measureCols.has(c.id))
    );
    if (tables.length === 0) {
      const categoryIds = (cm.category ?? []).map(toColId).filter(Boolean);
      const needed = new Set([...categoryIds, ...valueIds, ...secondaryIds, ...seriesIds]);
      tables = getEffectiveSemanticTables(model).filter((t) =>
        t.columns.some((c) => needed.has(c.id))
      );
    }
    const dsIds = [...new Set(tables.map((t) => t.dataSourceId))];
    if (dsIds.length === 1) {
      return { [dsIds[0]!]: flat };
    }
    return undefined;
  }

  if (isGraphColumnMapping(opts.columnMapping)) {
    const needed = new Set(collectGraphMappingColumnIds(opts.columnMapping));
    if (needed.size === 0) return undefined;
    const tables = getEffectiveSemanticTables(model).filter((t) => t.columns.some((c) => needed.has(c.id)));
    const dsIds = [...new Set(tables.map((t) => t.dataSourceId))];
    if (dsIds.length === 1) {
      return { [dsIds[0]!]: flat };
    }
    return undefined;
  }

  if (opts.sliceId) {
    const dsId = resolveSemanticSliceDataSourceId(model, opts.sliceId);
    if (dsId) return { [dsId]: flat };
  }

  const tables = getEffectiveSemanticTables(model);
  const dsIds = [...new Set(tables.map((t) => t.dataSourceId))];
  if (dsIds.length === 1) {
    return { [dsIds[0]!]: flat };
  }
  return undefined;
}
