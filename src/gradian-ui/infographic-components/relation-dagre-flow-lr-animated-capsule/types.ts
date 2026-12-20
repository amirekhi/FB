import type {
  InfographicComponentBaseConfig,
  InfographicFlowNode,
  InfographicFlowRelation,
} from '../shared/types';

export const INFOGRAPHIC_RELATION_DAGRE_FLOW_LR_ANIMATED_CAPSULE_ID =
  'infographic-relation-dagre-flow-lr-animated-capsule' as const;

export type InfographicRelationDagreFlowLrAnimatedCapsuleConfig =
  InfographicComponentBaseConfig & {
    nodes: InfographicFlowNode[];
    relations: InfographicFlowRelation[];
  };

export type InfographicRelationDagreFlowLrAnimatedCapsuleProps = {
  config: InfographicRelationDagreFlowLrAnimatedCapsuleConfig;
  className?: string;
};
