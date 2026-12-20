'use client';

// Radio Group Component

import React, { forwardRef, useImperativeHandle, useRef } from 'react';
import { RadioProps, FormElementRef } from '../types';
import { cn, validateField } from '../../../shared/utils';
import { getLabelClasses } from '../utils/field-styles';
import { extractFirstId, normalizeOptionArray, NormalizedOption } from '../utils/option-normalizer';
import { useOptionsFromUrl } from '../hooks/useOptionsFromUrl';
import { useReferenceBasedOptionSource } from '../hooks/useReferenceBasedOptionSource';
import { sortNormalizedOptions, SortType } from '@/gradian-ui/shared/utils/sort-utils';
import { useLanguageStore } from '@/stores/language.store';
import { getDefaultLanguage, resolveDisplayLabel } from '@/gradian-ui/shared/utils/translation-utils';
import { resolveLocalizedField } from '@/gradian-ui/shared/utils/localization';
import { Skeleton } from '@/components/ui/skeleton';

function getOptionDisplayLabel(raw: unknown, lang: string | undefined, defaultLang: string): string {
  if (raw == null) return '';
  if (typeof raw === 'string') return resolveDisplayLabel(raw, lang, defaultLang);
  return resolveLocalizedField(raw as Parameters<typeof resolveLocalizedField>[0], lang ?? defaultLang, defaultLang);
}

export const RadioGroup = forwardRef<FormElementRef, RadioProps>(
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
      options = [],
      direction = 'vertical',
      className,
      sourceUrl,
      queryParams,
      transform,
      sortType = null,
      ...props
    },
    ref
  ) => {
    const groupRef = useRef<HTMLDivElement>(null);

    const {
      effectiveSourceUrl,
      effectiveColumnMap,
      effectiveQueryParams,
      isLoadingQueryParams,
    } = useReferenceBasedOptionSource({
      config,
      sourceUrl,
      queryParams,
    });

    const {
      options: urlOptions,
      isLoading: isLoadingOptions,
      error: optionsError,
    } = useOptionsFromUrl({
      sourceUrl: effectiveSourceUrl,
      enabled: Boolean(effectiveSourceUrl) && !isLoadingQueryParams,
      transform,
      queryParams: effectiveQueryParams,
      columnMap: effectiveColumnMap,
      skipLookupContext: true,
    });

    const resolvedOptions = effectiveSourceUrl ? urlOptions : options;

    useImperativeHandle(ref, () => ({
      focus: () => {
        const firstRadio = groupRef.current?.querySelector('input[type="radio"]') as HTMLInputElement;
        firstRadio?.focus();
      },
      blur: () => {
        const activeElement = document.activeElement as HTMLInputElement;
        if (activeElement?.type === 'radio') {
          activeElement.blur();
        }
      },
      validate: () => {
        if (!config.validation) return true;
        const result = validateField(value, config.validation);
        return result.isValid;
      },
      reset: () => onChange?.(''),
      getValue: () => value,
      setValue: (newValue) => onChange?.(newValue),
    }));

    const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
      const newValue = e.target.value;
      onChange?.(newValue);
    };

    const handleBlur = () => {
      onBlur?.();
    };

    const handleFocus = () => {
      onFocus?.();
    };

    const groupClasses = cn(
      'space-y-2',
      direction === 'horizontal' && 'flex flex-wrap gap-4 space-y-0',
      className
    );

    const normalizedOptions: NormalizedOption[] = sortNormalizedOptions(
      normalizeOptionArray(resolvedOptions),
      sortType
    );

    const language = useLanguageStore((s) => s.getLanguage?.()) ?? undefined;
    const defaultLang = getDefaultLanguage();
    const resolvedValue = extractFirstId(value);

    return (
      <div className="w-full">
        {config.label && (
          <fieldset>
            <legend
              dir="auto"
              className={getLabelClasses({ error: Boolean(error), required, disabled })}
            >
              {resolveDisplayLabel(config.label, language ?? undefined, defaultLang)}
            </legend>
            {isLoadingOptions ? (
              <div className="py-2 space-y-2">
                {Array.from({ length: 4 }).map((_, index) => (
                  <div key={index} className="flex items-center space-x-2">
                    <Skeleton className="h-4 w-4 rounded-full" />
                    <Skeleton className="h-3 w-28" />
                  </div>
                ))}
              </div>
            ) : optionsError ? (
              <div className="text-xs text-red-600 py-2">{optionsError}</div>
            ) : (
              <div ref={groupRef} className={groupClasses} {...props}>
                {normalizedOptions.map((option, index) => (
                <div key={option.id ?? index} className="flex items-center">
                  <input
                    id={`${config.name}-${option.id ?? index}`}
                    name={config.name}
                    type="radio"
                    value={option.id}
                    checked={resolvedValue === option.id}
                    onChange={handleChange}
                    onBlur={handleBlur}
                    onFocus={handleFocus}
                    required={required ?? config.validation?.required ?? false}
                    disabled={disabled || option.disabled}
                    className={cn(
                      // Base styles matching checkbox.tsx (lines 14-15) - adapted for radio
                      'peer h-4 w-4 shrink-0 rounded-full border border-violet-500 bg-background ring-offset-background',
                      'transition-all duration-200',
                      'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2',
                      'disabled:cursor-not-allowed disabled:opacity-50',
                      // Checked state - radio uses white circle instead of checkmark
                      'checked:bg-violet-500 checked:border-violet-500 checked:shadow-sm',
                      'checked:after:content-[""] checked:after:absolute checked:after:left-1/2 checked:after:top-1/2',
                      'checked:after:-translate-x-1/2 checked:after:-translate-y-1/2',
                      'checked:after:w-2 checked:after:h-2 checked:after:rounded-full checked:after:bg-white',
                      // Hover effect
                      'hover:border-violet-400',
                      // Error state
                      error && 'border-red-500 focus-visible:ring-red-500 hover:border-red-500',
                      // Relative positioning for after pseudo-element
                      'relative'
                    )}
                  />
                  <label
                    htmlFor={`${config.name}-${option.id ?? index}`}
                    className={cn(
                      'ms-2 text-sm font-medium',
                      error ? 'text-red-700' : 'text-slate-700',
                      (disabled || option.disabled) && 'text-slate-400'
                    )}
                  >
                    {getOptionDisplayLabel(option.label ?? option.id, language ?? undefined, defaultLang)}
                  </label>
                </div>
              ))}
              </div>
            )}
          </fieldset>
        )}
        {error && (
          <p className="mt-1 text-sm text-red-600" role="alert">
            {error}
          </p>
        )}
      </div>
    );
  }
);

RadioGroup.displayName = 'RadioGroup';
