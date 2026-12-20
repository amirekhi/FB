import type { InfographicSequenceItemsConfig } from '../shared/parse-sequence-items-config.util';

export const INFOGRAPHIC_LIST_ROW_HORIZONTAL_ICON_ARROW_ID =
  'infographic-list-row-horizontal-icon-arrow' as const;

export type InfographicListRowHorizontalIconArrowConfig =
  InfographicSequenceItemsConfig;

export type InfographicListRowHorizontalIconArrowProps = {
  config: InfographicListRowHorizontalIconArrowConfig;
  className?: string;
};
