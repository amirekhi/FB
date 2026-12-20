'use client';

import React, { useMemo } from 'react';
import {
  Select as UiSelect,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Button } from '@/components/ui/button';
import { X } from 'lucide-react';
import {
  Select as FieldSelect,
  type SelectOption,
} from '@/gradian-ui/form-builder/form-elements/components/Select';
import { ToggleGroup } from '@/gradian-ui/form-builder/form-elements/components/ToggleGroup';
import type { FormField, FormSchema } from '@/gradian-ui/schema-manager/types/form-schema';
import type { FilterCondition } from '@/gradian-ui/data-display/types';
import { FilterPaneRenderer } from '@/gradian-ui/data-display/utils/filter-pane-renderer-utils';
import {
  getComponentTypeFromField,
  getFilterStrategy,
  isListFilterOperator,
  isTextMatchFilterOperator,
} from '@/gradian-ui/data-display/utils/filter-strategy';
import { operatorRequiresValue } from '@/gradian-ui/data-display/utils/filter-group.util';
import { parseDynamicDateExpression } from '@/domains/business-rule-engine/utils/business-rule-dynamic-calculations';
import { getDefaultLanguage, getT, isRTL } from '@/gradian-ui/shared/utils/translation-utils';
import { useLanguageStore } from '@/stores/language.store';
import { TRANSLATION_KEYS } from '@/gradian-ui/shared/translations';
import { cn } from '@/lib/utils';
import { DynamicDateFilterValue } from './DynamicDateFilterValue';

const DATE_LIKE_COMPONENTS = new Set([
  'date',
  'date-input',
  'date-picker-calendar',
  'datetime',
  'datetime-local',
  'datetime-input',
  'datetime-picker-calendar',
]);

const OPERATOR_LABEL_KEYS: Record<string, string> = {
  eq: TRANSLATION_KEYS.LIST_FILTER_OP_EQ,
  neq: TRANSLATION_KEYS.LIST_FILTER_OP_NEQ,
  ne: TRANSLATION_KEYS.LIST_FILTER_OP_NEQ,
  contains: TRANSLATION_KEYS.LIST_FILTER_OP_CONTAINS,
  starts_with: TRANSLATION_KEYS.LIST_FILTER_OP_STARTS_WITH,
  startsWith: TRANSLATION_KEYS.LIST_FILTER_OP_STARTS_WITH,
  ends_with: TRANSLATION_KEYS.LIST_FILTER_OP_ENDS_WITH,
  endsWith: TRANSLATION_KEYS.LIST_FILTER_OP_ENDS_WITH,
  is_blank: TRANSLATION_KEYS.LIST_FILTER_OP_IS_BLANK,
  is_empty: TRANSLATION_KEYS.LIST_FILTER_OP_IS_BLANK,
  is_not_blank: TRANSLATION_KEYS.LIST_FILTER_OP_IS_NOT_BLANK,
  is_not_empty: TRANSLATION_KEYS.LIST_FILTER_OP_IS_NOT_BLANK,
  is_null: TRANSLATION_KEYS.LIST_FILTER_OP_IS_NULL,
  is_not_null: TRANSLATION_KEYS.LIST_FILTER_OP_IS_NOT_NULL,
  gt: TRANSLATION_KEYS.LIST_FILTER_OP_GT,
  gte: TRANSLATION_KEYS.LIST_FILTER_OP_GTE,
  lt: TRANSLATION_KEYS.LIST_FILTER_OP_LT,
  lte: TRANSLATION_KEYS.LIST_FILTER_OP_LTE,
  between: TRANSLATION_KEYS.LIST_FILTER_OP_BETWEEN,
  in: TRANSLATION_KEYS.LIST_FILTER_OP_IN,
  not_in: TRANSLATION_KEYS.LIST_FILTER_OP_NOT_IN,
};

export type FilterFieldOption = {
  id: string;
  name: string;
  label: string;
  category?: string;
};

export type FilterConditionRowProps = {
  condition: FilterCondition;
  fieldOptions: FilterFieldOption[];
  getFieldByColumn: (column: string) => FormField | null;
  onChange: (updates: Partial<FilterCondition>) => void;
  onRemove: () => void;
  invalid?: boolean;
  schema?: FormSchema | null;
  /** Business-rule dialog: Fixed / Dynamic date value modes. */
  enableDynamicDate?: boolean;
};

