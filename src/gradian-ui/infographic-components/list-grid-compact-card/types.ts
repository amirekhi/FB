import type { InfographicSequenceItemsConfig } from '../shared/parse-sequence-items-config.util';

export const INFOGRAPHIC_LIST_GRID_COMPACT_CARD_ID =
  'infographic-list-grid-compact-card' as const;

export type InfographicListGridCompactCardConfig = InfographicSequenceItemsConfig;

export type InfographicListGridCompactCardProps = {
  config: InfographicListGridCompactCardConfig;
  className?: string;
};
