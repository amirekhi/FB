'use client';

// Text Input Component

import React, { forwardRef, useImperativeHandle, useRef, useState } from 'react';
import { TextInputProps, FormElementRef } from '../types';
import { cn, validateField } from '../../../shared/utils';
import { substantiveCharLength } from '../../../shared/utils/substantive-text.validation.util';
import {
  baseInputClasses,
  getLabelClasses,
  errorTextClasses,
  translationLockedVisualClasses,
  inputErrorBorderClasses,
} from '../utils/field-styles';
import { CopyContent } from './CopyContent';
import { TranslationDialog } from './TranslationDialog';
import { TranslationButton } from './TranslationButton';
import { loggingCustom } from '@/gradian-ui/shared/utils/logging-custom';
import { LogType } from '@/gradian-ui/shared/configs/log-config';
import { hasMeaningfulTextSelection, scrollInputIntoView } from '@/gradian-ui/shared/utils/dom-utils';
import {
  resolveFromTranslationsArray,
  isTranslationArray,
  getDefaultLanguage,
  getT,
  resolveSchemaFieldLabel,
  resolveSchemaFieldPlaceholder,
  resolveFieldTranslationLanguages,
  isRTL,
} from '@/gradian-ui/shared/utils/translation-utils';
import { useLanguageStore } from '@/stores/language.store';
import { TRANSLATION_KEYS } from '@/gradian-ui/shared/translations';
import { resolveTextControlDir } from '../utils/resolve-text-control-dir';