export function FilterConditionRow({
  condition,
  fieldOptions,
  getFieldByColumn,
  onChange,
  onRemove,
  invalid,
  enableDynamicDate = false,
}: FilterConditionRowProps) {
  const language = useLanguageStore((s) => s.language) ?? getDefaultLanguage();
  const defaultLang = getDefaultLanguage();
  const rtl = Boolean(language && isRTL(language));
  const dir = rtl ? 'rtl' : 'ltr';

  const field = useMemo(
    () => (condition.column ? getFieldByColumn(condition.column) : null),
    [condition.column, getFieldByColumn],
  );

  const strategy = useMemo(() => {
    const componentType = field ? getComponentTypeFromField(field) : 'text';
    return getFilterStrategy(componentType);
  }, [field]);

  const componentType = field ? getComponentTypeFromField(field) : 'text';
  const isDateLikeField = DATE_LIKE_COMPONENTS.has(componentType);
  const isDynamicDateValue =
    enableDynamicDate &&
    (condition.valueType === 'dynamic' ||
      parseDynamicDateExpression(condition.value).isDynamic);
  const showDynamicDateMode = enableDynamicDate && isDateLikeField && operatorRequiresValue(condition.operator);
  const usesTextMatchValue = isTextMatchFilterOperator(condition.operator);
  const usesListValue = isListFilterOperator(condition.operator);
  /** Pickers / multi-value controls need a wider value track (2 cols on lg+). */
  const isWideValue =
    showDynamicDateMode ||
    (!usesTextMatchValue &&
      (usesListValue ||
        [
          'picker',
          'popup-picker',
          'select',
          'multi-select',
          'multi-select-legacy',
          'multiselect',
          'checkbox-list',
          'tag-input',
          'tag',
          'language-selector',
          'language',
        ].includes(componentType)));

  /** Recipe IR may use field name (`part`) while options are keyed by field id. */
  const selectedFieldOptionId = useMemo(() => {
    const column = String(condition.column || '').trim();
    if (!column) return undefined;
    const byId = fieldOptions.find((f) => f.id === column);
    if (byId) return byId.id;
    const byName = fieldOptions.find((f) => f.name === column);
    if (byName) return byName.id;
    if (field?.id && fieldOptions.some((f) => f.id === field.id)) return field.id;
    return column;
  }, [condition.column, field?.id, fieldOptions]);

  const selectOptions = useMemo<SelectOption[]>(() => {
    const options = fieldOptions.map((f) => ({
      id: f.id,
      value: f.id,
      label: f.label,
      category: f.category,
    }));
    const column = String(condition.column || '').trim();
    if (
      column &&
      !fieldOptions.some((f) => f.id === column || f.name === column) &&
      !(field?.id && fieldOptions.some((f) => f.id === field.id))
    ) {
      const orphanLabel =
        (typeof field?.label === 'string' && field.label.trim()) ||
        (typeof field?.name === 'string' && field.name.trim()) ||
        column;
      options.push({
        id: column,
        value: column,
        label: orphanLabel,
        category: undefined,
      });
    }
    return options;
  }, [fieldOptions, condition.column, field]);

  const operatorLabel = (opId: string, fallback: string) => {
    const key = OPERATOR_LABEL_KEYS[opId];
    if (!key) return fallback;
    return getT(key, language, defaultLang) || fallback;
  };

  const selectFieldPlaceholder = getT(
    TRANSLATION_KEYS.LIST_FILTER_SELECT_FIELD,
    language,
    defaultLang,
  );

  const handleFieldChange = (column: string | undefined) => {
    const nextColumn = String(column ?? '').trim();
    if (!nextColumn) {
      onChange({ column: '', operator: 'eq', value: undefined, valueType: undefined });
      return;
    }
    const nextField = getFieldByColumn(nextColumn);
    const nextComponentType = nextField ? getComponentTypeFromField(nextField) : 'text';
    const nextStrategy = getFilterStrategy(nextComponentType);
    const nextIsDate = DATE_LIKE_COMPONENTS.has(nextComponentType);
    onChange({
      column: nextColumn,
      operator: nextStrategy.defaultOperator,
      value: undefined,
      valueType:
        enableDynamicDate && nextIsDate && condition.valueType === 'dynamic'
          ? 'dynamic'
          : undefined,
    });
  };

  const handleValueModeChange = (mode: string) => {
    if (mode === 'dynamic') {
      onChange({
        valueType: 'dynamic',
        value:
          parseDynamicDateExpression(condition.value).isDynamic
            ? condition.value
            : 'today',
      });
      return;
    }
    onChange({
      valueType: undefined,
      value: parseDynamicDateExpression(condition.value).isDynamic
        ? undefined
        : condition.value,
    });
  };

  const controlHeightClass = 'h-10 min-h-10 max-h-10 box-border';

  return (
    <div
      className={cn(
        'grid w-full min-w-0 gap-2 rounded-xl border border-s-[3px] bg-white p-3 shadow-sm sm:gap-3 sm:p-3.5',
        'dark:bg-slate-950/80',
        // Align controls to top so multi-select value growth doesn't vertically center-shift the row
        isWideValue && condition.column ? 'items-start' : 'items-center',
        // Mobile: field + remove on first row; op/value full width below
        'grid-cols-[minmax(0,1fr)_auto]',
        condition.column
          ? isWideValue
            ? // Picker / multi-value: field | operator | remove, then value full-width
              'sm:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)_auto]'
            : // Compact value: field | operator | value | remove
              'sm:grid-cols-[minmax(8rem,11rem)_minmax(7rem,10rem)_minmax(0,1fr)_auto]'
          : 'sm:grid-cols-[minmax(9rem,14rem)_minmax(0,1fr)_auto]',
        invalid
          ? 'border-red-300 border-s-red-500 dark:border-red-500/60 dark:border-s-red-400'
          : 'border-slate-200/90 border-s-slate-400 dark:border-slate-700 dark:border-s-slate-500',
      )}
      dir={dir}
    >
      <div className="flex h-10 min-w-0 max-sm:col-start-1 max-sm:row-start-1 items-center">
        <FieldSelect
          config={{ id: 'filter-field', name: 'filterField', label: '' }}
          value={selectedFieldOptionId}
          onValueChange={handleFieldChange}
          options={selectOptions}
          placeholder={selectFieldPlaceholder}
          enableSearch
          sortAtoZ
          enableGrouping
          sortGroups
          allowClear={false}
          truncateOptionLabels
          animateOptions={false}
          size="md"
          className={cn(controlHeightClass, 'w-full rounded-xl text-xs')}
          contentClassName="rounded-2xl"
        />
      </div>

      {condition.column ? (
        <>
          <div
            className={cn(
              'flex h-10 min-w-0 items-center max-sm:col-span-2',
              isWideValue && 'sm:col-start-2 sm:row-start-1',
            )}
            dir={dir}
          >
            <UiSelect
              dir={dir}
              value={condition.operator}
              onValueChange={(operator) => onChange({ operator, value: undefined })}
            >
              <SelectTrigger
                className={cn(controlHeightClass, 'w-full rounded-xl text-xs')}
                dir={dir}
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent dir={dir}>
                {strategy.operators.map((op) => (
                  <SelectItem key={op.id} value={op.id} dir={dir}>
                    {operatorLabel(op.id, op.label)}
                  </SelectItem>
                ))}
              </SelectContent>
            </UiSelect>
          </div>

          <div
            className={cn(
              'flex min-h-10 w-full min-w-0 max-w-full flex-col gap-2 overflow-x-hidden max-sm:col-span-2',
              // Full-width value row under field/operator for pickers / dynamic dates
              isWideValue && 'sm:col-span-3 sm:col-start-1 sm:row-start-2',
            )}
            dir={dir}
          >
            {showDynamicDateMode ? (
              <ToggleGroup
                config={{ name: `filter-value-mode-${condition.id}`, label: '' }}
                type="single"
                options={[
                  { id: 'fixed', label: 'Fixed' },
                  { id: 'dynamic', label: 'Dynamic' },
                ]}
                value={isDynamicDateValue ? 'dynamic' : 'fixed'}
                onChange={(value) => {
                  if (typeof value === 'string' && value) handleValueModeChange(value);
                }}
                size="sm"
                className="w-full max-w-xs"
              />
            ) : null}
            {operatorRequiresValue(condition.operator) ? (
              isDynamicDateValue ? (
                <DynamicDateFilterValue
                  id={condition.id}
                  value={condition.value}
                  onChange={(expression) =>
                    onChange({ valueType: 'dynamic', value: expression })
                  }
                />
              ) : (
                <FilterPaneRenderer
                  field={field}
                  operator={condition.operator}
                  value={condition.value}
                  onOperatorChange={(operator) =>
                    onChange({ operator, value: undefined, valueType: undefined })
                  }
                  onValueChange={(value) => onChange({ value, valueType: undefined })}
                  hideOperatorControls
                  className="w-full min-w-0 max-w-full"
                />
              )
            ) : null}
          </div>
        </>
      ) : (
        <p className="min-w-0 py-2 text-sm text-muted-foreground max-sm:col-span-2 sm:col-auto">
          {selectFieldPlaceholder}
        </p>
      )}

      <Button
        type="button"
        variant="ghost"
        size="sm"
        className={cn(
          controlHeightClass,
          'w-10 shrink-0 justify-self-end p-0 text-slate-400 hover:text-red-600',
          isWideValue && condition.column ? 'self-start' : 'self-center',
          'max-sm:col-start-2 max-sm:row-start-1',
          isWideValue && condition.column && 'sm:col-start-3 sm:row-start-1',
        )}
        onClick={onRemove}
        aria-label={getT(TRANSLATION_KEYS.BUTTON_DELETE, language, defaultLang)}
      >
        <X className="h-4 w-4" />
      </Button>
    </div>
  );
}
