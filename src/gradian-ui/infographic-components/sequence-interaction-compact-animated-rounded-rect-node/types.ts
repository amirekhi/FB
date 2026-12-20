import type {
  InfographicComponentBaseConfig,
  InfographicFlowRelation,
  InfographicInteractionLane,
} from '../shared/types';

export const INFOGRAPHIC_SEQUENCE_INTERACTION_COMPACT_ANIMATED_ROUNDED_RECT_NODE_ID =
  'infographic-sequence-interaction-compact-animated-rounded-rect-node' as const;

export type InfographicSequenceInteractionCompactAnimatedRoundedRectNodeConfig =
  InfographicComponentBaseConfig & {
    sequences: InfographicInteractionLane[];
    relations: InfographicFlowRelation[];
  };

export type InfographicSequenceInteractionCompactAnimatedRoundedRectNodeProps = {
  config: InfographicSequenceInteractionCompactAnimatedRoundedRectNodeConfig;
  className?: string;
};
