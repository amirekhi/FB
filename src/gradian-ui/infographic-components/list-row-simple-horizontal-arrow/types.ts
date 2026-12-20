import type {
  InfographicComponentBaseConfig,
  InfographicListItem,
} from '../shared/types';

export const INFOGRAPHIC_LIST_ROW_SIMPLE_HORIZONTAL_ARROW_ID =
  'infographic-list-row-simple-horizontal-arrow' as const;

export type InfographicListRowSimpleHorizontalArrowConfig =
  InfographicComponentBaseConfig & {
    componentType: typeof INFOGRAPHIC_LIST_ROW_SIMPLE_HORIZONTAL_ARROW_ID | string;
    lists: InfographicListItem[];
  };

export type InfographicListRowSimpleHorizontalArrowProps = {
  config: InfographicListRowSimpleHorizontalArrowConfig;
  className?: string;
};
