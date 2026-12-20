'use client';

// Number Input Component
// Number input with type="number" embedded

import React, { forwardRef, useImperativeHandle, useRef, useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { NumberInputProps, FormElementRef } from '../types';
import { cn, validateField, formatNumber } from '../../../shared/utils';
import { CopyContent } from './CopyContent';
import { baseInputClasses, getLabelClasses, errorTextClasses,
  inputErrorBorderClasses,
} from '../utils/field-styles';
import { loggingCustom } from '@/gradian-ui/shared/utils/logging-custom';
import { LogType } from '@/gradian-ui/shared/configs/log-config';
import { useLanguageStore } from '@/stores/language.store';
import { getT, getDefaultLanguage, resolveSchemaFieldPlaceholder } from '@/gradian-ui/shared/utils/translation-utils';
import { TRANSLATION_KEYS } from '@/gradian-ui/shared/translations';
import { Calculator as CalculatorIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Calculator } from '@/gradian-ui/formula-engine';
import {
  formatDecimalString,
  resolveNumberInputDecimalConfig,
  resolveShowThousandSeparator,
  roundToDecimalPoints,
  truncateToDecimalPoints,
} from '../utils/field-decimal-utils';

export const NumberInput = forwardRef<FormElementRef, NumberInputProps>(
  (
    {
      config,
      value = '',
      onChange,
      onBlur,
      onFocus,
      error,
      disabled = false,
      required = false,
      placeholder,
      min,
      max,
      step,
      className,
      touched,
      canCopy = false,
      enableCalculatorInput = false,
      ...props
    },
    ref
  ) => {
    const inputRef = useRef<HTMLInputElement>(null);
    const [isFocused, setIsFocused] = useState(false);
    const [displayValue, setDisplayValue] = useState<string>('');
    const [calculatorOpen, setCalculatorOpen] = useState(false);
    const language = useLanguageStore((s) => s.language) ?? getDefaultLanguage();
    const defaultLang = getDefaultLanguage();
    const effectiveEnableCalculator = enableCalculatorInput ?? (config as any)?.enableCalculatorInput ?? false;

    const useThousandSeparator = resolveShowThousandSeparator(
      config as Record<string, unknown> | undefined,
    );

    const { decimalPoints, decimalPointIsMandatory } = resolveNumberInputDecimalConfig(config);
    const hasDecimalLimit = decimalPoints !== undefined;

    // Get component-specific config values
    const componentConfig = {
      useThousandSeparator,
      decimalPoints,
      decimalPointIsMandatory,
      allowNegative: (config as any)?.allowNegative !== false,
      min: (config as any)?.min ?? min ?? config.validation?.min,
      max: (config as any)?.max ?? max ?? config.validation?.max,
      step: (config as any)?.step ?? step ?? '1',
    };

    const normalizeNumericValue = (num: number) => {
      if (!hasDecimalLimit) return num;
      return decimalPointIsMandatory
        ? roundToDecimalPoints(num, decimalPoints)
        : truncateToDecimalPoints(num, decimalPoints);
    };

    const sanitizeNumericInput = (raw: string) => {
      let cleaned = raw.replace(/[^\d.-]/g, '');

      if (!componentConfig.allowNegative) {
        cleaned = cleaned.replace(/-/g, '');
      } else {
        const negative = cleaned.startsWith('-');
        cleaned = cleaned.replace(/-/g, '');
        if (negative) cleaned = `-${cleaned}`;
      }

      const decimalIndex = cleaned.indexOf('.');
      if (decimalIndex !== -1) {
        const integerPart = cleaned.slice(0, decimalIndex);
        let fractionalPart = cleaned.slice(decimalIndex + 1).replace(/\./g, '');
        if (decimalPoints !== undefined) {
          fractionalPart = fractionalPart.slice(0, decimalPoints);
        }
        cleaned = fractionalPart.length > 0 ? `${integerPart}.${fractionalPart}` : `${integerPart}.`;
      }

      return cleaned;
    };

    const parseNumericInput = (raw: string): number | '' => {
      if (raw === '' || raw === '-' || raw === '.' || raw === '-.') return '';
      const numValue = Number(raw);
      if (isNaN(numValue)) return '';
      return hasDecimalLimit ? normalizeNumericValue(numValue) : numValue;
    };

    const formatDisplayNumber = (num: number) => {
      const normalized = normalizeNumericValue(num);
      const formatOptions: Intl.NumberFormatOptions = { useGrouping: true };
      if (decimalPoints !== undefined) {
        formatOptions.minimumFractionDigits = decimalPointIsMandatory ? decimalPoints : 0;
        formatOptions.maximumFractionDigits = decimalPoints;
      }
      return formatNumber(normalized, formatOptions);
    };

    const formatFocusedNumber = (num: number) => {
      if (decimalPoints === undefined) return String(num);
      return formatDecimalString(num, decimalPoints, decimalPointIsMandatory);
    };

    /** While typing: keep raw text; only cap fractional length in sanitizeNumericInput. */
    const formatEditableNumber = (num: number) => {
      if (decimalPoints === undefined) return String(num);
      return formatDecimalString(num, decimalPoints, false);
    };

    const formatBlurredDisplay = (num: number) => {
      if (useThousandSeparator) {
        return formatDisplayNumber(num);
      }
      if (decimalPoints === undefined) {
        return String(num);
      }
      return formatDecimalString(num, decimalPoints, decimalPointIsMandatory);
    };

    // Initialize display value
    useEffect(() => {
      if (value === '' || value === null || value === undefined) {
        setDisplayValue('');
      } else if (typeof value === 'number') {
        setDisplayValue(formatBlurredDisplay(value));
      } else {
        setDisplayValue(String(value));
      }
    }, []); // Only run on mount

    // Update display value when value changes (only when not focused)
    useEffect(() => {
      if (!isFocused) {
        if (value === '' || value === null || value === undefined) {
          setDisplayValue('');
        } else if (typeof value === 'number') {
          setDisplayValue(formatBlurredDisplay(value));
        } else {
          setDisplayValue(String(value));
        }
      }
    }, [value, isFocused, useThousandSeparator, decimalPoints, decimalPointIsMandatory]);

    useImperativeHandle(ref, () => ({
      focus: () => inputRef.current?.focus(),
      blur: () => inputRef.current?.blur(),
      validate: () => {
        if (!config?.validation) return true;
        const result = validateField(value, config.validation);
        return result.isValid;
      },
      reset: () => onChange?.(''),
      getValue: () => value,
      setValue: (newValue) => onChange?.(newValue),
    }));

    const isIncompleteNumericInput = (raw: string) =>
      raw === '' ||
      raw === '-' ||
      raw === '.' ||
      raw === '-.' ||
      raw.endsWith('.');

    const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
      const cleanedValue = sanitizeNumericInput(e.target.value);

      if (isIncompleteNumericInput(cleanedValue)) {
        setDisplayValue(cleanedValue);
        if (cleanedValue === '' || cleanedValue === '-' || cleanedValue === '.' || cleanedValue === '-.') {
          onChange?.('');
        } else {
          const partial = Number(cleanedValue.slice(0, -1));
          onChange?.(isNaN(partial) ? '' : partial);
        }
        return;
      }

      const numValue = parseNumericInput(cleanedValue);
      // Keep raw sanitized text while typing; padding decimals on blur only.
      setDisplayValue(cleanedValue);
      onChange?.(numValue);
    };

    const handleBlur = () => {
      setIsFocused(false);
      if (value !== '' && value !== null && value !== undefined && typeof value === 'number' && !isNaN(value)) {
        setDisplayValue(formatBlurredDisplay(value));
      }
      onBlur?.();
    };

    const handleFocus = () => {
      setIsFocused(true);
      // Show editable value when focused (no thousand separators; optional mode keeps entered precision)
      if (value !== '' && value !== null && value !== undefined && typeof value === 'number' && !isNaN(value)) {
        setDisplayValue(
          decimalPointIsMandatory ? formatFocusedNumber(value) : formatEditableNumber(value),
        );
      }
      onFocus?.();
    };

    const hasValue = value !== '' && value !== null && value !== undefined && (typeof value !== 'number' || !isNaN(value));
    const inputClasses = cn(
      baseInputClasses,
      'direction-auto text-xs',
      error
        ? inputErrorBorderClasses
        : '',
      (canCopy || effectiveEnableCalculator) && (canCopy && effectiveEnableCalculator ? 'pe-20' : 'pe-10'),
      className
    );

    const handleCalculatorApply = (result: number) => {
      if (hasValue) {
        const confirmMsg = getT(TRANSLATION_KEYS.MESSAGE_CALCULATOR_REPLACE_VALUE, language, defaultLang);
        if (!window.confirm(confirmMsg)) return;
      }
      const roundedResult = hasDecimalLimit ? normalizeNumericValue(result) : result;
      onChange?.(roundedResult);
      setCalculatorOpen(false);
    };

    const fieldName = config?.name || 'unknown';
    const fieldLabel = config?.label;
    const resolvedConfigPlaceholder = resolveSchemaFieldPlaceholder(config as any, language, defaultLang);
    const fieldPlaceholder = placeholder || resolvedConfigPlaceholder || getT(TRANSLATION_KEYS.PLACEHOLDER_ENTER_NUMBER, language, defaultLang);

    if (!config) {
      loggingCustom(LogType.CLIENT_LOG, 'error', 'NumberInput: config is required');
      return null;
    }

    return (
      <div className="w-full">
        {fieldLabel && (
          <label
            htmlFor={fieldName}
            className={getLabelClasses({ error: Boolean(error), required: Boolean(required) })}
          >
            {fieldLabel}
          </label>
        )}
        <div className="relative flex items-center">
        <input
          ref={inputRef}
          id={fieldName}
          name={fieldName}
          type={useThousandSeparator ? 'text' : 'number'}
          inputMode={useThousandSeparator ? ('decimal' as const) : ('numeric' as const)}
          value={
            useThousandSeparator
              ? displayValue
              : displayValue !== ''
                ? displayValue
                : value === ''
                  ? ''
                  : typeof value === 'number' && !isNaN(value)
                    ? isFocused
                      ? decimalPointIsMandatory
                        ? formatFocusedNumber(value)
                        : formatEditableNumber(value)
                      : formatBlurredDisplay(value)
                    : String(value)
          }
          onChange={handleChange}
          onBlur={handleBlur}
          onFocus={handleFocus}
          placeholder={fieldPlaceholder}
          min={useThousandSeparator ? undefined : componentConfig.min}
          max={useThousandSeparator ? undefined : componentConfig.max}
          step={useThousandSeparator ? undefined : componentConfig.step}
          required={required ?? config.validation?.required ?? false}
          disabled={disabled}
          autoComplete="off"
          className={inputClasses}
          {...props}
          onWheel={(e) => {
            // Avoid accidental value changes when scrolling the page over a focused number input.
            e.currentTarget.blur();
          }}
        />
          <div className="absolute end-1 top-1/2 -translate-y-1/2 flex items-center gap-1">
            {canCopy && hasValue && (
              <CopyContent content={value} />
            )}
            {effectiveEnableCalculator && (
              <>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setCalculatorOpen(true)}
                  disabled={disabled}
                  className="h-7 w-7 p-0 hover:bg-violet-100 hover:text-violet-600"
                  title="Open calculator"
                  aria-label="Open calculator"
                  tabIndex={-1}
                >
                  <CalculatorIcon className="h-4 w-4" />
                </Button>
                {calculatorOpen &&
                  typeof document !== 'undefined' &&
                  createPortal(
                    <div
                      className="fixed inset-0 z-9999 flex items-center justify-center bg-black/40 pointer-events-auto"
                      style={{ isolation: 'isolate' }}
                      onClick={() => setCalculatorOpen(false)}
                      role="presentation"
                      dir="ltr"
                    >
                      <div
                        className="rounded-lg border border-slate-700 shadow-2xl overflow-hidden pointer-events-auto"
                        onClick={(e) => e.stopPropagation()}
                        role="dialog"
                        aria-modal="true"
                        aria-label="Calculator"
                      >
                        <Calculator
                          enableCalculatorInput
                          enableSign={false}
                          enableParanthesis
                          enableHistory={false}
                          initialValue={typeof value === 'number' ? value : value ?? ''}
                          onApply={handleCalculatorApply}
                          onCancel={() => setCalculatorOpen(false)}
                        />
                      </div>
                    </div>,
                    document.body
                  )}
              </>
            )}
          </div>
        </div>
        {error && (
          <p className={errorTextClasses} role="alert">
            {error}
          </p>
        )}
      </div>
    );
  }
);

NumberInput.displayName = 'NumberInput';
