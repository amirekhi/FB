import type {
  InfographicCompareColumn,
  InfographicComponentBaseConfig,
} from '../shared/types';

export const INFOGRAPHIC_COMPARE_HIERARCHY_ROW_LETTER_CARD_COMPACT_CARD_ID =
  'infographic-compare-hierarchy-row-letter-card-compact-card' as const;

export type InfographicCompareHierarchyRowLetterCardCompactCardConfig =
  InfographicComponentBaseConfig & {
    compares: InfographicCompareColumn[];
  };

export type InfographicCompareHierarchyRowLetterCardCompactCardProps = {
  config: InfographicCompareHierarchyRowLetterCardCompactCardConfig;
  className?: string;
};
