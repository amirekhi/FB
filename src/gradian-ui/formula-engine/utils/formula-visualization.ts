/**
 * Formula Visualization Utilities
 * 
 * Utilities for visualizing formulas with KaTeX and showing calculation breakdowns
 */

import { FormulaContext } from './formula-parser';
import { formatFormulaResult } from './format-formula-result';
import {
  resolveFieldDecimalPoints,
  resolveFormulaDisplayFormatOptions,
} from '@/gradian-ui/form-builder/form-elements/utils/field-decimal-utils';
import { formatDisplayDateLikeTable } from '@/gradian-ui/data-display/table/utils/display-date-format';
import {
  getDefaultLanguage,
  resolveSchemaFieldLabel,
} from '@/gradian-ui/shared/utils/translation-utils';
import type { FormSchema } from '@/gradian-ui/schema-manager/types/form-schema';

/** Apply KaTeX operator tokens without rewriting `/` inside \\text{...} (e.g. N/A). */
function applyKaTeXOperators(formula: string): string {
  const textSegments: string[] = [];
  const withPlaceholders = formula.replace(/\\text\{[^}]*\}/g, (segment) => {
    const index = textSegments.length;
    textSegments.push(segment);
    return `__KATEX_TEXT_${index}__`;
  });

  let converted = withPlaceholders
    .replace(/\bMINUTESBETWEEN\b/gi, '\\operatorname{MINUTESBETWEEN}')
    .replace(/\bCOALESCE\b/gi, '\\operatorname{COALESCE}')
    .replace(/\*/g, ' \\times ')
    .replace(/\//g, ' \\div ')
    .replace(/\^/g, '^')
    .replace(/\s%\s/g, ' \\bmod ');

  // Space binary +/− only outside \\text{...} so ISO dates keep their hyphens.
  converted = converted.replace(/(\d)\s*([+\-])\s*(\d)/g, '$1 $2 $3');
  converted = converted.replace(/(\))\s*([+\-])\s*(\()/g, '$1 $2 $3');
  converted = converted.replace(/(\))\s*([+\-])\s*(\d)/g, '$1 $2 $3');
  converted = converted.replace(/(\d)\s*([+\-])\s*(\()/g, '$1 $2 $3');
  converted = converted.replace(/(\])\s*([+\-])\s*(\[)/g, '$1 $2 $3');
  converted = converted.replace(/(\])\s*([+\-])\s*(\d)/g, '$1 $2 $3');
  converted = converted.replace(/(\d)\s*([+\-])\s*(\[)/g, '$1 $2 $3');
  converted = converted.replace(/\s+/g, ' ');

  textSegments.forEach((segment, index) => {
    converted = converted.replace(`__KATEX_TEXT_${index}__`, segment);
  });

  return converted;
}

/** Escape plain text for KaTeX \\text{...} blocks. */
function escapeLatexText(text: string): string {
  return text
    .replace(/\\/g, '\\textbackslash{}')
    .replace(/#/g, '\\#')
    .replace(/\$/g, '\\$')
    .replace(/%/g, '\\%')
    .replace(/\^/g, '\\^{}')
    .replace(/_/g, '\\_')
    .replace(/\{/g, '\\{')
    .replace(/\}/g, '\\}')
    .replace(/&/g, '\\&');
}

/**
 * KaTeX \\text{} uses Main-Regular (Latin). Arabic/Persian/CJK labels trigger
 * "No character metrics" console noise and render poorly — use plain notation instead.
 */
export function formulaTextUnsupportedByKaTeX(text: string): boolean {
  if (!text) return false;
  return /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF\u0590-\u05FF\u0400-\u04FF\u3000-\u9FFF\uAC00-\uD7AF]/.test(
    text,
  );
}

function findFormSchemaField(formSchema: any, ...names: string[]): any | undefined {
  if (!formSchema?.fields?.length) return undefined;
  for (const name of names) {
    if (!name) continue;
    const field = formSchema.fields.find((f: any) => f.name === name || f.id === name);
    if (field) return field;
  }
  return undefined;
}

