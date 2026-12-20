'use client';

import { useState, useEffect, useMemo } from 'react';
import { Property, Condition, ValueType } from '../types';
import { SchemaFieldSelector } from './SchemaFieldSelector';
import {
  parseValueFromInput,
  getDefaultValueForType,
} from '../utils/value-utils';
import { operatorRequiresValue } from '../utils/operator-utils';
import { cn } from '@/gradian-ui/shared/utils';
import { useAggregationTypes } from '../hooks/useAggregationTypes';
import { useSchemas, type Schema } from '../hooks/useSchemas';
import { FormElementFactory } from '@/gradian-ui/form-builder/form-elements/components/FormElementFactory';
import type { FormField } from '@/gradian-ui/schema-manager/types/form-schema';
import { TextInput } from '@/gradian-ui/form-builder/form-elements/components/TextInput';
import { NumberInput } from '@/gradian-ui/form-builder/form-elements/components/NumberInput';
import { NumberInputAnimated } from '@/gradian-ui/form-builder/form-elements/components/NumberInputAnimated';
import { DatePickerCalendar } from '@/gradian-ui/form-builder/form-elements/components/DatePickerCalendar';
import { Textarea as FormTextarea } from '@/gradian-ui/form-builder/form-elements/components/Textarea';
import { Switch } from '@/gradian-ui/form-builder/form-elements/components/Switch';
import { Select } from '@/gradian-ui/form-builder/form-elements/components/Select';
import { ToggleGroup } from '@/gradian-ui/form-builder/form-elements/components/ToggleGroup';
import { MinusPositiveToggle } from '@/gradian-ui/form-builder/form-elements/components/MinusPositiveToggle';
import { getSchemaWithClientCache } from '@/gradian-ui/schema-manager/utils/client-schema-cache';
import {
  type DynamicDateCalendar,
  buildDayOfMonthExpression,
  buildDynamicDateExpression,
  formatDynamicDateExpression,
  parseDynamicDateExpression,
  resolveDynamicDateExpression,
} from '../utils/business-rule-dynamic-calculations';

type LightweightSchemaField = NonNullable<Schema['fields']>[number];
type ResolvedRuleField = FormField | LightweightSchemaField;

interface ValueInputProps {
  condition: Condition;
  properties: Property[];
  onChange: (updates: Partial<Condition>) => void;
  error?: string;
  compact?: boolean;
  hideLabel?: boolean;
  lockedSchemaId?: string;
}

