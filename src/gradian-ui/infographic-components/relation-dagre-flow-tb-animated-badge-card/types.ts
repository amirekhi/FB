import type {
  InfographicComponentBaseConfig,
  InfographicFlowNode,
  InfographicFlowRelation,
} from '../shared/types';

export const INFOGRAPHIC_RELATION_DAGRE_FLOW_TB_ANIMATED_BADGE_CARD_ID =
  'infographic-relation-dagre-flow-tb-animated-badge-card' as const;

export type InfographicRelationDagreFlowTbAnimatedBadgeCardConfig =
  InfographicComponentBaseConfig & {
    nodes: InfographicFlowNode[];
    relations: InfographicFlowRelation[];
  };

export type InfographicRelationDagreFlowTbAnimatedBadgeCardProps = {
  config: InfographicRelationDagreFlowTbAnimatedBadgeCardConfig;
  className?: string;
};
