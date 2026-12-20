import type { InfographicSequenceItemsConfig } from '../shared/parse-sequence-items-config.util';

export const INFOGRAPHIC_SEQUENCE_PYRAMID_SIMPLE_ID =
  'infographic-sequence-pyramid-simple' as const;

export type InfographicSequencePyramidSimpleConfig = InfographicSequenceItemsConfig;

export type InfographicSequencePyramidSimpleProps = {
  config: InfographicSequencePyramidSimpleConfig;
  className?: string;
};
