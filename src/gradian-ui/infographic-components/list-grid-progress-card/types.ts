import type { InfographicSequenceItemsConfig } from '../shared/parse-sequence-items-config.util';

export const INFOGRAPHIC_LIST_GRID_PROGRESS_CARD_ID =
  'infographic-list-grid-progress-card' as const;

export type InfographicListGridProgressCardConfig = InfographicSequenceItemsConfig;

export type InfographicListGridProgressCardProps = {
  config: InfographicListGridProgressCardConfig;
  className?: string;
};
