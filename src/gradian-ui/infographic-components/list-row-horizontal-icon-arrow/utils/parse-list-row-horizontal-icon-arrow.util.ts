import { createSequenceItemsParser } from '../../shared/parse-sequence-items-config.util';
import { INFOGRAPHIC_LIST_ROW_HORIZONTAL_ICON_ARROW_ID } from '../types';

const parser = createSequenceItemsParser({
  canonicalId: INFOGRAPHIC_LIST_ROW_HORIZONTAL_ICON_ARROW_ID,
  acceptedIds: [
    INFOGRAPHIC_LIST_ROW_HORIZONTAL_ICON_ARROW_ID,
    'list-row-horizontal-icon-arrow',
  ],
});

export const parseListRowHorizontalIconArrowFromRecord = parser.fromRecord;
export const parseListRowHorizontalIconArrowYaml = parser.fromYaml;