function parseFormulaDateValue(value: unknown): Date | null {
  if (value instanceof Date && !Number.isNaN(value.getTime())) return value;
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  const dateOnly = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmed);
  if (dateOnly) {
    const local = new Date(
      Number(dateOnly[1]),
      Number(dateOnly[2]) - 1,
      Number(dateOnly[3]),
      12,
      0,
      0,
    );
    return Number.isNaN(local.getTime()) ? null : local;
  }
  if (!/^\d{4}-\d{2}-\d{2}[T ]/.test(trimmed)) return null;
  const parsed = new Date(trimmed);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

function fieldIncludesDateTime(field: unknown): boolean | undefined {
  const row = field as { component?: unknown; displayType?: unknown } | undefined;
  const type = String(row?.component ?? row?.displayType ?? '').toLowerCase();
  if (!type) return undefined;
  if (type === 'date') return false;
  if (type.includes('datetime')) return true;
  return undefined;
}

/** Same calendar/time pattern as table {@link formatFieldValue} / {@link formatDisplayDateLikeTable}. */
function formatFormulaDateDisplayValue(
  value: unknown,
  formSchema: unknown,
  contextKey: string,
  fieldName: string,
  fullFieldPath: string,
  lang?: string,
): string | null {
  const date = parseFormulaDateValue(value);
  if (!date) return null;
  const pathParts = fullFieldPath.split('.').filter(Boolean);
  const leafName = pathParts[pathParts.length - 1] ?? fieldName;
  const field =
    contextKey === 'formData'
      ? findFormSchemaField(formSchema, leafName, fieldName, pathParts[0])
      : undefined;
  const timeHint = fieldIncludesDateTime(field);
  const includeTime =
    timeHint ??
    (typeof value === 'string' ? /T|\d{2}:\d{2}/.test(value) : true);
  return formatDisplayDateLikeTable(date, includeTime, lang ?? getDefaultLanguage());
}

function resolveVariableDecimalPoints(
  formSchema: any | undefined,
  contextKey: string,
  fieldName: string,
  fullFieldPath: string,
): number {
  if (contextKey !== 'formData' || !formSchema?.fields) {
    return 2;
  }

  const pathParts = fullFieldPath.split('.').filter(Boolean);
  const leafName = pathParts[pathParts.length - 1] ?? fieldName;
  const field =
    findFormSchemaField(formSchema, leafName, fieldName, pathParts[0]) ?? undefined;

  return field ? resolveFieldDecimalPoints(field) : 2;
}

function resolveVariableDisplayFormatOptions(
  formSchema: FormSchema | undefined,
  contextKey: string,
  fieldName: string,
  fullFieldPath: string,
) {
  const pathParts = fullFieldPath.split('.').filter(Boolean);
  const leafName = pathParts[pathParts.length - 1] ?? fieldName;
  const field =
    findFormSchemaField(formSchema, leafName, fieldName, pathParts[0]) ?? undefined;

  return resolveFormulaDisplayFormatOptions(field);
}

function formatNumericVariableDisplay(
  value: number,
  options: ReturnType<typeof resolveFormulaDisplayFormatOptions>,
  locale = 'en-US',
): string {
  return formatFormulaResult(value, { ...options, format: 'number', locale });
}

/** Resolved label for notation / dependencies (translations, then string label, then name). */
function resolveFormFieldDisplayLabel(
  field: { name?: string; label?: unknown; translations?: Array<Record<string, string>> } | null | undefined,
  lang?: string,
  defaultLang?: string,
): string {
  if (!field) return '';
  const l = lang ?? getDefaultLanguage();
  const d = defaultLang ?? getDefaultLanguage();
  const fromTranslations = resolveSchemaFieldLabel(
    field as Parameters<typeof resolveSchemaFieldLabel>[0],
    l,
    d,
  ).trim();
  if (fromTranslations) return fromTranslations;
  if (typeof field.label === 'string' && field.label.trim()) return field.label.trim();
  if (typeof field.name === 'string' && field.name.trim()) return field.name.trim();
  return '';
}

