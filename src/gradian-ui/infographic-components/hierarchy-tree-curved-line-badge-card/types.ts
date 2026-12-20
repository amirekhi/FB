import type { InfographicHierarchyMindmapConfig } from '../shared/parse-hierarchy-mindmap-config.util';

export const INFOGRAPHIC_HIERARCHY_TREE_CURVED_LINE_BADGE_CARD_ID =
  'infographic-hierarchy-tree-curved-line-badge-card' as const;

export type InfographicHierarchyTreeCurvedLineBadgeCardConfig =
  InfographicHierarchyMindmapConfig;

export type InfographicHierarchyTreeCurvedLineBadgeCardProps = {
  config: InfographicHierarchyTreeCurvedLineBadgeCardConfig;
  className?: string;
};