export function ValueInput({
  condition,
  properties,
  onChange,
  error,
  compact = false,
  hideLabel = false,
  lockedSchemaId,
}: ValueInputProps) {
  const formatDateForStorage = (date: Date): string => {
    const yyyy = date.getFullYear();
    const mm = String(date.getMonth() + 1).padStart(2, '0');
    const dd = String(date.getDate()).padStart(2, '0');
    return `${yyyy}-${mm}-${dd}`;
  };

  const [localValue, setLocalValue] = useState<string>(
    condition.fixedValue !== null && condition.fixedValue !== undefined
      ? String(condition.fixedValue)
      : ''
  );
  const [detailedSchemaFieldsById, setDetailedSchemaFieldsById] = useState<Record<string, FormField[]>>({});

  const property = condition.property;

  useEffect(() => {
    const schemaId = property?.schemaId?.trim();
    if (!schemaId) return;

    let cancelled = false;
    void (async () => {
      const detailedSchema = await getSchemaWithClientCache(schemaId);
      if (cancelled) return;
      const fields = Array.isArray(detailedSchema?.fields) ? (detailedSchema.fields as FormField[]) : [];
      if (fields.length === 0) return;
      setDetailedSchemaFieldsById((prev) => {
        if ((prev[schemaId]?.length ?? 0) > 0) return prev;
        return { ...prev, [schemaId]: fields };
      });
    })();

    return () => {
      cancelled = true;
    };
  }, [property?.schemaId]);

  const operator = condition.operator;
  const requiresValue = operatorRequiresValue(operator);
  const { aggregationTypes, isLoading: isLoadingAggregationTypes } = useAggregationTypes();
  const { schemas } = useSchemas();
  const symbolLooksLikeIconName = (symbol: string): boolean =>
    /^[A-Z][A-Za-z0-9]+$/.test(symbol) && !/[=<>!]/.test(symbol);
  const operatorNameNormalized = (op: Condition['operator']): string =>
    String(op?.name || '')
      .trim()
      .toLowerCase()
      .replace(/[\s-]+/g, '_');

  const wantsMembershipMultiselect = useMemo(() => {
    const n = operatorNameNormalized(condition.operator);
    return n === 'in' || n === 'not_in';
  }, [condition.operator]);

  const resolveDefaultAggregationType = (refProperty: Property | null): string | null => {
    if (!refProperty) return null;
    const preferredName =
      refProperty.type === 'number'
        ? 'sum'
        : refProperty.type === 'string' || refProperty.type === 'date'
          ? 'first'
          : null;
    if (!preferredName) return null;
    const match = aggregationTypes.find(
      (type) => type.name.toLowerCase() === preferredName
    );
    return match?.name ?? null;
  };

  // Get the full field information from schemas based on the selected property.
  // Prefer detailed schema fields when loaded so saved rules render before the lightweight schemas index hydrates.
  const fieldConfig = useMemo(() => {
    if (!property?.schemaId || !property?.fieldId) {
      return null;
    }

    const detailedFields = detailedSchemaFieldsById[property.schemaId];
    const pickField = (fields: ResolvedRuleField[] | undefined) =>
      fields?.find((f) => f.id === property.fieldId);

    let field: ResolvedRuleField | undefined = pickField(detailedFields);
    if (!field) {
      const schema = schemas.find((s) => s.id === property.schemaId);
      if (!schema?.fields) {
        return null;
      }
      field = pickField(schema.fields);
    }
    if (!field) {
      return null;
    }

    const sectionId =
      'sectionId' in field && typeof field.sectionId === 'string' ? field.sectionId : '';
    const componentRaw = String(field.component || 'text');
    const component = componentRaw as FormField['component'];
    const pickerLike =
      componentRaw === 'popup-picker' ||
      componentRaw === 'picker' ||
      componentRaw === 'multi-select' ||
      componentRaw === 'multiselect';

    const baseValidation =
      'validation' in field && field.validation && typeof field.validation === 'object'
        ? field.validation
        : {};

    return {
      ...field,
      sectionId,
      component,
      label: hideLabel ? '' : field.label || field.name,
      placeholder: field.placeholder || `Enter ${field.label || field.name}`,
      validation: { ...baseValidation, required: false },
      options: field.options || [],
      metadata: {
        ...(field.metadata && typeof field.metadata === 'object' ? field.metadata : {}),
        ...(wantsMembershipMultiselect && pickerLike ? { allowMultiselect: true } : {}),
      },
    } as FormField;
  }, [property, schemas, hideLabel, detailedSchemaFieldsById, wantsMembershipMultiselect]);

  // Update local value when condition changes externally
  useEffect(() => {
    if (condition.valueType === 'fixed') {
      setLocalValue(
        condition.fixedValue !== null && condition.fixedValue !== undefined
          ? String(condition.fixedValue)
          : ''
      );
    }
  }, [condition.fixedValue, condition.valueType]);

  const handleValueTypeChange = (newType: ValueType) => {
    onChange({
      valueType: newType,
      fixedValue:
        newType === 'fixed'
          ? getDefaultValueForType(property?.type || 'string')
          : newType === 'dynamic' && property?.type === 'date'
            ? buildDynamicDateExpression(0, 'plus')
            : null,
      propertyReference: newType === 'property' ? condition.propertyReference : null,
    });
  };

  const handleDynamicDateChange = (updates: {
    offset?: number;
    direction?: 'plus' | 'minus';
    unit?: 'days' | 'months';
  }) => {
    const parsed = parseDynamicDateExpression(condition.fixedValue);
    const base =
      parsed.kind === 'offset'
        ? parsed
        : { offset: 0, direction: 'plus' as const, unit: 'days' as const };
    const nextOffset = Math.max(0, Math.floor(updates.offset ?? base.offset));
    const nextDirection = updates.direction ?? base.direction;
    const nextUnit = updates.unit ?? base.unit;
    onChange({
      fixedValue: buildDynamicDateExpression(nextOffset, nextDirection, nextUnit),
    });
  };

  const handleDayOfMonthCalendar = (calendar: DynamicDateCalendar) => {
    const parsed = parseDynamicDateExpression(condition.fixedValue);
    if (parsed.kind !== 'dayOfMonth') return;
    onChange({
      fixedValue: buildDayOfMonthExpression(calendar, parsed.minDay, parsed.maxDay),
    });
  };

  const handleDayOfMonthRange = (minDay: number, maxDay: number) => {
    const parsed = parseDynamicDateExpression(condition.fixedValue);
    if (parsed.kind !== 'dayOfMonth') return;
    onChange({
      fixedValue: buildDayOfMonthExpression(parsed.calendar, minDay, maxDay),
    });
  };

  const handleFixedValueChange = (newValue: any) => {
    // Handle both string and other types (from FormElementFactory)
    if (typeof newValue === 'string') {
      setLocalValue(newValue);
      if (property) {
        const parsed = parseValueFromInput(newValue, property.type);
        onChange({ fixedValue: parsed });
      }
    } else {
      // Direct value from FormElementFactory (e.g., boolean, number, array)
      onChange({ fixedValue: newValue });
      setLocalValue(String(newValue));
    }
  };

  const handlePropertyReferenceChange = (refProperty: Property | null) => {
    const defaultAggregationType = resolveDefaultAggregationType(refProperty);
    onChange({ 
      propertyReference: refProperty,
      aggregationType: refProperty ? defaultAggregationType : null,
    });
  };

  const handleAggregationTypeChange = (aggregationTypeName: string) => {
    onChange({ aggregationType: aggregationTypeName });
  };

  const aggregationOptions = useMemo(
    () =>
      aggregationTypes.map((type) => {
        const rawSymbol = String(type.symbol || '').trim();
        const isIconSymbol = symbolLooksLikeIconName(rawSymbol);
        return {
          id: type.name,
          value: type.name,
          label: `${!isIconSymbol && rawSymbol ? `${rawSymbol} ` : ''}${type.title}`,
          icon: isIconSymbol ? rawSymbol : undefined,
        };
      }),
    [aggregationTypes]
  );
  const fixedDateValue = useMemo(() => {
    if (property?.type !== 'date') return undefined;
    if (condition.fixedValue == null || condition.fixedValue === '') return undefined;
    const date = new Date(String(condition.fixedValue));
    return Number.isNaN(date.getTime()) ? undefined : date;
  }, [condition.fixedValue, property?.type]);
  const fixedDateDisplay = useMemo(() => {
    if (property?.type !== 'date') return '';
    if (typeof condition.fixedValue === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(condition.fixedValue.trim())) {
      return condition.fixedValue.trim();
    }
    if (!fixedDateValue) return '';
    const yyyy = fixedDateValue.getFullYear();
    const mm = String(fixedDateValue.getMonth() + 1).padStart(2, '0');
    const dd = String(fixedDateValue.getDate()).padStart(2, '0');
    return `${yyyy}-${mm}-${dd}`;
  }, [condition.fixedValue, fixedDateValue, property?.type]);
  const parsedDynamic = parseDynamicDateExpression(condition.fixedValue);
  const dynamicPreviewDate = resolveDynamicDateExpression(condition.fixedValue);
  const dynamicPreviewLabel = formatDynamicDateExpression(condition.fixedValue);
  const offsetDynamic =
    parsedDynamic.kind === 'offset'
      ? parsedDynamic
      : { offset: 0, direction: 'plus' as const, unit: 'days' as const };

  const renderDynamicDateValue = (compactLayout: boolean) => {
    const parsed = parseDynamicDateExpression(condition.fixedValue);
    const subKind = parsed.kind === 'dayOfMonth' ? 'dom' : 'offset';
    return (
      <div
        className={cn(
          'rounded-md border border-dashed border-slate-300 dark:border-slate-700',
          compactLayout ? 'space-y-1 p-2' : 'space-y-2 p-3'
        )}
      >
        <ToggleGroup
          config={{ name: `dyn-date-kind-${condition.id}`, label: '' }}
          type="single"
          options={[
            { id: 'offset', label: 'Date offset' },
            { id: 'dom', label: 'Day of month' },
          ]}
          value={subKind}
          onChange={(value) => {
            if (typeof value !== 'string' || !value) return;
            if (value === 'offset') {
              onChange({ fixedValue: buildDynamicDateExpression(0, 'plus') });
            } else {
              onChange({ fixedValue: buildDayOfMonthExpression('jalali', 1, 5) });
            }
          }}
          size={compactLayout ? 'sm' : 'md'}
          className="w-full"
        />

        {parsed.kind === 'dayOfMonth' ? (
          <div className="space-y-2">
            <div>
              <label className="mb-1 block text-[10px] font-medium text-slate-600 dark:text-slate-400">
                Calendar type
              </label>
              <Select
                options={[
                  { id: 'jalali', value: 'jalali', label: 'Shamsi (Jalali)' },
                  { id: 'gregorian', value: 'gregorian', label: 'Gregorian' },
                ]}
                value={parsed.calendar}
                onValueChange={(cal) => {
                  if (cal === 'jalali' || cal === 'gregorian') {
                    handleDayOfMonthCalendar(cal);
                  }
                }}
                allowClear={false}
                placeholder="Calendar…"
                config={{ name: `dyn-dom-cal-${condition.id}`, label: '' }}
                size={compactLayout ? 'sm' : 'md'}
                className="w-full"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="mb-1 block text-[10px] font-medium text-slate-600 dark:text-slate-400">
                  From day
                </label>
                <NumberInput
                  config={{ name: `dyn-dom-min-${condition.id}`, label: '' }}
                  min={1}
                  max={31}
                  value={parsed.minDay}
                  onChange={(v) => {
                    const n = Math.min(31, Math.max(1, Math.floor(Number(v ?? 1))));
                    handleDayOfMonthRange(n, parsed.maxDay);
                  }}
                />
              </div>
              <div>
                <label className="mb-1 block text-[10px] font-medium text-slate-600 dark:text-slate-400">
                  To day
                </label>
                <NumberInput
                  config={{ name: `dyn-dom-max-${condition.id}`, label: '' }}
                  min={1}
                  max={31}
                  value={parsed.maxDay}
                  onChange={(v) => {
                    const n = Math.min(31, Math.max(1, Math.floor(Number(v ?? 31))));
                    handleDayOfMonthRange(parsed.minDay, n);
                  }}
                />
              </div>
            </div>
            <p className="text-[11px] leading-snug text-slate-500 dark:text-slate-400">
              Uses the field date’s day-of-month in the chosen calendar (e.g. Shamsi 1401-09-03 → day 3). With
              &quot;Equals&quot;, the rule passes when that day is between From and To (inclusive).
            </p>
          </div>
        ) : (
          <div className="flex min-w-0 flex-nowrap items-center gap-1.5 overflow-x-auto pb-0.5">
            <div
              className={cn(
                'inline-flex h-9 shrink-0 items-center rounded-xl border border-slate-300 bg-slate-100 px-3 font-medium text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200',
                compactLayout ? 'text-xs' : 'text-sm'
              )}
            >
              Today
            </div>
            <MinusPositiveToggle
              value={offsetDynamic.direction}
              onChange={(direction) => handleDynamicDateChange({ direction })}
              compact
              className="h-9 shrink-0"
            />
            <NumberInputAnimated
              min={0}
              step={1}
              value={offsetDynamic.offset}
              onChange={(value) => handleDynamicDateChange({ offset: Number(value ?? 0) })}
              className={cn('h-9 shrink-0', compactLayout ? 'w-20' : 'w-28')}
              digitMinCh={2}
              digitMaxCh={4}
              digitMotion={{ duration: 0.12, y: 6 }}
            />
            <div className="w-[6.75rem] shrink-0">
              <Select
                options={[
                  { id: 'days', value: 'days', label: 'Days' },
                  { id: 'months', value: 'months', label: 'Months' },
                ]}
                value={offsetDynamic.unit}
                onValueChange={(unit) => {
                  if (unit === 'days' || unit === 'months') {
                    handleDynamicDateChange({ unit });
                  }
                }}
                allowClear={false}
                enableSearch={false}
                placeholder="Unit…"
                config={{ name: `dyn-offset-unit-${condition.id}`, label: '' }}
                size="md"
                className="!h-9 rounded-xl"
              />
            </div>
          </div>
        )}

        <div
          className={cn(
            'text-slate-600 dark:text-slate-300',
            compactLayout ? 'text-[11px]' : 'text-xs'
          )}
        >
          Preview: {dynamicPreviewLabel || 'Today'}
          {parsed.kind === 'offset' && dynamicPreviewDate ? ` (${dynamicPreviewDate})` : ''}
        </div>
      </div>
    );
  };

  if (!requiresValue) {
    return compact ? (
      <div className="h-8 px-2 rounded-md border border-dashed border-slate-300 dark:border-slate-700 text-xs text-slate-500 italic flex items-center">
        No value needed
      </div>
    ) : (
      <div className="space-y-2">
        <label className="text-xs font-medium text-slate-700 dark:text-slate-300">Value</label>
        <div className="text-xs text-slate-500 dark:text-slate-400 italic">
          This operator does not require a value
        </div>
      </div>
    );
  }

  if (!property) {
    return compact ? (
      <div className="h-8 px-2 rounded-md border border-dashed border-slate-300 dark:border-slate-700 text-xs text-slate-500 italic flex items-center truncate">
        Select property first
      </div>
    ) : (
      <div className="space-y-2">
        <label className="text-xs font-medium text-slate-700 dark:text-slate-300">Value</label>
        <div className="text-xs text-slate-500 dark:text-slate-400 italic">
          Please select a property first
        </div>
      </div>
    );
  }

  if (compact) {
    return (
      <div className="space-y-1">
        <ToggleGroup
          config={{ name: `value-type-${condition.id}`, label: '' }}
          type="single"
          options={[
            { id: 'fixed', label: 'Fixed' },
            { id: 'property', label: 'Property' },
            ...(property.type === 'date' ? [{ id: 'dynamic', label: 'Dynamic' }] : []),
          ]}
          value={condition.valueType}
          onChange={(value) => {
            if (typeof value === 'string' && value) {
              handleValueTypeChange(value as ValueType);
            }
          }}
          size="sm"
          className={cn('w-full', error ? 'border-red-500' : '')}
        />
        {condition.valueType === 'fixed' ? (
          fieldConfig ? (
            <FormElementFactory
              key={`${condition.id}-${property.fieldId}-${wantsMembershipMultiselect ? 'mem' : '1'}`}
              field={fieldConfig}
              value={condition.fixedValue}
              onChange={handleFixedValueChange}
              error={error}
              disabled={false}
            />
          ) : (
            // Fallback to basic input if field config not available
            property.type === 'boolean' ? (
              <div className="flex items-center gap-2">
                <Switch
                  config={{ name: `bool-${condition.id}`, label: '' }}
                  value={condition.fixedValue === true}
                  compact
                  onChange={(checked) => onChange({ fixedValue: Boolean(checked) })}
                />
                <span className="text-xs">{condition.fixedValue ? 'Yes' : 'No'}</span>
              </div>
            ) : (
              property.type === 'number' ? (
                <NumberInput
                  config={{ name: `number-${condition.id}`, label: '' }}
                  value={typeof condition.fixedValue === 'number' ? condition.fixedValue : Number(localValue || 0)}
                  onChange={(value) => handleFixedValueChange(value)}
                  error={error}
                />
              ) : property.type === 'date' ? (
                <div className="space-y-1">
                  <DatePickerCalendar
                    mode="single"
                    showApply={false}
                    allowChangeCalendar
                    showPresets
                    value={fixedDateValue}
                    onChange={(value) => {
                      if (value instanceof Date) {
                        onChange({ fixedValue: formatDateForStorage(value) });
                      } else {
                        onChange({ fixedValue: '' });
                      }
                    }}
                    placeholder="Select date..."
                    error={error}
                  />
                  {fixedDateDisplay && (
                    <div className="text-[11px] text-slate-600 dark:text-slate-300">
                      Selected: {fixedDateDisplay}
                    </div>
                  )}
                </div>
              ) : (
                <TextInput
                  config={{ name: `text-${condition.id}`, label: '' }}
                  value={localValue}
                  onChange={(value) => handleFixedValueChange(String(value ?? ''))}
                  placeholder="Value..."
                  error={error}
                />
              )
            )
          )
        ) : condition.valueType === 'property' ? (
          <div className="space-y-1">
            <SchemaFieldSelector
              value={condition.propertyReference}
              onChange={handlePropertyReferenceChange}
              defaultSchemaId={lockedSchemaId || condition.property?.schemaId}
              lockedSchemaId={lockedSchemaId}
              excludePropertyId={property.id}
              error={error}
              required
              compact
            />
            {condition.propertyReference && (
              <Select
                options={aggregationOptions}
                value={condition.aggregationType || ''}
                onValueChange={handleAggregationTypeChange}
                allowClear={false}
                placeholder="Select aggregation..."
                config={{ name: `aggregation-${condition.id}`, label: '' }}
                size="sm"
                className={cn(error ? 'border-red-500' : '')}
              />
            )}
          </div>
        ) : property.type === 'date' ? (
          renderDynamicDateValue(true)
        ) : null}
        {error && <div className="text-xs text-red-500">{error}</div>}
      </div>
    );
  }

  return (
    <div className="space-y-2">
      <div>
        <label className="text-xs font-medium text-slate-700 dark:text-slate-300 mb-1 block">
          Value Type
        </label>
        <ToggleGroup
          config={{ name: `value-type-${condition.id}`, label: '' }}
          type="single"
          options={[
            { id: 'fixed', label: 'Fixed' },
            { id: 'property', label: 'Property' },
            ...(property.type === 'date' ? [{ id: 'dynamic', label: 'Dynamic' }] : []),
          ]}
          value={condition.valueType}
          onChange={(value) => {
            if (typeof value === 'string' && value) {
              handleValueTypeChange(value as ValueType);
            }
          }}
          className={cn('w-full', error ? 'border-red-500' : '')}
        />
      </div>

      {condition.valueType === 'fixed' ? (
        <div className="space-y-1">
          {fieldConfig ? (
            <FormElementFactory
              key={`${condition.id}-${property.fieldId}-${wantsMembershipMultiselect ? 'mem' : '1'}`}
              field={fieldConfig}
              value={condition.fixedValue}
              onChange={handleFixedValueChange}
              error={error}
              disabled={false}
            />
          ) : (
            // Fallback to basic inputs if field config not available
            property.type === 'boolean' ? (
              <div className="flex items-center space-x-2">
                <Switch
                  config={{ name: `bool-${condition.id}`, label: '' }}
                  value={condition.fixedValue === true}
                  onChange={(checked) => onChange({ fixedValue: Boolean(checked) })}
                />
                <span className="text-xs">{condition.fixedValue ? 'Yes' : 'No'}</span>
              </div>
            ) : property.type === 'array' ? (
              <>
                <FormTextarea
                  config={{ name: `array-${condition.id}`, label: '', placeholder: 'Enter values separated by commas...' }}
                  value={localValue}
                  onChange={(value) => handleFixedValueChange(String(value ?? ''))}
                  className={`text-xs ${error ? 'border-red-500' : ''}`}
                  rows={2}
                />
                {error && <div className="text-xs text-red-500">{error}</div>}
              </>
            ) : (
              property.type === 'number' ? (
                <NumberInput
                  config={{ name: `number-${condition.id}`, label: '' }}
                  value={typeof condition.fixedValue === 'number' ? condition.fixedValue : Number(localValue || 0)}
                  onChange={(value) => handleFixedValueChange(value)}
                  error={error}
                />
              ) : property.type === 'date' ? (
                <div className="space-y-1">
                  <DatePickerCalendar
                    mode="single"
                    showApply={false}
                    allowChangeCalendar
                    showToday
                    showPresets
                    value={fixedDateValue}
                    onChange={(value) => {
                      if (value instanceof Date) {
                        onChange({ fixedValue: formatDateForStorage(value) });
                      } else {
                        onChange({ fixedValue: '' });
                      }
                    }}
                    placeholder="Select date..."
                    error={error}
                  />
                  {fixedDateDisplay && (
                    <div className="text-xs text-slate-600 dark:text-slate-300">
                      Selected: {fixedDateDisplay}
                    </div>
                  )}
                </div>
              ) : (
                <TextInput
                  config={{ name: `text-${condition.id}`, label: '' }}
                  value={localValue}
                  onChange={(value) => handleFixedValueChange(String(value ?? ''))}
                  placeholder={`Enter ${property.type} value`}
                  error={error}
                />
              )
            )
          )}
          {error && <div className="text-xs text-red-500">{error}</div>}
        </div>
      ) : condition.valueType === 'property' ? (
        <div className="space-y-2">
          <SchemaFieldSelector
            value={condition.propertyReference}
            onChange={handlePropertyReferenceChange}
            defaultSchemaId={lockedSchemaId || condition.property?.schemaId}
            lockedSchemaId={lockedSchemaId}
            excludePropertyId={property.id}
            error={error}
            required
          />
          {condition.propertyReference && (
            <div>
              <label className="text-xs font-medium text-slate-700 dark:text-slate-300 mb-1 block">
                Aggregation Type
              </label>
              <Select
                options={aggregationOptions}
                value={condition.aggregationType || ''}
                onValueChange={handleAggregationTypeChange}
                allowClear={false}
                placeholder="Select aggregation type..."
                config={{ name: `aggregation-${condition.id}`, label: '' }}
                size="md"
                className={cn(error ? 'border-red-500' : '')}
              />
            </div>
          )}
        </div>
      ) : property.type === 'date' ? (
        renderDynamicDateValue(false)
      ) : null}
    </div>
  );
}

