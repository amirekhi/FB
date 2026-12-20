import { createSequenceItemsParser } from '../../shared/parse-sequence-items-config.util';
import { INFOGRAPHIC_SEQUENCE_COLOR_SNAKE_STEPS_HORIZONTAL_ICON_LINE_ID } from '../types';

const parser = createSequenceItemsParser({
  canonicalId: INFOGRAPHIC_SEQUENCE_COLOR_SNAKE_STEPS_HORIZONTAL_ICON_LINE_ID,
  acceptedIds: [
    INFOGRAPHIC_SEQUENCE_COLOR_SNAKE_STEPS_HORIZONTAL_ICON_LINE_ID,
    'sequence-color-snake-steps-horizontal-icon-line',
  ],
});

export const parseSequenceColorSnakeStepsHorizontalIconLineFromRecord = parser.fromRecord;
export const parseSequenceColorSnakeStepsHorizontalIconLineYaml = parser.fromYaml;
