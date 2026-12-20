import type {
  InfographicCompareColumn,
  InfographicComponentBaseConfig,
} from '../shared/types';

export const INFOGRAPHIC_COMPARE_SWOT_ID = 'infographic-compare-swot' as const;

export type InfographicCompareSwotConfig = InfographicComponentBaseConfig & {
  compares: InfographicCompareColumn[];
};

export type InfographicCompareSwotProps = {
  config: InfographicCompareSwotConfig;
  className?: string;
};
