/**
 * Platform semantic model types — central registry for dashboard data contracts.
 * See data/all-data-models.json
 */

/**
 * Same shape as dashboard `LocalizedLabel` and form translation arrays:
 * `[{ "en": "..." }, { "fa": "..." }]`. Resolve with `resolveFromTranslationsArray`.
 */
export type SemanticLocalizedLabel = Array<Record<string, string>>;

export type SemanticColumnDataType =
  | 'string'
  | 'number'
  | 'boolean'
  | 'date'
  | 'datetime'
  | 'time'
  | 'json'
  | 'array';

export type SemanticColumnFormat =
  | 'text'
  | 'wholeNumber'
  | 'decimalNumber'
  | 'percentage'
  | 'currency'
  | 'date'
  | 'datetime'
  | 'duration';

export type SemanticColumnVisibility = 'visible' | 'hidden' | 'metadataOnly';

export type SemanticAggregation =
  | 'sum'
  | 'avg'
  | 'min'
  | 'max'
  | 'count'
  | 'distinctCount'
  | 'first'
  | 'last'
  | 'none'
  | 'stdev'
  /** Relation calculations only: join field values as comma-separated plain strings. */
  | 'commaSeparated';

export interface SemanticColumnDef {
  id: string;
  /** Human title; optional when `label` provides display strings. */
  name?: string;
  sourceName?: string;
  dataType: SemanticColumnDataType;
  format?: SemanticColumnFormat;
  decimalPoints?: number;
  nullable?: boolean;
  isKey?: boolean;
  isForeignKey?: boolean;
  isMeasure?: boolean;
  isDimension?: boolean;
  defaultAggregation?: SemanticAggregation;
  label?: SemanticLocalizedLabel;
  description?: SemanticLocalizedLabel;
  visibility?: SemanticColumnVisibility;
  filterable?: boolean;
  sortable?: boolean;
  searchable?: boolean;
}

export type RelationshipCardinality = 'oneToOne' | 'oneToMany' | 'manyToOne' | 'manyToMany';

export type CrossFilterBehavior = 'both' | 'single' | 'none';

/** Same-source table relationship (star schema / modeling). */
export interface SemanticTableRelationshipDef {
  kind: 'table';
  id: string;
  name?: string;
  fromTableId: string;
  toTableId: string;
  fromColumnId: string;
  toColumnId: string;
  cardinality: RelationshipCardinality;
  crossFilter: CrossFilterBehavior;
}

export type CrossSourceRelationDirection = 'oneWay' | 'both';

/** Join keys between logical data sources (Power BI–style). */
export interface SemanticCrossSourceRelationDef {
  kind: 'crossSource';
  id: string;
  name?: string;
  fromDataSourceId: string;
  fromColumnId: string;
  toDataSourceId: string;
  toColumnId: string;
  relationType: RelationshipCardinality;
  direction: CrossSourceRelationDirection;
}

export type SemanticRelationshipEntry = SemanticTableRelationshipDef | SemanticCrossSourceRelationDef;

/** @deprecated Use {@link SemanticTableRelationshipDef} with `kind: 'table'`. */
export type SemanticRelationshipDef = SemanticTableRelationshipDef;

/** Safe transform DSL — no arbitrary eval */
export type SemanticTransformOp =
  | { op: 'identity' }
  | { op: 'toNumber' }
  | { op: 'parseDate' }
  | { op: 'jsonParse' }
  | { op: 'lookup'; table: Record<string, string | number | boolean> };

export interface SemanticFieldMapping {
  sourceField: string;
  columnId: string;
  transform?: SemanticTransformOp;
}

/** Build rows from root payload keys that map to `{ value, previousValue }` KPI shapes */
export interface TableMappingKpiBatch {
  kind: 'kpiBatch';
  tableId: string;
  metricKeyColumnId: string;
  valueColumnId: string;
  previousValueColumnId: string;
  /** Top-level keys on unified payload (e.g. headcountTotal) */
  sourceKeys: string[];
}

export interface TableMappingArrayPassthrough {
  kind: 'arrayPassthrough';
  tableId: string;
  /** Dot path from unified payload root, must resolve to an array */
  payloadPath: string;
  /** Map raw API field names to semantic column ids (e.g. value → keyResultProgress). */
  columnAliases?: Array<{ sourceField: string; columnId: string }>;
}

export type SemanticTableMapping = TableMappingKpiBatch | TableMappingArrayPassthrough;

export type SemanticChartPresentation =
  | 'chartDataset'
  | 'indicatorPair'
  | 'heatmapRows'
  | 'leaderboard'
  | 'graph'
  | 'sankey'
  | 'network'
  | 'tree'
  | 'textSyntax';

/**
 * Declarative slice from unified payload — avoids duplicating one table per chart in JSON.
 */
export interface SemanticChartSliceDef {
  id: string;
  payloadPath: string;
  presentation: SemanticChartPresentation;
  /** When omitted, uses the first entry in `dataSources`. */
  dataSourceId?: string;
}

export interface SemanticDataSourceDef {
  id: string;
  name?: string;
  label?: SemanticLocalizedLabel;
  dataSourceUrl: string;
  /** Column metadata for authoring / labels (may mirror table columns). */
  columns: SemanticColumnDef[];
  /**
   * Top-level key on the unified API payload for this source (e.g. `keyResultsProgressTrend`).
   * Resolves to an array or to `{ data: array }`. When set, row materialization can skip a `tables[]` entry
   * unless an explicit table with `mapping` exists for the same `dataSourceId`.
   */
  chartKey?: string;
}

export interface SemanticTableDef {
  id: string;
  name: string;
  description?: string;
  /** Which logical API payload feeds this table. */
  dataSourceId: string;
  columns: SemanticColumnDef[];
  mapping?: SemanticTableMapping;
}

export type SemanticFilterPredicateOp = 'eq' | 'neq' | 'in' | 'gt' | 'gte' | 'lt' | 'lte' | 'contains';

export interface SemanticFilterPredicate {
  id?: string;
  tableId: string;
  columnId: string;
  op: SemanticFilterPredicateOp;
  values: Array<string | number | boolean | null>;
}

export interface SemanticModelMetadata {
  tags?: string[];
  owner?: string;
  localeDefault?: string;
  refresh?: {
    mode: 'manual' | 'interval';
    seconds?: number;
  };
}

export interface SemanticModelGraphLayout {
  nodes: Array<Record<string, unknown>>;
  edges: Array<Record<string, unknown>>;
}

export interface SemanticDataModel {
  id: string;
  name: string;
  version: string;
  route: string;
  datasourceUlid?: string;
  /** One or more API roots; orchestrator fetches each distinct URL. */
  dataSources: SemanticDataSourceDef[];
  /** Explicit star-schema tables; omit when empty (implicit rowsets come from `dataSources[].chartKey` only). */
  tables?: SemanticTableDef[];
  /**
   * Optional per-model overrides for slice path/presentation. **Most models omit this**; `resolveChartSlice`
   * then builds a default slice from the dashboard’s slice id (`chartSliceId` / `chartKey`).
   */
  chartSlices?: SemanticChartSliceDef[];
  /** Table–table and cross-source join definitions. */
  relationships: SemanticRelationshipEntry[];
  defaultFilters?: SemanticFilterPredicate[];
  securityFilters?: SemanticFilterPredicate[];
  metadata?: SemanticModelMetadata;
  graph?: SemanticModelGraphLayout;
}

export type AllDataModelsFile = SemanticDataModel[];