/** Map a `formData` field name to localized display text using the schema. */
export function resolveFormulaFieldNameToDisplayLabel(
  fieldName: string,
  formSchema: any | undefined,
  lang?: string,
  defaultLang?: string,
): string {
  if (!fieldName || !formSchema?.fields) return fieldName || '';
  const field =
    formSchema.fields.find((f: any) => f.name === fieldName) ||
    formSchema.fields.find((f: any) => f.id === fieldName);
  if (!field) return fieldName;
  return resolveFormFieldDisplayLabel(field, lang, defaultLang) || fieldName;
}

export interface VariableValue {
  variable: string; // e.g., "{{formData.price}}"
  value: number | string | null;
  displayValue: string; // Formatted value for display
  context: string; // e.g., "formData", "reference"
  fieldName: string; // e.g., "price"
}

/**
 * Extract all variables from a formula and get their values
 * @param formula - The formula string
 * @param context - The formula context (formData, formSchema, etc.)
 * @param referenceData - Optional reference data for aggregations
 * @param formSchema - Optional form schema to get field precision settings
 */
export function extractVariableValues(
  formula: string,
  context: FormulaContext,
  referenceData?: Record<string, any[]>,
  formSchema?: any,
  lang?: string,
): VariableValue[] {
  const variables: VariableValue[] = [];
  
  if (!formula) return variables;

  // Match all variable patterns: {{context.field}} or {{reference.field.property.aggregation}}
  const variablePattern = /\{\{([^}]+)\}\}/g;
  let match;

  while ((match = variablePattern.exec(formula)) !== null) {
    const fullMatch = match[0]; // e.g., "{{formData.price}}"
    const content = match[1].trim(); // e.g., "formData.price"
    
    const parts = content.split('.');
    const contextKey = parts[0]; // e.g., "formData", "reference"
    const fieldName = parts[1] || '';
    const fullFieldPath = parts.slice(1).join('.'); // Full path for nested fields
    
    let value: any = null;
    let displayValue = 'N/A';

    try {
      switch (contextKey) {
        case 'formData': {
          if (context.formData && fieldName) {
            // Handle nested properties (e.g., formData.tenderItem.quantity,
            // formData.productQualityImpact.code on select/picker arrays)
            if (parts.length > 2) {
              let nestedValue = context.formData[fieldName];
              for (let i = 2; i < parts.length; i++) {
                if (nestedValue == null) {
                  nestedValue = null;
                  break;
                }
                // Select/picker values are often `[{ id, label, code, ... }]`
                if (Array.isArray(nestedValue)) {
                  nestedValue = nestedValue.length > 0 ? nestedValue[0] : null;
                  if (nestedValue == null) break;
                }
                if (typeof nestedValue === 'object') {
                  nestedValue = (nestedValue as Record<string, unknown>)[parts[i]];
                } else {
                  nestedValue = null;
                  break;
                }
              }
              value = nestedValue;
            } else {
              value = context.formData[fieldName];
            }
          }
          break;
        }
        case 'reference': {
          if (referenceData && fieldName) {
            const refItems = referenceData[fieldName];
            if (Array.isArray(refItems) && refItems.length > 0) {
              // Extract property and aggregation if present
              // Format: reference.fieldName.property.aggregation
              const propertyName = parts.length >= 3 && !['sum', 'avg', 'min', 'max', 'count', 'countdistinct', 'stdev'].includes(parts[2]) 
                ? parts[2] 
                : null;
              const aggregation = parts.length >= 3 && ['sum', 'avg', 'min', 'max', 'count', 'countdistinct', 'stdev'].includes(parts[parts.length - 1])
                ? parts[parts.length - 1]
                : null;

              // Extract numeric values
              const numericValues = refItems
                .map(item => {
                  let valueToAggregate: any = item;
                  if (propertyName) {
                    valueToAggregate = item?.[propertyName];
                  }

                  if (typeof valueToAggregate === 'number') return valueToAggregate;
                  if (typeof valueToAggregate === 'string') {
                    const parsed = parseFloat(valueToAggregate.replace(/[^0-9.-]/g, ''));
                    return isNaN(parsed) ? null : parsed;
                  }
                  return null;
                })
                .filter(v => v !== null && !isNaN(v)) as number[];

              if (numericValues.length > 0) {
                if (!aggregation) {
                  value = numericValues.reduce((a, b) => a + b, 0);
                } else {
                  switch (aggregation) {
                    case 'sum':
                      value = numericValues.reduce((a, b) => a + b, 0);
                      break;
                    case 'avg':
                    case 'average':
                      value = numericValues.reduce((a, b) => a + b, 0) / numericValues.length;
                      break;
                    case 'min':
                      value = Math.min(...numericValues);
                      break;
                    case 'max':
                      value = Math.max(...numericValues);
                      break;
                    case 'count':
                      value = numericValues.length;
                      break;
                    case 'countdistinct': {
                      const distinct = new Set(numericValues);
                      value = distinct.size;
                      break;
                    }
                    case 'stdev': {
                      if (numericValues.length === 0) {
                        value = 0;
                      } else {
                        const avg = numericValues.reduce((a, b) => a + b, 0) / numericValues.length;
                        const squaredDiffs = numericValues.map(v => Math.pow(v - avg, 2));
                        const avgSquaredDiff = squaredDiffs.reduce((a, b) => a + b, 0) / numericValues.length;
                        value = Math.sqrt(avgSquaredDiff);
                      }
                      break;
                    }
                    default:
                      value = numericValues[0] || 0;
                  }
                }
              } else {
                value = 0;
              }
            } else {
              value = 0;
            }
          }
          break;
        }
        case 'pageData': {
          if (context.pageData && fieldName) {
            value = context.pageData[fieldName];
          }
          break;
        }
        case 'userData': {
          if (context.userData && fieldName) {
            value = context.userData[fieldName];
          }
          break;
        }
      }

      // Format display value with field-specific precision, dates, and thousand separators
      if (value === null || value === undefined) {
        displayValue = 'N/A';
      } else {
        const dateDisplay = formatFormulaDateDisplayValue(
          value,
          formSchema,
          contextKey,
          fieldName,
          fullFieldPath,
          lang,
        );
        if (dateDisplay) {
          displayValue = dateDisplay;
        } else if (typeof value === 'number') {
          const formatOptions = resolveVariableDisplayFormatOptions(
            formSchema,
            contextKey,
            fieldName,
            fullFieldPath,
          );
          displayValue = formatNumericVariableDisplay(value, formatOptions);
        } else if (typeof value === 'string') {
          const parsed = Number(value.replace(/,/g, ''));
          if (!Number.isNaN(parsed) && value.trim() !== '') {
            const formatOptions = resolveVariableDisplayFormatOptions(
              formSchema,
              contextKey,
              fieldName,
              fullFieldPath,
            );
            displayValue = formatNumericVariableDisplay(parsed, formatOptions);
          } else {
            displayValue = value;
          }
        } else {
          displayValue = String(value);
        }
      }
    } catch (error) {
      displayValue = 'Error';
    }

    variables.push({
      variable: fullMatch,
      value,
      displayValue,
      context: contextKey,
      fieldName: parts.slice(1).join('.')
    });
  }

  return variables;
}

