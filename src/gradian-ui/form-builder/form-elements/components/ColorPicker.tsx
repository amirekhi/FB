// ColorPicker Component - Now uses Select with predefined Tailwind colors
'use client';

import React from 'react';
import { Select, SelectOption } from './Select';
import { cn } from '../../../shared/utils';
import { useLanguageStore } from '@/stores/language.store';
import { getT, getDefaultLanguage } from '@/gradian-ui/shared/utils/translation-utils';
import { TRANSLATION_KEYS } from '@/gradian-ui/shared/translations';
import {
  COLOR_PICKER_OPTION_IDS,
  getColorPickerBadgeVariant,
} from '../utils/color-picker-options';

export interface ColorPickerProps {
  config?: {
    name?: string;
    label?: string;
    placeholder?: string;
    required?: boolean;
    defaultValue?: string;
    options?: SelectOption[];
    validation?: {
      required?: boolean;
    };
  };
  value?: string;
  onChange?: ((value: string) => void) | ((e: React.ChangeEvent<HTMLInputElement>) => void);
  onBlur?: () => void;
  onFocus?: () => void;
  error?: string;
  id?: string;
  className?: string;
  colorPickerClassName?: string;
  inputClassName?: string;
  disabled?: boolean;
  required?: boolean;
  placeholder?: string;
}

// Use badge color variants (static Tailwind in ui/badge) — not dynamic bg-${id}-500.
const TAILWIND_COLOR_OPTIONS: SelectOption[] = COLOR_PICKER_OPTION_IDS.map((id) => ({
  id,
  label: id.charAt(0).toUpperCase() + id.slice(1),
  color: getColorPickerBadgeVariant(id),
}));

export { COLOR_PICKER_OPTION_IDS };

export const ColorPicker: React.FC<ColorPickerProps> = ({
  config,
  value,
  onChange,
  onBlur,
  onFocus,
  error,
  id,
  className,
  disabled = false,
  required = false,
  placeholder,
}) => {
  const language = useLanguageStore((s) => s.language) ?? getDefaultLanguage();
  const defaultLang = getDefaultLanguage();
  const fieldName = config?.name || id || 'color-picker';
  const fieldLabel = config?.label;
  const fieldPlaceholder = placeholder || config?.placeholder || getT(TRANSLATION_KEYS.PLACEHOLDER_SELECT_COLOR, language, defaultLang);
  const isRequired = required || config?.validation?.required || false;

  // Use options from config if provided, otherwise use default Tailwind colors
  const colorOptions = config?.options && config.options.length > 0
    ? config.options.map((opt: any) => {
      const colorId = String(opt.id || opt.value || opt);
      const colorName = opt.color || colorId;
      const colorClass = colorName.startsWith('bg-')
        ? colorName
        : getColorPickerBadgeVariant(String(colorName));
      return {
        id: colorId,
        label: opt.label || colorId,
        color: colorClass,
      };
    })
    : TAILWIND_COLOR_OPTIONS;

  // Use defaultValue from config if value is not provided
  const resolvedValue = value ?? config?.defaultValue ?? undefined;

  // Handle value change from Select component
  const handleValueChange = (selectedValue: string) => {
    if (!onChange) return;

    // Support both value handler (new - preferred) and event handler (old - backward compatibility)
    if (typeof onChange === 'function') {
      // Try value handler first (new pattern - preferred)
      (onChange as (value: string) => void)(selectedValue);
    }
    // Trigger onBlur after value change to maintain compatibility
    onBlur?.();
  };

  return (
    <div className={cn('w-full', className)}>
      <Select
        config={{
          name: fieldName,
          label: fieldLabel,
          placeholder: fieldPlaceholder,
          required: isRequired,
          validation: config?.validation,
        }}
        options={colorOptions}
        value={resolvedValue}
        onValueChange={handleValueChange}
        error={error}
        disabled={disabled}
        required={isRequired}
        sortAtoZ={false}
        className={className}
      />
    </div>
  );
};

ColorPicker.displayName = 'ColorPicker';
