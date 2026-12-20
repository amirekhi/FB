import type { FormField } from '@/gradian-ui/schema-manager/types/form-schema';
import type { FormulaListItem, FormulaSegment } from './formula-segment-utils';
import { compileFormulaSegments } from './formula-segment-utils';
import { resolveSchemaFieldLabel } from '@/gradian-ui/shared/utils/translation-utils';

function withAggregationSuffix(
  base: string,
  aggregation?: string,
  aggregationTitle?: string,
): string {
  if (!aggregation || !base) return base;
  const agg = aggregationTitle ?? aggregation;
  return `${base} (${agg})`;
}

function segmentLabel(
  segment: FormulaSegment,
  allSchemaFields: FormField[],
  language: string,
  defaultLang: string,
  aggregationTitle?: string,
): string {
  if (segment.type === 'number') return String(segment.value);
  if (segment.type === 'operator') {
    const map: Record<string, string> = { '*': '×', '/': '÷', '-': '−' };
    return map[segment.op] ?? segment.op;
  }
  if (segment.type === 'paren') return segment.side === 'open' ? '(' : ')';
  if (segment.type === 'function') return segment.name;
  if (segment.type === 'comma') return ',';
  if (segment.type !== 'variable') return '';

  const fieldName = segment.fieldName ?? segment.path[0];
  const field = allSchemaFields.find((f) => f.name === fieldName);
  const fieldLabel = field
    ? resolveSchemaFieldLabel(field, language, defaultLang) || fieldName
    : fieldName;

  if (segment.contextKey === 'relation') {
    const parts = [segment.path[0], fieldLabel];
    if (segment.keyValueSubField) parts.push(segment.keyValueSubField);
    return withAggregationSuffix(
      parts.filter(Boolean).join(' · '),
      segment.aggregation,
      aggregationTitle,
    );
  }

  if (segment.contextKey === 'reference') {
    let base = fieldLabel;
    if (segment.propertyPath?.length) {
      base = `${fieldLabel} · ${segment.propertyPath.join('.')}`;
    }
    return withAggregationSuffix(base, segment.aggregation, aggregationTitle);
  }

  if (segment.keyValueSubField) {
    const base = `${fieldLabel} · ${segment.keyValueSubField}`;
    return withAggregationSuffix(base, segment.aggregation, aggregationTitle);
  }

  if (segment.aggregation) {
    return withAggregationSuffix(fieldLabel, segment.aggregation, aggregationTitle);
  }

  if (segment.contextKey !== 'formData') {
    return `${segment.contextKey}.${segment.path.join('.')}`;
  }

  return fieldLabel ?? fieldName ?? '';
}

export function formulaItemsToNaturalLanguage(
  items: FormulaListItem[],
  allSchemaFields: FormField[],
  language: string,
  defaultLang: string,
  aggregationTitles?: Record<string, string>,
): string {
  return items
    .map((item) =>
      segmentLabel(
        item.segment,
        allSchemaFields,
        language,
        defaultLang,
        item.segment.type === 'variable' && item.segment.aggregation
          ? aggregationTitles?.[item.segment.aggregation.toLowerCase()] ?? item.segment.aggregation
          : undefined,
      ),
    )
    .join(' ')
    .replace(/\s+/g, ' ')
    .replace(/\(\s+/g, '(')
    .replace(/\s+\)/g, ')')
    .replace(/\s+,/g, ',')
    .replace(/,\s*/g, ', ')
    .replace(/([A-Za-z0-9_])\s+\(/g, '$1(')
    .trim();
}

export function formulaItemsToTechnical(items: FormulaListItem[]): string {
  return compileFormulaSegments(items);
}
