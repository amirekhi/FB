import type { InfographicHierarchyMindmapConfig } from '../shared/parse-hierarchy-mindmap-config.util';

export const INFOGRAPHIC_HIERARCHY_MINDMAP_BRANCH_GRADIENT_CIRCLE_PROGRESS_ID =
  'infographic-hierarchy-mindmap-branch-gradient-circle-progress' as const;

export type InfographicHierarchyMindmapBranchGradientCircleProgressConfig =
  InfographicHierarchyMindmapConfig;

export type InfographicHierarchyMindmapBranchGradientCircleProgressProps = {
  config: InfographicHierarchyMindmapBranchGradientCircleProgressConfig;
  className?: string;
};