/**
 * Replace variables in formula with their values for display
 */
export function substituteVariables(
  formula: string,
  variableValues: VariableValue[]
): string {
  let substituted = formula;
  
  for (const { variable, displayValue } of variableValues) {
    // Replace the variable with its value in parentheses
    substituted = substituted.replace(variable, `(${displayValue})`);
  }
  
  return substituted;
}

/**
 * Replace variables in formula with field names and values in math notation format
 * Format: [fieldName: value]
 * @param lang / defaultLang — when set, field labels use `translations` / localized `label` (same as forms).
 */
export function substituteVariablesWithFieldNames(
  formula: string,
  variableValues: VariableValue[],
  formSchema?: any,
  lang?: string,
  defaultLang?: string,
): string {
  let substituted = formula;
  
  for (const { variable, displayValue, fieldName, context } of variableValues) {
    // Try to get field label from schema
    let fieldLabel = fieldName;
    let aggregation = '';
    let fieldNameForLookup = fieldName;
    
    // Extract aggregation from fieldName (e.g., "quotation-items.totalPrice.sum" -> aggregation is "sum")
    const aggregationTypes = ['sum', 'avg', 'average', 'min', 'max', 'count', 'countdistinct', 'stdev'];
    const fieldParts = fieldName.split('.');
    const lastPart = fieldParts[fieldParts.length - 1];
    if (aggregationTypes.includes(lastPart.toLowerCase())) {
      aggregation = lastPart.toLowerCase();
      // Remove aggregation from fieldName for label lookup
      fieldNameForLookup = fieldParts.slice(0, -1).join('.');
    }
    
    if (formSchema?.fields) {
      // For formData fields, try to find the field in schema
      if (context === 'formData') {
        const field =
          formSchema.fields.find((f: any) => f.name === fieldNameForLookup) ||
          formSchema.fields.find((f: any) => f.id === fieldNameForLookup);
        if (field) {
          const resolved = resolveFormFieldDisplayLabel(field, lang, defaultLang);
          if (resolved) fieldLabel = resolved;
        }
      }
      
      // For reference fields, try to find the target schema and field
      if (context === 'reference') {
        // Extract the property name if it's a nested reference like reference.quotation-items.totalPrice.sum
        const parts = fieldNameForLookup.split('.');
        const sectionName = parts[0]; // e.g., "quotation-items"
        const propertyName = parts[1]; // e.g., "totalPrice"
        
        // Try to find the repeating section
        const section = formSchema.sections?.find((s: any) => 
          s.isRepeatingSection && 
          (s.repeatingConfig?.targetSchema === sectionName || 
           s.repeatingConfig?.targetSchema?.replace(/-/g, '') === sectionName.replace(/-/g, ''))
        );
        
        if (section?.repeatingConfig?.targetSchema && propertyName) {
          // We could fetch the target schema here, but for now use the property name
          fieldLabel = `${sectionName}.${propertyName}`;
        } else {
          fieldLabel = fieldNameForLookup;
        }
      }
    }
    
    // Fallback to fieldName if no label found
    if (!fieldLabel) {
      fieldLabel = variable.replace(/[{}]/g, '').replace(/^[^.]+\./, '');
    }
    
    // Add aggregation to label if present (will be converted to KaTeX notation later)
    // Put aggregation before field name
    if (aggregation) {
      // Keep aggregation as text for now, will be converted to KaTeX in formulaWithFieldNamesToKaTeX
      const aggLabel: Record<string, string> = {
        'sum': 'sum',
        'avg': 'avg',
        'average': 'avg',
        'min': 'min',
        'max': 'max',
        'count': 'count',
        'countdistinct': 'count distinct',
        'stdev': 'stdev'
      };
      fieldLabel = `${aggLabel[aggregation] || aggregation} ${fieldLabel}`;
    }
    
    // Replace the variable with [fieldName: value] format
    substituted = substituted.replace(variable, `[${fieldLabel}: ${displayValue}]`);
  }
  
  return substituted;
}

