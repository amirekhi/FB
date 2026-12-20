'use client';

// Icon Input Component
// Icon input with icon preview and validation

import React, { forwardRef, useImperativeHandle, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { TextInputProps, FormElementRef } from '../types';
import { cn, validateField } from '../../../shared/utils';
import { baseInputClasses, getLabelClasses, errorTextClasses,
  inputErrorBorderClasses,
} from '../utils/field-styles';
import { IconRenderer, isValidLucideIcon } from '@/gradian-ui/shared/utils/icon-renderer';
import { CopyContent } from './CopyContent';
import { PopupPicker } from './PopupPicker';
import { Search } from 'lucide-react';
import { loggingCustom } from '@/gradian-ui/shared/utils/logging-custom';
import { LogType } from '@/gradian-ui/shared/configs/log-config';
import { useLanguageStore } from '@/stores/language.store';
import { getT, getDefaultLanguage } from '@/gradian-ui/shared/utils/translation-utils';
import { TRANSLATION_KEYS } from '@/gradian-ui/shared/translations';

export interface IconInputProps extends TextInputProps {}

export const IconInput = forwardRef<FormElementRef, IconInputProps>(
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
      className,
      touched,
      canCopy = false,
      ...props
    },
    ref
  ) => {
    const inputRef = useRef<HTMLInputElement>(null);
    const iconValue = typeof value === 'string' ? value : '';
    const isValid = isValidLucideIcon(iconValue);
    const isEmpty = !iconValue || iconValue.trim() === '';
    const language = useLanguageStore((s) => s.language) ?? getDefaultLanguage();
    const defaultLang = getDefaultLanguage();
    const shouldShowLibraryButton = config?.metadata?.disableIconLibrary !== true;
    const [isPickerOpen, setIsPickerOpen] = useState(false);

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

    if (!config) {
      loggingCustom(LogType.CLIENT_LOG, 'error', 'IconInput: config is required');
      return null;
    }

    const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
      if (shouldShowLibraryButton) return;
      const newValue = e.target.value;
      onChange?.(newValue);
    };

    const handleBlur = () => {
      onBlur?.();
    };

    const handleFocus = () => {
      onFocus?.();
    };

    const handleOpenPicker = () => {
      if (disabled || !shouldShowLibraryButton) return;
      setIsPickerOpen(true);
    };

    const handleInputKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
      if (!shouldShowLibraryButton || disabled) return;
      if (e.key === 'Tab' || e.key === 'Escape') return;
      e.preventDefault();
      if (e.key === 'Enter' || e.key === ' ') {
        handleOpenPicker();
      }
    };

    const inputClasses = cn(
      baseInputClasses,
      'h-10 direction-auto text-xs',
      error
        ? inputErrorBorderClasses
        : '',
      !isEmpty && 'ps-10',
      // Right-side cluster (library, validation, copy, preview) — match EmailInput-style padding
      isEmpty && shouldShowLibraryButton && 'pe-10',
      !isEmpty && 'pe-40',
      shouldShowLibraryButton && !disabled && 'cursor-pointer',
      className
    );

    const fieldName = config.name || 'unknown';
    const fieldLabel = config.label;
    const fieldPlaceholder =
      placeholder ||
      config.placeholder ||
      (shouldShowLibraryButton
        ? getT(TRANSLATION_KEYS.PLACEHOLDER_CLICK_TO_SELECT, language, defaultLang)
        : getT(TRANSLATION_KEYS.PLACEHOLDER_ENTER_ICON_NAME, language, defaultLang));

    return (
      <div className="w-full">
        {fieldLabel && (
          <label
            htmlFor={fieldName}
            dir="ltr"
            className={getLabelClasses({ error: Boolean(error), required })}
          >
            {fieldLabel}
          </label>
        )}
        <div className="relative flex items-center">
          {!isEmpty && (
            <div className="pointer-events-none absolute left-2 top-1/2 -translate-y-1/2 z-10">
              <div
                className={cn(
                  'h-6 w-6 rounded-full flex items-center justify-center border',
                  isValid
                    ? 'bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-200 dark:border-slate-700'
                    : 'bg-red-50 text-red-600 border-red-100 dark:bg-red-950 dark:text-red-300 dark:border-red-900'
                )}
              >
                {isValid ? (
                  <IconRenderer iconName={iconValue} className="h-3.5 w-3.5" />
                ) : (
                  <span className="text-[10px] leading-none">?</span>
                )}
              </div>
            </div>
          )}
          <input
            ref={inputRef}
            id={fieldName}
            name={fieldName}
            type="text"
            value={iconValue}
            onChange={handleChange}
            onBlur={handleBlur}
            onFocus={handleFocus}
            onClick={shouldShowLibraryButton ? handleOpenPicker : undefined}
            onKeyDown={shouldShowLibraryButton ? handleInputKeyDown : undefined}
            onPaste={shouldShowLibraryButton ? (e) => e.preventDefault() : undefined}
            placeholder={fieldPlaceholder}
            required={required ?? config.validation?.required ?? false}
            disabled={disabled}
            readOnly={shouldShowLibraryButton}
            dir="auto"
            className={inputClasses}
            aria-readonly={shouldShowLibraryButton || undefined}
            {...props}
          />
          {(shouldShowLibraryButton || (!isEmpty && !canCopy) || (canCopy && !isEmpty)) && (
            <div className="absolute right-1 top-1/2 -translate-y-1/2 flex items-center gap-1">
              {shouldShowLibraryButton && (
                <Button
                  type="button"
                  size="icon"
                  variant="ghost"
                  className="h-7 w-7 rounded-full border border-slate-200 bg-white text-xs font-semibold text-slate-600 hover:bg-slate-100 hover:text-slate-800 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
                  onClick={(e) => {
                    e.preventDefault();
                    handleOpenPicker();
                  }}
                  disabled={disabled}
                  aria-label="Open Lucide icon picker"
                  title="Browse Lucide icons"
                >
                  <Search className="h-4 w-4" />
                </Button>
              )}
              {!isEmpty && !canCopy && (
                <div className="pointer-events-none">
                  <span
                    className={cn(
                      'text-sm rounded-full px-2 py-1',
                      isValid
                        ? 'text-green-600 bg-green-100 dark:text-green-300 dark:bg-green-900/40'
                        : 'text-red-600 bg-red-100 dark:text-red-300 dark:bg-red-900/40'
                    )}
                  >
                    {isValid ? '✓' : '✗'}
                  </span>
                </div>
              )}
              {canCopy && !isEmpty && (
                <div>
                  <CopyContent content={iconValue} />
                </div>
              )}
            </div>
          )}
        </div>
        {error && (
          <p className={errorTextClasses} role="alert">
            {error}
          </p>
        )}
        {shouldShowLibraryButton && (
          <>
            <PopupPicker
              isOpen={isPickerOpen}
              onClose={() => setIsPickerOpen(false)}
              sourceUrl="/api/integrations/lucide-icons"
              pageSize={60}
              title="Select an icon"
              description="Search and select a Lucide icon."
              onSelect={async (selections, _rawItems) => {
                const selected = selections[0];
                if (selected?.id) {
                  onChange?.(selected.id);
                } else if (selected?.label) {
                  onChange?.(selected.label);
                }
              }}
              selectedIds={iconValue ? [iconValue] : []}
            />
          </>
        )}
      </div>
    );
  }
);

IconInput.displayName = 'IconInput';

