import type { InfographicSequenceItemsConfig } from '../shared/parse-sequence-items-config.util';

export const INFOGRAPHIC_SEQUENCE_CIRCLE_ARROWS_INDEXED_CARD_ID =
  'infographic-sequence-circle-arrows-indexed-card' as const;

export type InfographicSequenceCircleArrowsIndexedCardConfig =
  InfographicSequenceItemsConfig;

export type InfographicSequenceCircleArrowsIndexedCardProps = {
  config: InfographicSequenceCircleArrowsIndexedCardConfig;
  className?: string;
};
