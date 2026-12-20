'use client';

// Textarea Component

import React, { forwardRef, useImperativeHandle, useRef, useState } from 'react';
import { TextareaProps, FormElementRef } from '../types';
import { cn, validateField } from '../../../shared/utils';
import { substantiveCharLength } from '../../../shared/utils/substantive-text.validation.util';
import {
  getLabelClasses,
  errorTextClasses,
  textareaBaseClasses,
  translationLockedVisualClasses,
  inputErrorBorderClasses,
} from '../utils/field-styles';
import { TranslationDialog } from './TranslationDialog';
import { ProfessionalWritingModal } from '@/gradian-ui/communication/professional-writing';
import { VoiceInputDialog } from '@/gradian-ui/communication/voice/components/VoiceInputDialog';
import { CopyContent } from './CopyContent';
import { TextareaActionButtons } from './TextareaActionButtons';
import { hasMeaningfulTextSelection, scrollInputIntoView } from '@/gradian-ui/shared/utils/dom-utils';
import {
  resolveFromTranslationsArray,
  isTranslationArray,
  getDefaultLanguage,
  resolveSchemaFieldLabel,
  resolveSchemaFieldPlaceholder,
  resolveFieldTranslationLanguages,
  getT,
  isRTL,
} from '@/gradian-ui/shared/utils/translation-utils';
import { useLanguageStore } from '@/stores/language.store';
import { TRANSLATION_KEYS } from '@/gradian-ui/shared/translations';

