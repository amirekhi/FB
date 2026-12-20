import type { InfographicHierarchyMindmapConfig } from '../shared/parse-hierarchy-mindmap-config.util';

export const INFOGRAPHIC_HIERARCHY_STRUCTURE_ID =
  'infographic-hierarchy-structure' as const;

export type InfographicHierarchyStructureConfig = InfographicHierarchyMindmapConfig;

export type InfographicHierarchyStructureProps = {
  config: InfographicHierarchyStructureConfig;
  className?: string;
};
