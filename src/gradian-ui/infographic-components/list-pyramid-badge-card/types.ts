import type { InfographicSequenceItemsConfig } from '../shared/parse-sequence-items-config.util';

export const INFOGRAPHIC_LIST_PYRAMID_BADGE_CARD_ID =
  'infographic-list-pyramid-badge-card' as const;

export type InfographicListPyramidBadgeCardConfig = InfographicSequenceItemsConfig;

export type InfographicListPyramidBadgeCardProps = {
  config: InfographicListPyramidBadgeCardConfig;
  className?: string;
};
