'use client';

import React, { forwardRef, useImperativeHandle, useMemo, useRef, useState } from 'react';
import { KeyRound } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { ApiKeyInputProps, FormElementRef } from '../types';
import { cn, validateField } from '../../../shared/utils';
import { baseInputClasses, getLabelClasses,
  inputErrorBorderClasses,
} from '../utils/field-styles';
import { CopyContent } from './CopyContent';
import { loggingCustom } from '@/gradian-ui/shared/utils/logging-custom';
import { LogType } from '@/gradian-ui/shared/configs/log-config';
import {
  generateGradianApiKey,
  getApiKeyPreviewFieldName,
  hasPersistedApiKeyValue,
  truncateApiKeyForDisplay,
} from '@/gradian-ui/shared/utils/api-key-utils';

export const ApiKeyInput = forwardRef<FormElementRef, ApiKeyInputProps>(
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
      className,
      touched: _touched,
      readOnly: _readOnly,
      formData,
      canCopy: _canCopy = false,
    },
    ref
  ) => {
    const inputRef = useRef<HTMLInputElement>(null);
    const [generatedLocally, setGeneratedLocally] = useState(false);

    const fieldName = config?.name || 'apiKey';
    const previewFieldName = getApiKeyPreviewFieldName(fieldName);
    const apiKeyPreview =
      typeof formData?.[previewFieldName] === 'string'
        ? (formData[previewFieldName] as string)
        : undefined;

    const hasPersistedKey = useMemo(
      () => hasPersistedApiKeyValue(value, apiKeyPreview) && !generatedLocally,
      [value, apiKeyPreview, generatedLocally]
    );

    const displayValue = useMemo(() => {
      if (hasPersistedKey) {
        return apiKeyPreview || truncateApiKeyForDisplay(String(value));
      }
      if (generatedLocally && value) {
        return String(value);
      }
      return '';
    }, [hasPersistedKey, apiKeyPreview, generatedLocally, value]);

    const showGenerate = !hasPersistedKey && !disabled;
    const showCopy = Boolean(value) && !hasPersistedKey;
    const hasTrailingActions = showGenerate || showCopy;

    useImperativeHandle(ref, () => ({
      focus: () => inputRef.current?.focus(),
      blur: () => inputRef.current?.blur(),
      validate: () => {
        if (hasPersistedKey) return true;
        if (!config?.validation) return true;
        const result = validateField(value, config.validation);
        return result.isValid;
      },
      reset: () => {
        setGeneratedLocally(false);
        onChange?.('');
      },
      getValue: () => value,
      setValue: (newValue) => onChange?.(newValue),
    }));

    const handleGenerate = () => {
      const next = generateGradianApiKey();
      setGeneratedLocally(true);
      onChange?.(next);
    };

    const inputClasses = cn(
      baseInputClasses,
      'direction-auto text-xs font-mono',
      error
        ? inputErrorBorderClasses
        : '',
      hasTrailingActions && displayValue
        ? showGenerate && showCopy
          ? 'pr-20'
          : 'pr-10'
        : '',
      className
    );

    const fieldLabel = config?.label;

    if (!config) {
      loggingCustom(LogType.CLIENT_LOG, 'error', 'ApiKeyInput: config is required');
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
        {!hasPersistedKey && config.caption && (
          <p
            className="text-xs font-normal leading-snug text-slate-400 dark:text-slate-500 mt-0.5 mb-1.5 opacity-90"
            dir="ltr"
          >
            {config.caption}
          </p>
        )}
        <div className="relative flex items-center">
          <input
            ref={inputRef}
            id={fieldName}
            name={fieldName}
            type="text"
            value={displayValue}
            readOnly
            onChange={() => {}}
            onBlur={onBlur}
            onFocus={onFocus}
            placeholder={
              showGenerate
                ? 'Click generate to create an API key'
                : undefined
            }
            required={
              !hasPersistedKey &&
              (required ?? config.validation?.required ?? false)
            }
            disabled={disabled}
            autoComplete="off"
            dir="ltr"
            className={inputClasses}
          />
          <div className="absolute right-1 top-1/2 -translate-y-1/2 flex items-center gap-1">
            {showCopy && (
              <CopyContent content={String(value)} disabled={disabled} />
            )}
            {showGenerate && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={handleGenerate}
                className="h-7 px-2 hover:bg-violet-100 hover:text-violet-600"
                title="Generate API key"
                aria-label="Generate API key"
                tabIndex={-1}
              >
                <KeyRound className="h-4 w-4" />
              </Button>
            )}
          </div>
        </div>
        {error && (
          <p className="mt-1 text-xs text-red-600 dark:text-red-400" role="alert">
            {error}
          </p>
        )}
        {generatedLocally && !hasPersistedKey && (
          <p className="mt-1 text-xs text-amber-600 dark:text-amber-400">
            Copy this key now. After saving, it will only be shown in masked form.
          </p>
        )}
      </div>
    );
  }
);

ApiKeyInput.displayName = 'ApiKeyInput';
