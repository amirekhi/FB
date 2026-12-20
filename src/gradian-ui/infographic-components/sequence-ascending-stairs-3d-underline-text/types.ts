import type { InfographicSequenceItemsConfig } from '../shared/parse-sequence-items-config.util';

export const INFOGRAPHIC_SEQUENCE_ASCENDING_STAIRS_3D_UNDERLINE_TEXT_ID =
  'infographic-sequence-ascending-stairs-3d-underline-text' as const;

export type InfographicSequenceAscendingStairs3dUnderlineTextConfig =
  InfographicSequenceItemsConfig;

export type InfographicSequenceAscendingStairs3dUnderlineTextProps = {
  config: InfographicSequenceAscendingStairs3dUnderlineTextConfig;
  className?: string;
};
