import type { InfographicSequenceItemsConfig } from '../shared/parse-sequence-items-config.util';

export const INFOGRAPHIC_SEQUENCE_ROADMAP_VERTICAL_PILL_BADGE_ID =
  'infographic-sequence-roadmap-vertical-pill-badge' as const;

export type InfographicSequenceRoadmapVerticalPillBadgeConfig =
  InfographicSequenceItemsConfig;

export type InfographicSequenceRoadmapVerticalPillBadgeProps = {
  config: InfographicSequenceRoadmapVerticalPillBadgeConfig;
  className?: string;
};
