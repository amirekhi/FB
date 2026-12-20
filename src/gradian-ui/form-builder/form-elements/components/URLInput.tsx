'use client';

// URL Input Component
// URL input with type="url" embedded

import React, { forwardRef, useImperativeHandle, useRef } from 'react';
import { TextInputProps, FormElementRef } from '../types';
import { cn, validateField } from '../../../shared/utils';
import { baseInputClasses, getLabelClasses,
  inputErrorBorderClasses,
} from '../utils/field-styles';
import { ExternalLink } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { CopyContent } from './CopyContent';
import { loggingCustom } from '@/gradian-ui/shared/utils/logging-custom';
import { LogType } from '@/gradian-ui/shared/configs/log-config';
import { useLanguageStore } from '@/stores/language.store';
import { getT, getDefaultLanguage } from '@/gradian-ui/shared/utils/translation-utils';
import { TRANSLATION_KEYS } from '@/gradian-ui/shared/translations';
import { Avatar } from './Avatar';
import { FONT_SIZE_FOR_TEXTS } from '@/gradian-ui/shared/configs/ui-config';

export const URLInput = forwardRef<FormElementRef, TextInputProps>(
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
      maxLength,
      minLength,
      className,
      touched,
      canCopy = false,
      showAvatar = false,
      ...props
    },
    ref
  ) => {
    const inputRef = useRef<HTMLInputElement>(null);
    const language = useLanguageStore((s) => s.language) ?? getDefaultLanguage();
    const defaultLang = getDefaultLanguage();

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

    const handleOpenUrl = () => {
      if (!value || typeof value !== 'string' || value.trim() === '') {
        return;
      }
      let url = value.trim();
      if (url.startsWith('/')) {
        try {
          url = new URL(url, typeof window !== 'undefined' ? window.location.origin : 'http://localhost').href;
        } catch {
          return;
        }
      } else if (!/^https?:\/\//i.test(url)) {
        url = `https://${url}`;
      }
      window.open(url, '_blank', 'noopener,noreferrer');
    };

    const inputClasses = cn(
      baseInputClasses,
      'direction-auto',
      FONT_SIZE_FOR_TEXTS,
      error
        ? inputErrorBorderClasses
        : '',
      className
    );

    const fieldName = config?.name || 'unknown';
    const fieldLabel = config?.label;
    const fieldPlaceholder = placeholder || config?.placeholder || getT(TRANSLATION_KEYS.PLACEHOLDER_ENTER_URL, language, defaultLang);
    const hasValue = value && typeof value === 'string' && value.trim() !== '';

    if (!config) {
      loggingCustom(LogType.CLIENT_LOG, 'error', 'URLInput: config is required');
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
        <div className="flex items-center gap-2">
          <div className="relative flex items-center flex-1 min-w-0" dir="ltr">
            <input
              ref={inputRef}
              id={fieldName}
              name={fieldName}
              type="text"
              inputMode="url"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              value={value ?? ''}
              onChange={handleChange}
              onBlur={handleBlur}
              onFocus={handleFocus}
              placeholder={fieldPlaceholder}
              maxLength={maxLength || config.validation?.maxLength}
              minLength={minLength || config.validation?.minLength}
              required={required ?? config.validation?.required ?? false}
              disabled={disabled}
              autoComplete="off"
              dir="ltr"
              className={cn(inputClasses, hasValue && !canCopy && 'pr-10', hasValue && canCopy && 'pr-20')}
              {...props}
            />
            <div className="absolute right-1 top-1/2 -translate-y-1/2 flex items-center gap-1">
              {canCopy && hasValue && (
                <CopyContent content={value} />
              )}
              {hasValue && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={handleOpenUrl}
                  disabled={false}
                  className="h-7 w-7 p-0 hover:bg-slate-100 hover:text-slate-700"
                  title="Open URL"
                  aria-label="Open URL"
                  tabIndex={-1}
                >
                  <ExternalLink className="h-4 w-4" />
                </Button>
              )}
            </div>
          </div>
          {showAvatar && (
            <Avatar
              src={typeof value === 'string' ? value : undefined}
              fallback={String(fieldLabel || fieldName || 'A').slice(0, 2).toUpperCase()}
              size="sm"
              variant="primary"
              className="shrink-0"
            />
          )}
        </div>
        {error && (
          <p className="mt-1 text-xs text-red-600 dark:text-red-400" role="alert">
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

URLInput.displayName = 'URLInput';