export const TextInput = forwardRef<FormElementRef, TextInputProps>(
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
      pattern,
      className,
      touched,
      canCopy = false,
      allowTranslation = false,
      language: languageProp,
      defaultLanguage: defaultLanguageProp,
      ...props
    },
    ref
  ) => {
    const inputRef = useRef<HTMLInputElement>(null);
    const [translationDialogOpen, setTranslationDialogOpen] = useState(false);
    const language = useLanguageStore((s) => s.language) || getDefaultLanguage();
    const appDefaultLang = defaultLanguageProp ?? getDefaultLanguage();
    const uiLanguage = languageProp ?? language;
    // Prefer field validation.defaultDisplayLanguage (e.g. Trade Name → en) over UI locale.
    const { lang, defaultLang } = allowTranslation
      ? resolveFieldTranslationLanguages(config, uiLanguage, appDefaultLang)
      : { lang: uiLanguage, defaultLang: appDefaultLang };
    const uiRtl = isRTL(language);

    const displayValue =
      allowTranslation && isTranslationArray(value)
        ? resolveFromTranslationsArray(value, lang, defaultLang)
        : typeof value === 'string'
          ? value
          : '';
    const valueForValidation = allowTranslation ? displayValue : (typeof value === 'string' ? value : '');

    useImperativeHandle(ref, () => ({
      focus: () => inputRef.current?.focus(),
      blur: () => inputRef.current?.blur(),
      validate: () => {
        if (!config.validation) return true;
        const result = validateField(valueForValidation, config.validation);
        return result.isValid;
      },
      reset: () => (allowTranslation ? onChange?.([]) : onChange?.('')),
      getValue: () => value,
      setValue: (newValue) => onChange?.(newValue),
    }));

    const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
      if (allowTranslation) return;
      onChange?.(e.target.value);
    };

    const handleBlur = () => {
      onBlur?.();
    };

    const handleFocus = (e: React.FocusEvent<HTMLInputElement>) => {
      scrollInputIntoView(e.currentTarget, { delay: 100 });
      onFocus?.();
    };

    const handleTranslationChange = (arr: Array<Record<string, string>>) => {
      onChange?.(arr);
    };

    const fieldName = (config as any).name || 'unknown';
    /** FormElementFactory clears `label` so it can render the label once above; still resolve translations for dialogs. */
    const labelRenderedExternally = (config as any).label === '';
    const resolvedFieldLabel = resolveSchemaFieldLabel(config as any, language, defaultLang);
    const fieldLabel = labelRenderedExternally ? '' : resolvedFieldLabel;
    const translationDialogTitle =
      resolvedFieldLabel || undefined;
    const fieldPlaceholder = resolveSchemaFieldPlaceholder(config as any, language, defaultLang) || undefined;
    const fieldReadOnly = (config as any).readonly ?? (config as any).readOnly ?? false;
    /** ACL / form view: open dialog read-only; editable forms get edit mode. */
    const translationViewMode = Boolean(disabled || fieldReadOnly);
    const translationMode = translationViewMode ? 'view' : 'edit';
    // Keep the control clickable when ACL disables the form (HTML disabled swallows clicks).
    const htmlDisabled = disabled && !allowTranslation;
    const htmlReadOnly = fieldReadOnly || (allowTranslation && !htmlDisabled);

    const openTranslationDialog = () => setTranslationDialogOpen(true);

    const handleTranslationFieldClick = () => {
      if (!allowTranslation) return;
      // Click fires after mouseup — skip when the user was selecting text to copy.
      if (hasMeaningfulTextSelection()) return;
      openTranslationDialog();
    };

    const showCopyButton =
      canCopy && value != null && value !== '' && (!allowTranslation || !isTranslationArray(value));
    const showTranslationButton = allowTranslation;

    // Buttons use `absolute end-*` (layout/UI direction). Input `dir` may be content-based
    // (`auto`/`ltr`), so logical `pe-*` can pad the wrong side and text slides under the icon.
    // Use physical padding on the UI inline-end side instead.
    const trailingControlCount =
      (showCopyButton ? 1 : 0) + (showTranslationButton ? 1 : 0);
    const paddingEndClass =
      trailingControlCount === 0
        ? ''
        : uiRtl
          ? trailingControlCount > 1
            ? 'pl-20'
            : 'pl-10'
          : trailingControlCount > 1
            ? 'pr-20'
            : 'pr-10';

    const translationLocked = allowTranslation ? translationLockedVisualClasses : '';

    const placeholderKey = allowTranslation
      ? TRANSLATION_KEYS.PLACEHOLDER_ENTER_TRANSLATED_VALUES
      : TRANSLATION_KEYS.PLACEHOLDER_ENTER_VALUE;
    const resolvedPlaceholder =
      (typeof placeholder === 'string' && placeholder) ||
      fieldPlaceholder ||
      getT(placeholderKey, language, defaultLang);
    const inputDir = resolveTextControlDir(language, displayValue);

    const inputClasses = cn(
      baseInputClasses,
      // Match NumberInput value size (`text-xs`), not body `FONT_SIZE_FOR_TEXTS`.
      'text-xs text-start',
      error
        ? inputErrorBorderClasses
        : '',
      paddingEndClass,
      translationLocked,
      allowTranslation && 'cursor-pointer',
      disabled && allowTranslation && 'opacity-50',
      className
    );

    if (!config) {
      loggingCustom(LogType.CLIENT_LOG, 'error', 'TextInput: config is required');
      return null;
    }

    return (
      <div className="w-full">
        {fieldLabel && (
          <label
            htmlFor={fieldName}
            className={getLabelClasses({
              error: Boolean(error),
              required,
              muted: allowTranslation,
            })}
          >
            {fieldLabel}
          </label>
        )}
        <div className="relative">
          <input
            ref={inputRef}
            id={fieldName}
            name={fieldName}
            type={(config as any).type || 'text'}
            value={displayValue}
            onChange={handleChange}
            onBlur={handleBlur}
            onFocus={handleFocus}
            onClick={handleTranslationFieldClick}
            placeholder={resolvedPlaceholder}
            maxLength={allowTranslation ? undefined : (maxLength || (config as any).validation?.maxLength)}
            // Browser minLength counts spaces; substantive minLength is enforced in validateField.
            minLength={undefined}
            pattern={pattern}
            required={required ?? (config as any).validation?.required ?? false}
            disabled={htmlDisabled}
            readOnly={htmlReadOnly}
            aria-disabled={allowTranslation ? translationViewMode : undefined}
            autoComplete="off"
            aria-invalid={error ? true : undefined}
            dir={inputDir}
            className={inputClasses}
            {...props}
          />
          {(showCopyButton || showTranslationButton) && (
            <div className="absolute end-1 top-1/2 -translate-y-1/2 flex items-center gap-0.5">
              {showCopyButton && (
                <CopyContent content={displayValue ?? ''} />
              )}
              {showTranslationButton && (
                <TranslationButton
                  onClick={openTranslationDialog}
                  mode={translationMode}
                />
              )}
            </div>
          )}
        </div>
        {error && (
          <p className={errorTextClasses} role="alert">
            {error}
          </p>
        )}
        {(config.validation?.maxLength || config.validation?.minLength) && !allowTranslation && (
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 text-end">
            {substantiveCharLength(displayValue)}
            {config.validation?.maxLength
              ? `/${config.validation.maxLength}`
              : config.validation?.minLength
                ? ` (min ${config.validation.minLength})`
                : ''}
          </p>
        )}
        {allowTranslation && (
          <TranslationDialog
            open={translationDialogOpen}
            onOpenChange={setTranslationDialogOpen}
            value={typeof value === 'string' ? value : Array.isArray(value) ? value : ''}
            onChange={translationViewMode ? undefined : handleTranslationChange}
            isTextarea={false}
            title={translationDialogTitle}
            defaultLanguage={defaultLang}
            viewMode={translationViewMode}
          />
        )}
      </div>
    );
  }
);

TextInput.displayName = 'TextInput';
