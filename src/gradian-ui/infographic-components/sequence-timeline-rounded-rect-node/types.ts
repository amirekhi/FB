import type { InfographicSequenceItemsConfig } from '../shared/parse-sequence-items-config.util';

export const INFOGRAPHIC_SEQUENCE_TIMELINE_ROUNDED_RECT_NODE_ID =
  'infographic-sequence-timeline-rounded-rect-node' as const;

export type InfographicSequenceTimelineRoundedRectNodeConfig =
  InfographicSequenceItemsConfig;

export type InfographicSequenceTimelineRoundedRectNodeProps = {
  config: InfographicSequenceTimelineRoundedRectNodeConfig;
  className?: string;
};