export const Textarea = forwardRef<FormElementRef, TextareaProps>(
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
      rows = 5,
      cols,
      resize = 'vertical',
      maxLength,
      className,
      touched,
      canCopy = true,
      allowTranslation = false,
      language: languageProp,
      defaultLanguage: defaultLanguageProp,
      aiAgentId,
      enableVoiceInput = false,
      loadingTextSwitches,
      labelClassName,
      readOnly: readOnlyProp,
      dir: dirProp,
      ...props
    },
    ref
  ) => {
    const textareaRef = useRef<HTMLTextAreaElement>(null);
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [isVoiceDialogOpen, setIsVoiceDialogOpen] = useState(false);
    const [translationDialogOpen, setTranslationDialogOpen] = useState(false);
    const language = useLanguageStore((s) => s.language) || getDefaultLanguage();
    const appDefaultLang = defaultLanguageProp ?? getDefaultLanguage();
    const uiLanguage = languageProp ?? language;
    const { lang, defaultLang } = allowTranslation
      ? resolveFieldTranslationLanguages(config, uiLanguage, appDefaultLang)
      : { lang: uiLanguage, defaultLang: appDefaultLang };

    const displayValue =
      allowTranslation && isTranslationArray(value)
        ? resolveFromTranslationsArray(value, lang, defaultLang)
        : typeof value === 'string'
          ? value
          : '';
    /** FormElementFactory clears `label` for most fields; textarea keeps its own label for the actions row. */
    const resolvedFieldLabel = resolveSchemaFieldLabel(config as any, language, defaultLang);
    const fieldLabel =
      typeof config.label === 'string' && config.label.trim() ? resolvedFieldLabel || config.label : '';
    const translationDialogTitle = resolvedFieldLabel || fieldLabel || undefined;
    const contentToCopy = allowTranslation ? displayValue : (typeof value === 'string' ? value : '');
    const valueForValidation = allowTranslation ? displayValue : (typeof value === 'string' ? value : '');
    const fieldReadOnly =
      readOnlyProp === true ||
      Boolean((config as any).readonly) ||
      Boolean((config as any).readOnly);
    /** ACL / form view: open dialog read-only; editable forms get edit mode. */
    const translationViewMode = Boolean(disabled || fieldReadOnly);
    // Keep the control clickable when ACL disables the form (HTML disabled swallows clicks).
    const htmlDisabled = disabled && !allowTranslation;
    const isReadOnly =
      fieldReadOnly || (allowTranslation && !htmlDisabled && readOnlyProp !== false);

    useImperativeHandle(ref, () => ({
      focus: () => textareaRef.current?.focus(),
      blur: () => textareaRef.current?.blur(),
      validate: () => {
        if (!config.validation) return true;
        const result = validateField(valueForValidation, config.validation);
        return result.isValid;
      },
      reset: () => (allowTranslation ? onChange?.([]) : onChange?.('')),
      getValue: () => value,
      setValue: (newValue) => onChange?.(newValue),
    }));

    const handleChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
      if (allowTranslation) return;
      onChange?.(e.target.value);
    };

    const handleBlur = () => {
      onBlur?.();
    };

    const handleFocus = (e: React.FocusEvent<HTMLTextAreaElement>) => {
      scrollInputIntoView(e.currentTarget, { delay: 100 });
      onFocus?.();
    };

    const handleAiAgentClick = (e: React.MouseEvent) => {
      e.preventDefault();
      e.stopPropagation();
      setIsModalOpen(true);
    };

    const handleApplyEnhancedText = (enhancedText: string) => {
      onChange?.(enhancedText);
      setIsModalOpen(false);
    };

    const handleVoiceInputClick = (e: React.MouseEvent) => {
      e.preventDefault();
      e.stopPropagation();
      setIsVoiceDialogOpen(true);
    };

    const handleTranslationChange = (arr: Array<Record<string, string>>) => {
      onChange?.(arr);
    };

    const openTranslationDialog = () => setTranslationDialogOpen(true);

    const handleTranslationFieldClick = () => {
      if (!allowTranslation) return;
      // Click fires after mouseup — skip when the user was selecting text to copy.
      if (hasMeaningfulTextSelection()) return;
      openTranslationDialog();
    };

    const translationLocked = allowTranslation ? translationLockedVisualClasses : '';

    // Page language owns chrome (scrollbar side). Content still uses unicode-bidi plaintext
    // so mixed LTR/RTL text aligns naturally without flipping the scrollbar.
    // Skip plaintext while empty so RTL placeholders align to the UI language start edge.
    const pageDir = isRTL(lang) ? 'rtl' : 'ltr';
    const contentDir = dirProp ?? pageDir;
    const isEmpty = !displayValue;
    const fieldPlaceholder = resolveSchemaFieldPlaceholder(config as any, lang, defaultLang) || undefined;
    const placeholderKey = allowTranslation
      ? TRANSLATION_KEYS.PLACEHOLDER_ENTER_TRANSLATED_VALUES
      : TRANSLATION_KEYS.PLACEHOLDER_ENTER_VALUE;
    const resolvedPlaceholder =
      fieldPlaceholder ||
      (typeof config.placeholder === 'string' ? config.placeholder : '') ||
      getT(placeholderKey, lang, defaultLang);
    const showCopyButton = canCopy && Boolean(contentToCopy.trim());
    const showActionButtons = Boolean(
      allowTranslation ||
        (aiAgentId && !allowTranslation) ||
        (enableVoiceInput && !allowTranslation),
    );
    const showLabelRow = Boolean(fieldLabel) || showCopyButton || showActionButtons;

    const wrapperClasses = cn(
      textareaBaseClasses,
      'p-0 overflow-hidden',
      'focus-within:outline-none focus-within:ring-1 focus-within:ring-slate-300 focus-within:ring-offset-1 focus-within:border-slate-400 dark:focus-within:ring-slate-500 dark:focus-within:border-slate-400 dark:focus-within:ring-offset-slate-900',
      error ? inputErrorBorderClasses : '',
      translationLocked,
      allowTranslation && 'cursor-pointer',
      disabled && 'opacity-50',
      disabled && !allowTranslation && 'cursor-not-allowed',
      className,
    );

    const textareaClasses = cn(
      // Match NumberInput value size (`text-xs`), not body `FONT_SIZE_FOR_TEXTS`.
      'text-xs',
      'w-full min-w-0 border-0 bg-transparent shadow-none ring-0',
      // Floor height so vertical drag-resize cannot collapse the control to 0.
      'min-h-[5rem]',
      'px-2 py-1.5 leading-relaxed text-start text-slate-900 placeholder:text-slate-400',
      'focus-visible:outline-none focus-visible:ring-0 dark:text-slate-300 dark:placeholder:text-slate-400',
      resize === 'none' && 'resize-none',
      resize === 'horizontal' && 'resize-x',
      resize === 'vertical' && 'resize-y',
      resize === 'both' && 'resize',
      allowTranslation && 'resize-none cursor-pointer',
      // unicode-bidi:plaintext keeps paragraph alignment content-aware while dir={pageDir}
      // keeps the scrollbar on the UI language side (left in RTL, right in LTR).
      // Skip when dir is forced (e.g. curl/code) so the field stays strictly LTR.
      !isEmpty && !dirProp && '[unicode-bidi:plaintext]',
    );

    const actionToolbar = (showCopyButton || showActionButtons) ? (
      <div className="flex shrink-0 items-center gap-1 print:hidden">
        <TextareaActionButtons
          allowTranslation={allowTranslation}
          disabled={disabled}
          readOnly={isReadOnly}
          translationViewMode={translationViewMode}
          aiAgentId={aiAgentId}
          enableVoiceInput={enableVoiceInput}
          value={value}
          onOpenTranslationDialog={openTranslationDialog}
          onAiAgentClick={handleAiAgentClick}
          onVoiceInputClick={handleVoiceInputClick}
        />
        {showCopyButton ? (
          <CopyContent content={contentToCopy} className="shrink-0" />
        ) : null}
      </div>
    ) : null;

    return (
      <div className="w-full">
        {showLabelRow ? (
          <div className="mb-1.5 flex items-center justify-between gap-2">
            {fieldLabel ? (
              <label
                htmlFor={config.name}
                className={cn(
                  getLabelClasses({
                    error: Boolean(error),
                    required,
                    muted: allowTranslation,
                  }),
                  'mb-0 min-w-0 flex-1',
                  labelClassName,
                )}
              >
                {fieldLabel}
              </label>
            ) : (
              <div className="min-w-0 flex-1" />
            )}
            {actionToolbar}
          </div>
        ) : null}
        <div className={cn(wrapperClasses, 'relative')} dir={contentDir}>
          <textarea
            ref={textareaRef}
            id={config.name}
            name={config.name}
            value={displayValue}
            onChange={handleChange}
            onBlur={handleBlur}
            onFocus={handleFocus}
            onClick={handleTranslationFieldClick}
            placeholder={resolvedPlaceholder}
            rows={rows}
            cols={cols}
            maxLength={allowTranslation ? undefined : (maxLength || config.validation?.maxLength)}
            // Browser minLength counts spaces; substantive minLength is enforced in validateField.
            minLength={undefined}
            required={required ?? config.validation?.required ?? false}
            disabled={htmlDisabled}
            readOnly={isReadOnly}
            aria-disabled={allowTranslation ? translationViewMode : undefined}
            aria-invalid={error ? true : undefined}
            className={textareaClasses}
            {...props}
            dir={contentDir}
          />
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
            isTextarea={true}
            title={translationDialogTitle}
            defaultLanguage={defaultLang}
            viewMode={translationViewMode}
          />
        )}
        {aiAgentId && !allowTranslation && (
          <ProfessionalWritingModal
            isOpen={isModalOpen}
            onOpenChange={setIsModalOpen}
            initialText={typeof value === 'string' ? (value || '') : displayValue}
            onApply={handleApplyEnhancedText}
            confirmBeforeApply
          />
        )}
        {enableVoiceInput && !allowTranslation && (
          <VoiceInputDialog
            isOpen={isVoiceDialogOpen}
            onOpenChange={setIsVoiceDialogOpen}
            onTranscript={(text) => {
              onChange?.(text);
            }}
            onApply={(text) => {
              onChange?.(text);
              setIsVoiceDialogOpen(false);
            }}
            autoStart={false}
          />
        )}
      </div>
    );
  }
);

Textarea.displayName = 'Textarea';
