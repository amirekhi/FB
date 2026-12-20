import type { InfographicSequenceItemsConfig } from '../shared/parse-sequence-items-config.util';

export const INFOGRAPHIC_SEQUENCE_COLOR_SNAKE_STEPS_HORIZONTAL_ICON_LINE_ID =
  'infographic-sequence-color-snake-steps-horizontal-icon-line' as const;

export type InfographicSequenceColorSnakeStepsHorizontalIconLineConfig =
  InfographicSequenceItemsConfig;

export type InfographicSequenceColorSnakeStepsHorizontalIconLineProps = {
  config: InfographicSequenceColorSnakeStepsHorizontalIconLineConfig;
  className?: string;
};
