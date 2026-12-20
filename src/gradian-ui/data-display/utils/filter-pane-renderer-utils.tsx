'use client';

/**
 * Renders operator selector + value input for a single filter row based on field component type.
 * Uses filter-strategy for operators; value UI is type-specific (TextInput, NumberInput, FormElementFactory, Select).
 */

import React, { useEffect, useMemo } from 'react';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Checkbox } from '@/components/ui/checkbox';
import type { FormField } from '@/gradian-ui/schema-manager/types/form-schema';
import {
  getFilterStrategy,
  getComponentTypeFromField,
  isListFilterOperator,
  isTextMatchFilterOperator,
} from './filter-strategy';
import { TextInput } from '@/gradian-ui/form-builder/form-elements/components/TextInput';
import { NumberInput } from '@/gradian-ui/form-builder/form-elements/components/NumberInput';
import { FormElementFactory } from '@/gradian-ui/form-builder/form-elements/components/FormElementFactory';
import { DatePickerCalendar } from '@/gradian-ui/form-builder/form-elements/components/DatePickerCalendar';
import { cn } from '@/lib/utils';
import { useLanguageStore } from '@/stores/language.store';
import { formatLocalDateIso, parseLocalDateIso } from '@/gradian-ui/shared/utils/date-utils';
import { getDefaultLanguage, getT, isRTL } from '@/gradian-ui/shared/utils/translation-utils';
import { TRANSLATION_KEYS } from '@/gradian-ui/shared/translations';

const BOOLEAN_OPTIONS = [
  { id: 'false', label: 'False' },
  { id: 'true', label: 'True' },
] as const;

export interface FilterPaneRendererProps {
  field: FormField | null;
  operator: string;
  value: unknown;
  onOperatorChange: (operator: string) => void;
  onValueChange: (value: unknown) => void;
  disabled?: boolean;
  className?: string;
  /** When true, only render the value control (parent owns operator UI). */
  hideOperatorControls?: boolean;
}

const NO_VALUE_OPERATORS = new Set([
  'is_empty',
  'is_not_empty',
  'is_blank',
  'is_not_blank',
  'is_null',
  'is_not_null',
]);

/** Shared width for number and date inputs in filter pane so they align and are large enough. */
const FILTER_PANE_INPUT_CLASS = 'min-w-44 w-44 !h-10 !min-h-10';

/** Number range value shape for between / exact. */
export interface NumberRangeValue {
  from?: number;
  to?: number;
}

/** Date range value shape for between / exact (ISO date strings). */
export interface DateRangeValue {
  from?: string;
  to?: string;
}

/**
 * Ensure between bounds stay ordered: from <= to.
 * - Changing `from` past `to` lifts `to` to match.
 * - Changing `to` before `from` lowers `from` to match.
 * Partial ranges (only one side) are left alone.
 */
export function ensureOrderedNumberRange(
  range: NumberRangeValue,
  changed: 'from' | 'to' | 'both' = 'both',
): NumberRangeValue {
  const from = range.from;
  const to = range.to;
  if (
    from == null ||
    to == null ||
    Number.isNaN(from) ||
    Number.isNaN(to) ||
    from <= to
  ) {
    return range;
  }
  if (changed === 'from') return { from, to: from };
  if (changed === 'to') return { from: to, to };
  return { from: to, to: from };
}

/** Same ordering rule for ISO date/datetime strings. */
export function ensureOrderedDateRange(
  range: DateRangeValue,
  changed: 'from' | 'to' | 'both' = 'both',
): DateRangeValue {
  const from = range.from;
  const to = range.to;
  if (!from || !to) return range;
  const fromMs = Date.parse(from);
  const toMs = Date.parse(to);
  if (!Number.isFinite(fromMs) || !Number.isFinite(toMs) || fromMs <= toMs) {
    return range;
  }
  if (changed === 'from') return { from, to: from };
  if (changed === 'to') return { from: to, to };
  return { from: to, to: from };
}

function coerceNumberBound(raw: unknown): number | undefined {
  if (raw == null || typeof raw === 'boolean') {
    return undefined;
  }
  // Unwrap accidental nested {from,to} (ask_graph IR double-wrap).
  let current: unknown = raw;
  for (let i = 0; i < 4; i++) {
    if (
      current != null &&
      typeof current === 'object' &&
      !Array.isArray(current) &&
      ('from' in (current as object) || 'to' in (current as object))
    ) {
      const obj = current as { from?: unknown; to?: unknown };
      current = obj.from ?? obj.to;
      continue;
    }
    break;
  }
  if (current == null || typeof current === 'boolean' || typeof current === 'object') {
    return undefined;
  }
  const n = typeof current === 'number' ? current : Number(String(current).trim());
  return Number.isFinite(n) ? n : undefined;
}

