'use client';

import React, { forwardRef, useImperativeHandle, useMemo, useRef, useState } from 'react';
import { PasswordInputProps, FormElementRef } from '../types';
import { cn, validateField } from '../../../shared/utils';
import { baseInputClasses, getLabelClasses,
  inputErrorBorderClasses,
} from '../utils/field-styles';
import { Eye, EyeOff } from 'lucide-react';
import { loggingCustom } from '@/gradian-ui/shared/utils/logging-custom';
import { LogType } from '@/gradian-ui/shared/configs/log-config';
import { useLanguageStore } from '@/stores/language.store';
import { getT, getDefaultLanguage } from '@/gradian-ui/shared/utils/translation-utils';
import { TRANSLATION_KEYS } from '@/gradian-ui/shared/translations';
import { FONT_SIZE_FOR_TEXTS } from '@/gradian-ui/shared/configs/ui-config';
import {
  getPasswordPreviewFieldName,
  hasPersistedReversiblePasswordValue,
  isPasswordReversible,
} from '@/gradian-ui/shared/utils/password-utils';

export const PasswordInput = forwardRef<FormElementRef, PasswordInputProps>(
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
      touched: _touched,
      formData,
      ...props
    },
    ref
  ) => {
    const inputRef = useRef<HTMLInputElement>(null);
    const [showPassword, setShowPassword] = useState(false);
    const language = useLanguageStore((s) => s.language) ?? getDefaultLanguage();
    const defaultLang = getDefaultLanguage();

    const reversible = isPasswordReversible(config);
    const fieldName = config?.name || 'password';
    const passwordPreview =
      reversible && typeof formData?.[getPasswordPreviewFieldName(fieldName)] === 'string'
        ? (formData[getPasswordPreviewFieldName(fieldName)] as string)
        : undefined;

    const hasPersistedPassword = useMemo(
      () =>
        reversible &&
        hasPersistedReversiblePasswordValue(value, passwordPreview) &&
        !String(value ?? '').trim(),
      [reversible, value, passwordPreview]
    );

    useImperativeHandle(ref, () => ({
      focus: () => inputRef.current?.focus(),
      blur: () => inputRef.current?.blur(),
      validate: () => {
        if (hasPersistedPassword) return true;
        if (!config?.validation) return true;
        const result = validateField(value, config.validation);
        return result.isValid;
      },
      reset: () => onChange?.(''),
      getValue: () => value,
      setValue: (newValue) => onChange?.(newValue),
    }));

    const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
      onChange?.(e.target.value);
    };

    const inputClasses = cn(
      baseInputClasses,
      FONT_SIZE_FOR_TEXTS,
      'pe-10 text-start',
      error
        ? inputErrorBorderClasses
        : '',
      className
    );

    const fieldLabel = config?.label;
    const fieldPlaceholder =
      placeholder ||
      config?.placeholder ||
      (hasPersistedPassword && passwordPreview
        ? passwordPreview
        : getT(TRANSLATION_KEYS.AUTH_PLACEHOLDER_PASSWORD, language, defaultLang));

    if (!config) {
      loggingCustom(LogType.CLIENT_LOG, 'error', 'PasswordInput: config is required');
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
          <input
            ref={inputRef}
            id={fieldName}
            name={fieldName}
            type={showPassword ? 'text' : 'password'}
            value={value ?? ''}
            onChange={handleChange}
            onBlur={() => onBlur?.()}
            onFocus={() => onFocus?.()}
            placeholder={fieldPlaceholder}
            maxLength={maxLength || config.validation?.maxLength}
            minLength={minLength || config.validation?.minLength}
            required={
              !hasPersistedPassword &&
              (required ?? config.validation?.required ?? false)
            }
            disabled={disabled}
            // Create/edit entity forms store credentials for other accounts — never hint
            // the browser to autofill the signed-in user's current password.
            autoComplete={reversible ? 'off' : 'new-password'}
            dir="ltr"
            className={inputClasses}
            {...props}
          />
          <button
            type="button"
            onClick={() => setShowPassword(!showPassword)}
            className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-300 focus:outline-none"
            tabIndex={-1}
            aria-label={showPassword ? 'Hide password' : 'Show password'}
          >
            {showPassword ? (
              <EyeOff className="h-4 w-4" />
            ) : (
              <Eye className="h-4 w-4" />
            )}
          </button>
        </div>
        {error && (
          <p className="mt-1 text-xs text-red-600 dark:text-red-400" role="alert">
            {error}
          </p>
        )}
        {config.validation?.maxLength && !hasPersistedPassword && (
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 text-end">
            {String(value ?? '').length}/{config.validation.maxLength}
          </p>
        )}
        {reversible && hasPersistedPassword && (
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Leave blank to keep the current password. Enter a new value to replace it.
          </p>
        )}
      </div>
    );
  }
);

PasswordInput.displayName = 'PasswordInput';
