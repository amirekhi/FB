/** Shared contracts for React infographic components (AntV-inspired, component-based). */

export type InfographicListItem = {
  label: string;
  desc?: string;
  /** Explicit step number text (defaults to 01, 02, …). */
  value?: string;
  icon?: string;
  color?: string;
};

/** Chart series row (`values` in AntV DSL). */
export type InfographicValueItem = {
  label: string;
  value: number;
  desc?: string;
  icon?: string;
  color?: string;
};

export type InfographicCompareChild = {
  label: string;
  desc?: string;
};

export type InfographicCompareColumn = {
  label: string;
  desc?: string;
  children: InfographicCompareChild[];
  color?: string;
};

/** Flat compare cards (e.g. risk quadrant). */
export type InfographicCompareItem = {
  label: string;
  desc?: string;
  icon?: string;
  color?: string;
};

/** Nested hierarchy / mindmap node (`root` in AntV DSL). */
export type InfographicHierarchyNode = {
  label: string;
  value?: number;
  desc?: string;
  icon?: string;
  color?: string;
  children: InfographicHierarchyNode[];
};

/** Sequence / strengths row (`sequences` or enriched `lists`). */
export type InfographicSequenceItem = {
  label: string;
  desc?: string;
  value?: number;
  time?: string;
  icon?: string;
  color?: string;
};

/** Flow / DAG node (`nodes` in AntV DSL). */
export type InfographicFlowNode = {
  id: string;
  label: string;
  desc?: string;
  icon?: string;
  color?: string;
};

export type InfographicFlowRelation = {
  from: string;
  to: string;
  label?: string;
  bidirectional?: boolean;
};

/** Interaction lane (e.g. Client / Server) with ordered state children. */
export type InfographicInteractionState = {
  id: string;
  label: string;
  icon?: string;
  step?: number;
};

export type InfographicInteractionLane = {
  label: string;
  icon?: string;
  color?: string;
  children: InfographicInteractionState[];
};

export type InfographicComponentBaseConfig = {
  componentType: string;
  title?: string;
  desc?: string;
};

export type InfographicParseResult<T> = {
  config?: T;
  errors: string[];
};
