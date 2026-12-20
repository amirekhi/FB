'use client';

import React from 'react';
import { Condition } from '../types';
import { formatPropertyPath } from '../utils/property-utils';
import { formatValueForDisplay } from '../utils/value-utils';
import { Card, CardContent } from '@/components/ui/card';
import { ButtonMinimal } from '@/gradian-ui/form-builder/form-elements/components/ButtonMinimal';
import { Edit, Trash2, Copy } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/gradian-ui/shared/utils';
import { operatorRequiresValue } from '../utils/operator-utils';
import { IconRenderer } from '@/gradian-ui/shared/utils/icon-renderer';
import { formatFieldValue } from '@/gradian-ui/data-display/table/utils/field-formatters';
import {
  formatDynamicDateExpression,
  parseDynamicDateExpression,
  resolveDynamicDateExpression,
} from '../utils/business-rule-dynamic-calculations';

interface ConditionItemProps {
  condition: Condition;
  onEdit?: () => void;
  onDelete?: () => void;
  onDuplicate?: () => void;
  showActions?: boolean;
  leadingContent?: React.ReactNode;
}

export function ConditionItem({
  condition,
  onEdit,
  onDelete,
  onDuplicate,
  showActions = true,
  leadingContent,
}: ConditionItemProps) {
  const humanize = (text: string): string => {
    const normalized = String(text || '')
      .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
      .replace(/[_-]+/g, ' ')
      .trim();
    if (!normalized) return '';
    return normalized.charAt(0).toUpperCase() + normalized.slice(1);
  };

  const propertyName = condition.property
    ? formatPropertyPath(condition.property)
    : '?';
  const schemaNameRaw = condition.property?.schemaName || '?';
  const fieldNameRaw = condition.property?.name || propertyName;
  const symbolLooksLikeIconName = (symbol: string): boolean =>
    /^[A-Z][A-Za-z0-9]+$/.test(symbol) && !/[=<>!]/.test(symbol);

  const operatorDisplayLabel =
    condition.operator?.title ||
    condition.operator?.name ||
    condition.operator?.symbol ||
    '?';
  const operatorIconName = condition.operator
    ? (typeof condition.operator.symbol === 'string' &&
      symbolLooksLikeIconName(condition.operator.symbol)
        ? condition.operator.symbol
        : undefined) || condition.operator.icon
    : undefined;
  let valueDisplay = '?';
  let valueDisplayNode: React.ReactNode | null = null;

  if (condition.valueType === 'fixed') {
    const propertyType = condition.property?.type;
    valueDisplay = condition.property
      ? formatValueForDisplay(condition.fixedValue, condition.property.type)
      : String(condition.fixedValue);

    const fieldFormatterConfig = {
      name: condition.property?.name || condition.property?.fieldId || 'value',
      component:
        propertyType === 'date'
          ? 'date'
          : propertyType === 'number'
            ? 'number'
            : propertyType === 'boolean'
              ? 'checkbox'
              : propertyType === 'array'
                ? 'array'
                : 'text',
      displayType:
        propertyType === 'date'
          ? 'date'
          : propertyType === 'number'
            ? 'number'
            : propertyType === 'array'
              ? 'array'
              : 'text',
    };
    valueDisplayNode = formatFieldValue(
      fieldFormatterConfig,
      condition.fixedValue,
      undefined,
      false
    );
  } else if (condition.valueType === 'property') {
    valueDisplay = condition.propertyReference
      ? (condition.propertyReference.name || formatPropertyPath(condition.propertyReference))
      : '?';
  } else if (condition.valueType === 'dynamic') {
    const dynamicLabel = formatDynamicDateExpression(condition.fixedValue);
    const resolvedDate = resolveDynamicDateExpression(condition.fixedValue);
    const parsedDyn = parseDynamicDateExpression(condition.fixedValue);
    valueDisplay = dynamicLabel
      ? `${dynamicLabel}${resolvedDate ? ` (${resolvedDate})` : ''}`
      : String(condition.fixedValue ?? '?');
    if (parsedDyn.isDynamic && parsedDyn.kind === 'dayOfMonth') {
      valueDisplayNode = null;
    } else {
      valueDisplayNode = formatFieldValue(
        { name: 'value', component: 'date', displayType: 'date' },
        resolvedDate || condition.fixedValue,
        undefined,
        false
      );
    }
  }

  const schemaName = humanize(schemaNameRaw);
  const fieldName = humanize(fieldNameRaw);
  const operatorDisplay = humanize(operatorDisplayLabel);
  const valueDisplayHuman =
    condition.property?.type === 'date' &&
    (condition.valueType === 'fixed' || condition.valueType === 'dynamic')
      ? String(valueDisplay)
      : humanize(valueDisplay);
  const referenceSchemaName = humanize(
    condition.propertyReference?.schemaName || '?'
  );
  const referenceFieldName = humanize(
    condition.propertyReference?.name ||
      (condition.propertyReference ? formatPropertyPath(condition.propertyReference) : '?')
  );

  const hasBase = Boolean(condition.property && condition.operator && condition.valueType);
  const needsValue = operatorRequiresValue(condition.operator);
  const hasFixedValue =
    condition.fixedValue !== null &&
    condition.fixedValue !== undefined &&
    !(typeof condition.fixedValue === 'string' && condition.fixedValue.trim() === '');
  const hasPropertyRef = Boolean(condition.propertyReference);
  const hasDynamicValue = Boolean(formatDynamicDateExpression(condition.fixedValue));
  const hasRequiredValue = !needsValue
    ? true
    : condition.valueType === 'fixed'
      ? hasFixedValue
      : condition.valueType === 'property'
        ? hasPropertyRef
        : hasDynamicValue;
  const isComplete = hasBase && hasRequiredValue;

  const tokenClass = 'rounded-xl border px-3 py-2 text-xs font-medium sm:text-sm';

  return (
    <Card className="rounded-2xl border-2 border-slate-300 bg-slate-50/80 shadow-xs dark:border-slate-600 dark:bg-slate-900/50">
      <CardContent className="p-3 sm:p-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex-1">
            <div className="mb-2 flex flex-col gap-2 sm:flex-row sm:items-stretch">
              {leadingContent && <div className="shrink-0 self-start pt-1">{leadingContent}</div>}
              <div
                className={cn(
                  tokenClass,
                  'flex flex-col gap-1.5 bg-indigo-50 text-indigo-800 border-indigo-200 sm:w-64 sm:min-w-56 dark:bg-indigo-950/40 dark:text-indigo-100 dark:border-indigo-700'
                )}
              >
                <div className="flex flex-col gap-0.5">
                  <span className="text-[10px] uppercase tracking-wide opacity-70">Schema</span>
                  <span className="wrap-break-word">{schemaName}</span>
                </div>
                <div className="flex flex-col gap-0.5">
                  <span className="text-[10px] uppercase tracking-wide opacity-70">Field</span>
                  <span className="wrap-break-word">{fieldName}</span>
                </div>
              </div>
              <div
                className={cn(
                  tokenClass,
                  'flex flex-col justify-center gap-0.5 bg-violet-50 text-violet-800 border-violet-200 sm:w-36 sm:min-w-28 dark:bg-violet-950/40 dark:text-violet-100 dark:border-violet-700'
                )}
              >
                <span className="text-[10px] uppercase tracking-wide opacity-70">Operator</span>
                <span className="flex items-center gap-1.5 wrap-break-word">
                  {operatorIconName && <IconRenderer iconName={operatorIconName} className="h-3.5 w-3.5 shrink-0" />}
                  <span>{operatorDisplay}</span>
                </span>
              </div>
              {needsValue && (
                <div
                  className={cn(
                    tokenClass,
                    'min-w-0 flex-1 bg-sky-50 text-sky-800 border-sky-200 dark:bg-sky-950/40 dark:text-sky-100 dark:border-sky-700'
                  )}
                >
                  {condition.valueType === 'property' ? (
                    <div className="flex flex-col gap-1.5">
                      <div className="flex flex-col gap-0.5">
                        <span className="text-[10px] uppercase tracking-wide opacity-70">Schema</span>
                        <span className="wrap-break-word">{referenceSchemaName}</span>
                      </div>
                      <div className="flex flex-col gap-0.5">
                        <span className="text-[10px] uppercase tracking-wide opacity-70">Field</span>
                        <span className="wrap-break-word">{referenceFieldName}</span>
                      </div>
                    </div>
                  ) : (
                    <div className="flex flex-col gap-0.5">
                      <span className="text-[10px] uppercase tracking-wide opacity-70">Value</span>
                      <div className="wrap-break-word">
                        {valueDisplayNode ?? valueDisplayHuman}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
            {condition.description && (
              <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
                {condition.description}
              </p>
            )}
          </div>
          {showActions && (
            <div className="flex shrink-0 flex-col items-end gap-2 self-start">
              <div className="flex items-center gap-1">
                {onEdit && (
                  <ButtonMinimal
                    icon={Edit}
                    title="Edit condition"
                    color="blue"
                    size="sm"
                    onClick={onEdit}
                  />
                )}
                {onDuplicate && (
                  <ButtonMinimal
                    icon={Copy}
                    title="Duplicate condition"
                    color="gray"
                    size="sm"
                    onClick={onDuplicate}
                  />
                )}
                {onDelete && (
                  <ButtonMinimal
                    icon={Trash2}
                    title="Delete condition"
                    color="red"
                    size="sm"
                    onClick={onDelete}
                  />
                )}
              </div>
              {!isComplete && (
                <Badge variant="warning" className="rounded-full text-xs">
                  Incomplete
                </Badge>
              )}
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}

