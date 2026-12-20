import type { InfographicHierarchyMindmapConfig } from '../shared/parse-hierarchy-mindmap-config.util';

export const INFOGRAPHIC_HIERARCHY_TREE_LR_CURVED_LINE_CAPSULE_ITEM_ID =
  'infographic-hierarchy-tree-lr-curved-line-capsule-item' as const;

export type InfographicHierarchyTreeLrCurvedLineCapsuleItemConfig =
  InfographicHierarchyMindmapConfig;

export type InfographicHierarchyTreeLrCurvedLineCapsuleItemProps = {
  config: InfographicHierarchyTreeLrCurvedLineCapsuleItemConfig;
  className?: string;
};