function parseNumberRange(value: unknown): NumberRangeValue {
  if (value == null) return {};
  // Partial ranges are valid while editing between (only from or only to set).
  if (typeof value === 'object' && !Array.isArray(value) && ('from' in value || 'to' in value)) {
    const v = value as { from?: unknown; to?: unknown };
    return {
      from: coerceNumberBound(v.from),
      to: coerceNumberBound(v.to),
    };
  }
  const n = coerceNumberBound(value);
  if (n !== undefined) return { from: n, to: n };
  return {};
}

export function FilterPaneRenderer({
  field,
  operator,
  value,
  onOperatorChange,
  onValueChange,
  disabled = false,
  className,
  hideOperatorControls = false,
}: FilterPaneRendererProps) {
  const language = useLanguageStore((s) => s.language) ?? getDefaultLanguage();
  const defaultLang = getDefaultLanguage();
  const componentType = useMemo(
    () => (field ? getComponentTypeFromField(field) : 'text'),
    [field]
  );
  const strategy = useMemo(() => getFilterStrategy(componentType), [componentType]);

  const numberLike = ['number', 'slider', 'rating'].includes(componentType);
  const dateLike = ['date', 'date-input', 'date-picker-calendar', 'datetime', 'datetime-local', 'datetime-input', 'datetime-picker-calendar'].includes(componentType);
  const selectLike = [
    'select',
    'multi-select-legacy',
    'multi-select',
    'multiselect',
    'checkbox-list',
    'toggle-group',
    'radio',
    'picker',
    'popup-picker',
    'tag-input',
    'tag',
    'language-selector',
    'language',
  ].includes(componentType);
  const booleanLike = ['checkbox', 'toggle', 'switch'].includes(componentType);
  const textMatchOperator = isTextMatchFilterOperator(operator);
  const listOperator = isListFilterOperator(operator);

  // For filter value controls, match field/operator height (h-10) and avoid
  // FormElementFactory compact placeholder labels that add extra vertical space.
  const filterFieldConfig = useMemo((): FormField | null => {
    if (!field) return null;
    const prevMeta =
      field.metadata && typeof field.metadata === 'object'
        ? (field.metadata as Record<string, unknown>)
        : {};
    const base = {
      ...field,
      label: '',
      size: 'md',
      hideCompactPlaceholderLabel: true,
      metadata: {
        ...prevMeta,
        size: 'md',
        hideCompactPlaceholderLabel: true,
      },
    } as FormField;

    // In list / not in list → multi; equals / not equals → single
    if (selectLike) {
      const allowMultiselect = listOperator;
      const nextComponent =
        listOperator &&
        ['select', 'radio', 'toggle-group'].includes(componentType)
          ? 'multi-select'
          : base.component;
      return {
        ...base,
        component: nextComponent,
        allowMultiselect,
        metadata: {
          ...((base.metadata as Record<string, unknown> | undefined) ?? {}),
          allowMultiselect,
        },
      } as FormField;
    }
    return base;
  }, [field, componentType, selectLike, listOperator]);

  const useExactMatchCheckbox = numberLike || dateLike || (!selectLike && !booleanLike);

  const labelExactMatch = getT(TRANSLATION_KEYS.LABEL_EXACT_VALUE, language, defaultLang);
  const dir = language && isRTL(language) ? 'rtl' : 'ltr';

  return (
    <div
      className={cn(
        hideOperatorControls
          ? 'flex w-full min-w-0 items-stretch'
          : 'flex w-full min-w-0 flex-row flex-wrap items-center gap-2 sm:gap-3 max-sm:flex-col max-sm:items-stretch',
        className,
      )}
      dir={dir}
    >
      {!hideOperatorControls && useExactMatchCheckbox && (
        <label className="flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-400 whitespace-nowrap shrink-0">
          <Checkbox
            checked={operator === 'eq'}
            onCheckedChange={(c) => onOperatorChange(c === true ? 'eq' : (numberLike || dateLike ? 'between' : 'contains'))}
            disabled={disabled}
          />
          {labelExactMatch}
        </label>
      )}
      {!hideOperatorControls && !useExactMatchCheckbox && (selectLike || booleanLike) && (
        <Select
          dir={dir}
          value={operator}
          onValueChange={onOperatorChange}
          disabled={disabled}
        >
          <SelectTrigger className="h-8 w-[140px] text-xs shrink-0" dir={dir}>
            <SelectValue placeholder={getT(TRANSLATION_KEYS.PLACEHOLDER_OPERATOR, language, defaultLang)} />
          </SelectTrigger>
          <SelectContent dir={dir}>
            {strategy.operators.map((op) => (
              <SelectItem key={op.id} value={op.id} dir={dir}>
                {op.symbol != null ? `${op.symbol} ` : ''}{op.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      )}

      {numberLike && (
        <NumberFilterValue
          value={value}
          onChange={onValueChange}
          disabled={disabled}
          operator={operator}
          onOperatorChange={onOperatorChange}
          field={field}
        />
      )}
      {dateLike && (
        <DateFilterValue
          value={value}
          onChange={onValueChange}
          disabled={disabled}
          operator={operator}
          onOperatorChange={onOperatorChange}
          field={field}
        />
      )}
      {!numberLike && !dateLike && selectLike && textMatchOperator && (
        <div className="min-w-32 flex-1">
          <TextInput
            config={field ? { ...field, label: '' } : { id: '', name: '', label: '', sectionId: '', component: 'text' }}
            value={typeof value === 'string' ? value : value != null ? String(value) : ''}
            onChange={(v) => onValueChange(v ?? '')}
            disabled={disabled}
            className="!h-10 !min-h-10 w-full"
          />
        </div>
      )}
      {!numberLike && !dateLike && selectLike && !textMatchOperator && field && filterFieldConfig && (
        <div className="flex w-full min-w-0 flex-1 items-stretch [&_.nx-form-element]:w-full [&_[data-picker-track]]:min-h-10">
          <FormElementFactory
            field={filterFieldConfig}
            value={value}
            onChange={onValueChange}
            disabled={disabled}
            className="w-full min-w-0 min-h-10"
          />
        </div>
      )}
      {!numberLike && !dateLike && booleanLike && (
        <BooleanFilterValue
          value={value}
          onChange={onValueChange}
          disabled={disabled}
          placeholderOperator={getT(TRANSLATION_KEYS.PLACEHOLDER_SELECT, language, defaultLang)}
          dir={dir}
        />
      )}
      {!numberLike && !dateLike && !selectLike && !booleanLike && (
        <div className="min-w-32 flex-1">
          <TextInput
            config={field ? { ...field, label: '' } : { id: '', name: '', label: '', sectionId: '', component: 'text' }}
            value={typeof value === 'string' ? value : value != null ? String(value) : ''}
            onChange={(v) => onValueChange(v ?? '')}
            disabled={disabled}
            className="!h-10 !min-h-10 w-full"
          />
        </div>
      )}
    </div>
  );
}

function NumberFilterValue({
  value,
  onChange,
  disabled,
  operator,
  onOperatorChange,
  field,
}: {
  value: unknown;
  onChange: (v: unknown) => void;
  disabled: boolean;
  operator: string;
  onOperatorChange: (op: string) => void;
  field: FormField | null;
}) {
  const language = useLanguageStore((s) => s.language) ?? getDefaultLanguage();
  const defaultLang = getDefaultLanguage();
  const labelFrom = getT(TRANSLATION_KEYS.LABEL_FROM, language, defaultLang);
  const labelTo = getT(TRANSLATION_KEYS.LABEL_TO, language, defaultLang);

  const range = parseNumberRange(value);
  const isBetween = operator === 'between';
  const exact = !isBetween;

  useEffect(() => {
    if (!isBetween) return;
    const ordered = ensureOrderedNumberRange(range, 'both');
    if (ordered.from !== range.from || ordered.to !== range.to) {
      onChange(ordered);
    }
  }, [isBetween, range.from, range.to, onChange]);

  const config = useMemo(
    () =>
      field
        ? {
            ...field,
            label: '', // Row already shows translated field label; avoid duplicate
            useThousandSeparator: false, // avoid blur/format issues in filter pane
            validation: (field as any).validation,
          }
        : { id: '', name: '', label: '', sectionId: '', component: 'number' as const },
    [field]
  );

  const orderedRange = isBetween ? ensureOrderedNumberRange(range, 'both') : range;

  const handleFromChange = (v: string | number) => {
    const n = typeof v === 'number' ? v : v === '' ? undefined : Number(v);
    if (exact) {
      onChange(n != null && !Number.isNaN(n) ? { from: n, to: n } : undefined);
    } else {
      const nextRange = ensureOrderedNumberRange({ ...range, from: n }, 'from');
      onChange(nextRange);
      if (nextRange.from != null && !Number.isNaN(nextRange.from) && nextRange.to != null && !Number.isNaN(nextRange.to) && operator !== 'between') {
        onOperatorChange('between');
      }
    }
  };

  const handleToChange = (v: string | number) => {
    const n = typeof v === 'number' ? v : v === '' ? undefined : Number(v);
    const nextRange = ensureOrderedNumberRange({ ...range, to: n }, 'to');
    onChange(nextRange);
    if (nextRange.from != null && !Number.isNaN(nextRange.from) && nextRange.to != null && !Number.isNaN(nextRange.to) && operator !== 'between') {
      onOperatorChange('between');
    }
  };

  const fromVal = orderedRange.from ?? '';
  const toVal = orderedRange.to ?? '';

  return (
    <div className="flex flex-row flex-wrap items-center gap-2 sm:gap-3 max-sm:flex-col max-sm:items-stretch">
      <div className="flex flex-row items-center gap-1.5 min-w-0 shrink-0">
        {!exact && <span className="text-xs text-slate-500 dark:text-slate-400 whitespace-nowrap">{labelFrom}</span>}
        <NumberInput
          key="number-from"
          config={config}
          value={fromVal}
          onChange={handleFromChange}
          disabled={disabled}
          max={isBetween && orderedRange.to != null ? orderedRange.to : undefined}
          className={FILTER_PANE_INPUT_CLASS}
        />
      </div>
      {isBetween && (
        <>
          <span className="text-xs text-slate-500">–</span>
          <div className="flex flex-row items-center gap-1.5 min-w-0 shrink-0">
            <span className="text-xs text-slate-500 dark:text-slate-400 whitespace-nowrap">{labelTo}</span>
            <NumberInput
              key="number-to"
              config={config}
              value={toVal}
              onChange={handleToChange}
              disabled={disabled}
              min={orderedRange.from != null ? orderedRange.from : undefined}
              className={FILTER_PANE_INPUT_CLASS}
            />
          </div>
        </>
      )}
      {!isBetween && !exact && (
        <div className="flex flex-row items-center gap-1.5 min-w-0 shrink-0">
          <span className="text-xs text-slate-500 dark:text-slate-400 whitespace-nowrap">{labelTo}</span>
          <NumberInput
            key="number-to-alt"
            config={config}
            value={toVal}
            onChange={handleToChange}
            disabled={disabled}
            className={FILTER_PANE_INPUT_CLASS}
          />
        </div>
      )}
    </div>
  );
}

function coerceDateBound(raw: unknown): string | undefined {
  if (raw == null) return undefined;
  if (raw instanceof Date && !Number.isNaN(raw.getTime())) {
    // Local calendar day — never UTC-slice (Iran midnight → previous UTC date).
    return formatLocalDateIso(raw);
  }
  if (typeof raw === 'string') {
    const s = raw.trim();
    // Guard against accidental String(object) corruption in URL/state.
    if (!s || s === '[object Object]') return undefined;
    return s;
  }
  return undefined;
}

/** Exported for unit tests — partial {from}/{to} must not become "[object Object]". */
export function parseDateRange(value: unknown): DateRangeValue {
  if (value == null) return {};
  // Partial ranges are valid while editing between (only from or only to set).
  if (
    typeof value === 'object' &&
    !Array.isArray(value) &&
    ('from' in value || 'to' in value)
  ) {
    const v = value as { from?: unknown; to?: unknown };
    return {
      from: coerceDateBound(v.from),
      to: coerceDateBound(v.to),
    };
  }
  if (typeof value === 'string') {
    const s = value.trim();
    if (!s || s === '[object Object]') return {};
    return { from: s, to: s };
  }
  return {};
}

function DateFilterValue({
  value,
  onChange,
  disabled,
  operator,
  onOperatorChange,
  field,
}: {
  value: unknown;
  onChange: (v: unknown) => void;
  disabled: boolean;
  operator: string;
  onOperatorChange: (op: string) => void;
  field: FormField | null;
}) {
  const language = useLanguageStore((s) => s.language) ?? getDefaultLanguage();
  const defaultLang = getDefaultLanguage();
  const labelFrom = getT(TRANSLATION_KEYS.LABEL_FROM, language, defaultLang);
  const labelTo = getT(TRANSLATION_KEYS.LABEL_TO, language, defaultLang);

  const range = parseDateRange(value);
  const isBetween = operator === 'between';
  const exact = !isBetween;
  const componentType = field ? getComponentTypeFromField(field) : 'date';
  const isDateTime = ['datetime', 'datetime-local', 'datetime-input', 'datetime-picker-calendar'].includes(componentType);

  useEffect(() => {
    if (!isBetween) return;
    const ordered = ensureOrderedDateRange(range, 'both');
    if (ordered.from !== range.from || ordered.to !== range.to) {
      onChange(ordered);
    }
  }, [isBetween, range.from, range.to, onChange]);

  const orderedRange = isBetween ? ensureOrderedDateRange(range, 'both') : range;

  const fromDate = orderedRange.from ? parseLocalDateIso(orderedRange.from) : undefined;
  const toDate = orderedRange.to ? parseLocalDateIso(orderedRange.to) : undefined;

  const handleFromChange = (d: Date | undefined) => {
    const str = d ? (isDateTime ? d.toISOString() : formatLocalDateIso(d)) : undefined;
    if (!isBetween) {
      onChange(str != null ? { from: str, to: str } : undefined);
    } else {
      const nextRange = ensureOrderedDateRange({ ...range, from: str }, 'from');
      onChange(nextRange);
      if (nextRange.from && nextRange.to && operator !== 'between') {
        onOperatorChange('between');
      }
    }
  };

  const handleToChange = (d: Date | undefined) => {
    const str = d ? (isDateTime ? d.toISOString() : formatLocalDateIso(d)) : undefined;
    const nextRange = ensureOrderedDateRange({ ...range, to: str }, 'to');
    onChange(nextRange);
    if (nextRange.from && nextRange.to && operator !== 'between') {
      onOperatorChange('between');
    }
  };

  return (
    <div className="flex flex-row flex-wrap items-center gap-2 sm:gap-3 max-sm:flex-col max-sm:items-stretch">
      <div className="flex flex-row items-center gap-1.5 min-w-0 shrink-0">
        {!exact && <span className="text-xs text-slate-500 dark:text-slate-400 whitespace-nowrap">{labelFrom}</span>}
        <DatePickerCalendar
          key="date-from"
          mode="single"
          timeInput={isDateTime}
          showApply={isDateTime}
          value={fromDate}
          onChange={(v) => handleFromChange(v instanceof Date ? v : undefined)}
          disabled={disabled}
          showPresets={true}
          allowChangeCalendar={true}
          maxDate={isBetween ? toDate : undefined}
          className={FILTER_PANE_INPUT_CLASS}
        />
      </div>
      {isBetween && (
        <>
          <span className="text-xs text-slate-500">–</span>
          <div className="flex flex-row items-center gap-1.5 min-w-0 shrink-0">
            <span className="text-xs text-slate-500 dark:text-slate-400 whitespace-nowrap">{labelTo}</span>
            <DatePickerCalendar
              key="date-to"
              mode="single"
              timeInput={isDateTime}
              showApply={isDateTime}
              value={toDate}
              onChange={(v) => handleToChange(v instanceof Date ? v : undefined)}
              disabled={disabled}
              showPresets={true}
              allowChangeCalendar={true}
              minDate={fromDate}
              className={FILTER_PANE_INPUT_CLASS}
            />
          </div>
        </>
      )}
    </div>
  );
}

function BooleanFilterValue({
  value,
  onChange,
  disabled,
  placeholderOperator,
  dir,
}: {
  value: unknown;
  onChange: (v: unknown) => void;
  disabled: boolean;
  placeholderOperator: string;
  dir?: 'rtl' | 'ltr';
}) {
  const normalized =
    value === true || value === 'true'
      ? 'true'
      : value === false || value === 'false'
        ? 'false'
        : '';
  return (
    <Select
      dir={dir}
      value={normalized || ''}
      onValueChange={(v) => {
        if (v === 'true') onChange(true);
        else if (v === 'false') onChange(false);
        else onChange(undefined);
      }}
      disabled={disabled}
    >
      <SelectTrigger className="h-10 min-h-10 min-w-[100px] text-xs" dir={dir}>
        <SelectValue placeholder={placeholderOperator} />
      </SelectTrigger>
      <SelectContent dir={dir}>
        {BOOLEAN_OPTIONS.map((o) => (
          <SelectItem key={o.id} value={o.id} dir={dir}>
            {o.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
