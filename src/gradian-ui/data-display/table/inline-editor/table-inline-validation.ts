import { resolveValidationRulesForField } from '@/gradian-ui/schema-manager/utils/resolve-field-validation-rules';
import { validateField } from '@/gradian-ui/shared/utils';

export type InlineRowFieldErrors = Record<string, string>;
export type InlineValidationErrorsByRow = Record<string, InlineRowFieldErrors>;

export function validateInlineRow(fields: any[], row: Record<string, any>): InlineRowFieldErrors {
  const errors: InlineRowFieldErrors = {};
  for (const field of fields) {
    if (!field?.name) continue;
    const rules = resolveValidationRulesForField(field, {
      required: field?.validation?.required === true,
    });
    if (!rules || Object.keys(rules).length === 0) continue;
    const result = validateField(row[field.name], rules);
    if (!result.isValid) {
      errors[field.name] = result.error || 'Invalid value';
    }
  }
  return errors;
}

export function validateInlineRows(
  fields: any[],
  rowsById: Record<string, Record<string, any>>,
  rowIds: string[],
): InlineValidationErrorsByRow {
  const byRow: InlineValidationErrorsByRow = {};
  for (const rowId of rowIds) {
    const row = rowsById[rowId];
    if (!row) continue;
    const rowErrors = validateInlineRow(fields, row);
    if (Object.keys(rowErrors).length > 0) {
      byRow[rowId] = rowErrors;
    }
  }
  return byRow;
}
