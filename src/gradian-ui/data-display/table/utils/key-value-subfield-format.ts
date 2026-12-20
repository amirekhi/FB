import type { ReactNode } from 'react';

import type { FormatFieldValueOptions } from './field-formatter-options';

/**
 * Formats a checklist-group sub-field using `formatFieldValue` without a static import cycle
 * (`field-formatters` → `KeyValueInputTableCell` → display → here).
 */
export function formatKeyValueSubFieldValue(
  subField: Record<string, unknown>,
  value: unknown,
  row: Record<string, unknown> | undefined,
  schema: unknown,
  options?: FormatFieldValueOptions,
): ReactNode {
  const { formatFieldValue } = require('./field-formatters') as typeof import('./field-formatters');
  return formatFieldValue(subField, value, row, false, undefined, schema, options);
}
