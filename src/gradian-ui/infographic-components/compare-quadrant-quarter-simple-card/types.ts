import type {
  InfographicCompareItem,
  InfographicComponentBaseConfig,
} from '../shared/types';

export const INFOGRAPHIC_COMPARE_QUADRANT_QUARTER_SIMPLE_CARD_ID =
  'infographic-compare-quadrant-quarter-simple-card' as const;

export type InfographicCompareQuadrantQuarterSimpleCardConfig =
  InfographicComponentBaseConfig & {
    compares: InfographicCompareItem[];
  };

export type InfographicCompareQuadrantQuarterSimpleCardProps = {
  config: InfographicCompareQuadrantQuarterSimpleCardConfig;
  className?: string;
};
