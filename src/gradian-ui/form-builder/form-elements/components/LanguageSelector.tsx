// LanguageSelector Component
'use client';

import React from 'react';
import type { FormElementProps } from '../types';
import { Select, SelectOption } from './Select';
import 'flag-icons/css/flag-icons.min.css';
import { getDefaultLanguage, getT, resolveDisplayLabel } from '@/gradian-ui/shared/utils/translation-utils';
import { TRANSLATION_KEYS } from '@/gradian-ui/shared/translations';
import { useLanguageStore } from '@/stores/language.store';
import { SUPPORTED_LOCALES } from '@/gradian-ui/shared/utils/language-availables';
import { getAvailableLanguageCodes } from '@/gradian-ui/shared/configs/env-config';

export interface LanguageSelectorProps extends Omit<FormElementProps, 'config'> {
  config?: any;
  value?: string;
  onChange?: (value: string) => void;
  onBlur?: () => void;
  onFocus?: () => void;
  error?: string;
  disabled?: boolean;
  required?: boolean;
  className?: string;
  placeholder?: string;
  defaultLanguage?: string;
  /**
   * When true, also updates the global app language store (`dir` / UI locale).
   * Default false so embedded selectors only drive `onChange` / controlled `value` (see Ai Builder, voice, schema fields).
   * Use true for controls meant to switch the whole app language.
   */
  syncToStore?: boolean;
  size?: 'sm' | 'md' | 'lg';
  /** When true, show flag + label in the trigger without an inner badge pill (toolbar use). */
  plainTrigger?: boolean;
}

// Default language options; use flag when available (LanguageSelector shows flag instead of icon)
const DEFAULT_LANGUAGES: SelectOption[] = SUPPORTED_LOCALES.map(({ code, label, isRTL, locale, flag }) => ({
  id: code,
  value: code,
  label,
  icon: flag ? undefined : 'Languages',
  flagCode: flag,
  color: 'default',
  isRTL,
  locale,
}));

export const LanguageSelector: React.FC<LanguageSelectorProps> = ({
  config,
  value,
  onChange,
  onBlur,
  onFocus,
  error,
  disabled,
  required,
  className,
  placeholder,
  defaultLanguage,
  syncToStore = false,
  size = 'md',
  plainTrigger = false,
  ...props
}) => {
  const defaultLang = defaultLanguage ?? getDefaultLanguage();
  const language = useLanguageStore((s) => s.language) || defaultLang;
  const defaultLabel = getT(TRANSLATION_KEYS.LABEL_LANGUAGE, language, defaultLang);
  const defaultPlaceholder = getT(TRANSLATION_KEYS.PLACEHOLDER_SELECT_LANGUAGE, language, defaultLang);

  // Get languages from config or use defaults; always filter by NEXT_PUBLIC_AVAILABLE_LANGUAGES when set
  const allLanguages = config?.options || DEFAULT_LANGUAGES;
  const availableCodes = getAvailableLanguageCodes();
  const languages =
    availableCodes.length > 0
      ? allLanguages.filter((opt: SelectOption) => availableCodes.includes((opt.id ?? opt.value ?? '').toLowerCase()))
      : allLanguages;

  // Get field configuration
  const fieldName = config?.name || config?.id || 'language';
  // Empty string / useInputPlaceholder means the parent or Select compact label owns the caption.
  const hideLabel =
    config?.label === '' ||
    config?.hideLabel === true ||
    config?.useInputPlaceholder === true;
  const fieldLabel = hideLabel
    ? ''
    : resolveDisplayLabel(config?.label, language, defaultLang) || defaultLabel;
  const fieldPlaceholder =
    resolveDisplayLabel(placeholder ?? config?.placeholder, language, defaultLang) ||
    defaultPlaceholder;
  const fieldIcon = config?.icon;
  const fieldColor = config?.color;
  
  // Merge icon and color from config into options if provided
  const optionsWithConfig = languages.map((lang: SelectOption) => ({
    ...lang,
    icon: lang.icon || fieldIcon,
    color: plainTrigger ? undefined : lang.color || fieldColor || 'default',
  }));

  const setLanguage = useLanguageStore((s) => s.setLanguage);

  // Handle value change – optionally sync to global language store (e.g. skip when used as AI output language only)
  const handleValueChange = (selectedValue: string) => {
    if (syncToStore) setLanguage(selectedValue);
    if (onChange) {
      onChange(selectedValue);
    }
  };

  // Handle normalized change (from Select component)
  const handleNormalizedChange = (selection: any[]) => {
    if (selection && selection.length > 0) {
      const selectedId = String(selection[0]?.id ?? selection[0]?.value ?? '');
      if (syncToStore) setLanguage(selectedId);
      if (onChange) onChange(selectedId);
    } else {
      if (onChange) onChange('');
    }
  };

  // When syncToStore, drive the select from the global language store unless controlled via `value`.
  const currentValue =
    value ??
    (config?.defaultValue !== undefined
      ? config.defaultValue
      : syncToStore
        ? language
        : defaultLang);

  // Extract onBlur and onFocus from props since Select doesn't support them
  // Note: onBlur and onFocus are separate parameters, not in props
  const { touched, ...restProps } = props;

  return (
    <div className="w-full">
      <Select
        config={{
          ...config,
          name: fieldName,
          label: fieldLabel,
          placeholder: fieldPlaceholder,
        }}
        value={currentValue}
        onValueChange={handleValueChange}
        onNormalizedChange={handleNormalizedChange}
        options={optionsWithConfig}
        sortAtoZ={false}
        allowClear={false}
        disabled={disabled}
        error={error}
        required={required}
        placeholder={fieldPlaceholder}
        className={className}
        size={size}
        {...restProps}
      />
    </div>
  );
};

LanguageSelector.displayName = 'LanguageSelector';