/** Map formula `%` operator to plain-text "mod" for non-KaTeX display. */
export function formatModuloOperatorForPlainText(formula: string): string {
  return formula.replace(/\s%\s/g, ' mod ');
}

/**
 * Convert formula to KaTeX-friendly format
 * Replaces operators and formats for mathematical display
 */
export function formulaToKaTeX(formula: string): string {
  if (!formula) return '';
  
  return applyKaTeXOperators(formula).trim();
}

/**
 * Convert formula with field names to KaTeX-friendly format
 * Handles [fieldName: value] format and converts to LaTeX
 * Also handles aggregations like sum, avg, etc. in mathematical notation
 */
export function formulaWithFieldNamesToKaTeX(formula: string): string {
  if (!formula) return '';
  
  // Replace [fieldName: value] with LaTeX \left[\text{fieldName: } value\right]
  // This preserves the bracket format visually in KaTeX
  // Also handles aggregations in field names (e.g., "sum quotation-items.totalPrice")
  let katexFormula = formula.replace(/\[([^\]:]+):\s*([^\]]+)\]/g, (match, fieldName, value) => {
    // Check if field name starts with an aggregation
    const aggregationTypes = ['sum', 'avg', 'average', 'min', 'max', 'count', 'count distinct', 'stdev'];
    let baseFieldName = fieldName;
    let aggregation = '';
    
    // Extract aggregation from the beginning of field name
    for (const agg of aggregationTypes) {
      const regex = new RegExp(`^${agg.replace(/\s+/g, '\\s+')}\\s+`, 'i');
      if (regex.test(fieldName)) {
        aggregation = agg;
        baseFieldName = fieldName.replace(regex, '').trim();
        break;
      }
    }
    
    const escapedFieldName = escapeLatexText(baseFieldName);
    const escapedValue = escapeLatexText(String(value).trim());
    
    // Format aggregation as mathematical notation
    let aggNotation = '';
    if (aggregation) {
      switch (aggregation.toLowerCase()) {
        case 'sum':
          aggNotation = '\\sum';
          break;
        case 'avg':
        case 'average':
          aggNotation = '\\text{avg}';
          break;
        case 'min':
          aggNotation = '\\min';
          break;
        case 'max':
          aggNotation = '\\max';
          break;
        case 'count':
          aggNotation = '\\text{count}';
          break;
        case 'count distinct':
          aggNotation = '\\text{count distinct}';
          break;
        case 'stdev':
          aggNotation = '\\sigma';
          break;
        default:
          aggNotation = `\\text{${aggregation}}`;
      }
    }
    
    // Keep formatted values (commas/decimals) inside \\text{} so KaTeX parses them correctly
    if (aggregation) {
      return `\\left[${aggNotation}\\text{ ${escapedFieldName}: ${escapedValue}}\\right]`;
    }
    return `\\left[\\text{${escapedFieldName}: ${escapedValue}}\\right]`;
  });
  
  katexFormula = applyKaTeXOperators(katexFormula);

  return katexFormula.trim();
}

