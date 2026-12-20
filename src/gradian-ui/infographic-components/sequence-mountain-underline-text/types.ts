import type { InfographicSequenceItemsConfig } from '../shared/parse-sequence-items-config.util';

export const INFOGRAPHIC_SEQUENCE_MOUNTAIN_UNDERLINE_TEXT_ID =
  'infographic-sequence-mountain-underline-text' as const;

export type InfographicSequenceMountainUnderlineTextConfig =
  InfographicSequenceItemsConfig;

export type InfographicSequenceMountainUnderlineTextProps = {
  config: InfographicSequenceMountainUnderlineTextConfig;
  className?: string;
};
