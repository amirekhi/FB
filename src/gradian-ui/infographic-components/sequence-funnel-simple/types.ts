import type { InfographicSequenceItemsConfig } from '../shared/parse-sequence-items-config.util';

export const INFOGRAPHIC_SEQUENCE_FUNNEL_SIMPLE_ID =
  'infographic-sequence-funnel-simple' as const;

export type InfographicSequenceFunnelSimpleConfig = InfographicSequenceItemsConfig;

export type InfographicSequenceFunnelSimpleProps = {
  config: InfographicSequenceFunnelSimpleConfig;
  className?: string;
};
