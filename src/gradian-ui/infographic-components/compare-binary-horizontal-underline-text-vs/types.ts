import type {
  InfographicCompareColumn,
  InfographicComponentBaseConfig,
} from '../shared/types';

export const INFOGRAPHIC_COMPARE_BINARY_HORIZONTAL_UNDERLINE_TEXT_VS_ID =
  'infographic-compare-binary-horizontal-underline-text-vs' as const;

export type InfographicCompareBinaryHorizontalUnderlineTextVsConfig =
  InfographicComponentBaseConfig & {
    compares: InfographicCompareColumn[];
  };

export type InfographicCompareBinaryHorizontalUnderlineTextVsProps = {
  config: InfographicCompareBinaryHorizontalUnderlineTextVsConfig;
  className?: string;
};
