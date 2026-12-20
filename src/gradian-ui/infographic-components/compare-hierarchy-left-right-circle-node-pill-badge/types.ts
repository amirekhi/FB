import type {
  InfographicCompareColumn,
  InfographicComponentBaseConfig,
} from '../shared/types';

export const INFOGRAPHIC_COMPARE_HIERARCHY_LEFT_RIGHT_CIRCLE_NODE_PILL_BADGE_ID =
  'infographic-compare-hierarchy-left-right-circle-node-pill-badge' as const;

export type InfographicCompareHierarchyLeftRightCircleNodePillBadgeConfig =
  InfographicComponentBaseConfig & {
    compares: InfographicCompareColumn[];
  };

export type InfographicCompareHierarchyLeftRightCircleNodePillBadgeProps = {
  config: InfographicCompareHierarchyLeftRightCircleNodePillBadgeConfig;
  className?: string;
};
