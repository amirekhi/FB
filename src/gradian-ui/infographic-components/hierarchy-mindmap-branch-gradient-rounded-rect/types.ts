import type { InfographicHierarchyMindmapConfig } from '../shared/parse-hierarchy-mindmap-config.util';

export const INFOGRAPHIC_HIERARCHY_MINDMAP_BRANCH_GRADIENT_ROUNDED_RECT_ID =
  'infographic-hierarchy-mindmap-branch-gradient-rounded-rect' as const;

export type InfographicHierarchyMindmapBranchGradientRoundedRectConfig =
  InfographicHierarchyMindmapConfig;

export type InfographicHierarchyMindmapBranchGradientRoundedRectProps = {
  config: InfographicHierarchyMindmapBranchGradientRoundedRectConfig;
  className?: string;
};
