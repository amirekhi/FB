'use client';

// Search Input Component

import React, { forwardRef, useImperativeHandle, useRef } from 'react';
import { SearchInputProps, FormElementRef } from '../types';
import { cn, validateField } from '../../../shared/utils';
import { Loader2, Search } from 'lucide-react';
import { baseInputClasses, getLabelClasses, errorTextClasses,
  inputErrorBorderClasses,
} from '../utils/field-styles';
import { loggingCustom } from '@/gradian-ui/shared/utils/logging-custom';
import { LogType } from '@/gradian-ui/shared/configs/log-config';
import { useLanguageStore } from '@/stores/language.store';
import { getT, getDefaultLanguage } from '@/gradian-ui/shared/utils/translation-utils';
import { TRANSLATION_KEYS } from '@/gradian-ui/shared/translations';

export const SearchInput = forwardRef<FormElementRef, SearchInputProps>(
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
      readOnly: _readOnly,
      placeholder,
      maxLength,
      minLength,
      pattern,
      className,
      touched,
      onClear,
      onKeyDown,
      loading = false,
      autoFocus,
      // Form-builder-only flags — never forward to the DOM <input>.
      canCopy: _canCopy,
      ...props
    },
    ref
  ) => {
    const inputRef = useRef<HTMLInputElement>(null);
    const language = useLanguageStore((s) => s.language) ?? getDefaultLanguage();
    const defaultLang = getDefaultLanguage();
    const searchingLabel = getT(TRANSLATION_KEYS.MESSAGE_SEARCHING, language, defaultLang);

    useImperativeHandle(ref, () => ({
      focus: () => inputRef.current?.focus(),
      blur: () => inputRef.current?.blur(),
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

    const handleClear = () => {
      onChange?.('');
      onClear?.();
      inputRef.current?.focus();
    };

    const inputClasses = cn(
      baseInputClasses,
      'direction-auto text-xs',
      error
        ? inputErrorBorderClasses
        : '',
      value && onClear ? 'ps-10 pe-10' : 'pe-10',
      className
    );

    const fieldName = (config as any).name || 'search';
    const fieldLabel = (config as any).label;
    const fieldPlaceholder = (config as any).placeholder || placeholder || getT(TRANSLATION_KEYS.PLACEHOLDER_SEARCH, language, defaultLang);
    
    if (!config) {
      loggingCustom(LogType.CLIENT_LOG, 'error', 'SearchInput: config is required');
      return null;
    }

    return (
      <div className="w-full">
        {fieldLabel && (
          <label
            htmlFor={fieldName}
            className={getLabelClasses({ error: Boolean(error), required })}
          >
            {fieldLabel}
          </label>
        )}
        <div className="relative">
          {loading ? (
            <Loader2
              className="absolute end-3 top-1/2 h-4 w-4 -translate-y-1/2 animate-spin text-slate-400 dark:text-slate-500 pointer-events-none"
              aria-hidden
            />
          ) : (
            <Search className="absolute end-3 top-1/2 transform -translate-y-1/2 text-slate-400 dark:text-slate-500 h-5 w-5 pointer-events-none" />
          )}
          <input
            ref={inputRef}
            id={fieldName}
            name={fieldName}
            type="text"
            value={value ?? ''}
            onChange={handleChange}
            onBlur={handleBlur}
            onFocus={handleFocus}
          onKeyDown={onKeyDown}
            placeholder={fieldPlaceholder}
            maxLength={maxLength || (config as any).validation?.maxLength}
            minLength={minLength || (config as any).validation?.minLength}
            pattern={pattern}
            required={required ?? (config as any).validation?.required ?? false}
            disabled={disabled}
            autoComplete="off"
            autoFocus={autoFocus}
            className={inputClasses}
            aria-busy={loading || undefined}
            aria-describedby={loading ? `${fieldName}-searching` : undefined}
            {...props}
          />
          {loading ? (
            <span id={`${fieldName}-searching`} className="sr-only">
              {searchingLabel}
            </span>
          ) : null}
          {value && onClear && (
            <button
              type="button"
              onClick={handleClear}
              className="absolute start-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:text-slate-500 dark:hover:text-slate-300 focus:outline-none focus:text-slate-600 dark:focus:text-slate-300 transition-colors"
              aria-label="Clear search"
            >
              <svg
                className="h-4 w-4"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M6 18L18 6M6 6l12 12"
                />
              </svg>
            </button>
          )}
        </div>
        {error && (
          <p className={errorTextClasses} role="alert">
            {error}
          </p>
        )}
        {config.validation?.maxLength && (
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 text-end">
            {value.length}/{config.validation.maxLength}
          </p>
        )}
      </div>
    );
  }
);

SearchInput.displayName = 'SearchInput';
