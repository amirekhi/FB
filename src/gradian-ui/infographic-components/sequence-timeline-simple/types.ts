import type { InfographicSequenceItemsConfig } from '../shared/parse-sequence-items-config.util';

export const INFOGRAPHIC_SEQUENCE_TIMELINE_SIMPLE_ID =
  'infographic-sequence-timeline-simple' as const;

export type InfographicSequenceTimelineSimpleConfig = InfographicSequenceItemsConfig;

export type InfographicSequenceTimelineSimpleProps = {
  config: InfographicSequenceTimelineSimpleConfig;
  className?: string;
};