/**
 * Create a breakdown string showing the calculation step by step
 */
export function createCalculationBreakdown(
  formula: string,
  variableValues: VariableValue[],
  result: number | string | null
): string {
  let breakdown = formula;
  
  // Replace variables with their values
  for (const { variable, displayValue } of variableValues) {
    breakdown = breakdown.replace(variable, displayValue);
  }
  
  // Add result at the end
  if (result !== null && result !== undefined) {
    const resultStr =
      typeof result === 'number'
        ? formatNumericVariableDisplay(result, resolveFormulaDisplayFormatOptions(undefined, 2))
        : String(result);
    breakdown = `${breakdown} = ${resultStr}`;
  }

  return breakdown;
}

/**
 * Create a breakdown string with field names and values in math notation format
 */
export function createCalculationBreakdownWithFieldNames(
  formula: string,
  variableValues: VariableValue[],
  result: number | string | null,
  formSchema?: any,
  lang?: string,
  defaultLang?: string,
): string {
  // Use the field names format
  const breakdown = substituteVariablesWithFieldNames(formula, variableValues, formSchema, lang, defaultLang);
  
  // Add result at the end
  if (result !== null && result !== undefined) {
    const resultStr =
      typeof result === 'number'
        ? formatNumericVariableDisplay(result, resolveFormulaDisplayFormatOptions(undefined, 2))
        : String(result);
    return `${breakdown} = ${resultStr}`;
  }

  return breakdown;
}

