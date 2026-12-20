'use client';

import { SearchInput } from '@/gradian-ui/form-builder/form-elements/components/SearchInput';
import { TRANSLATION_KEYS } from '@/gradian-ui/shared/translations';
import { cn } from '@/gradian-ui/shared/utils';
import { getDefaultLanguage, getT } from '@/gradian-ui/shared/utils/translation-utils';
import { useLanguageStore } from '@/stores/language.store';

type FieldPickerSearchInputProps = {
  value: string;
  onChange: (value: string) => void;
  className?: string;
  autoFocus?: boolean;
};

export function FieldPickerSearchInput({
  value,
  onChange,
  className,
  autoFocus = false,
}: FieldPickerSearchInputProps) {
  const language = useLanguageStore((s) => s.language) ?? getDefaultLanguage();
  const defaultLang = getDefaultLanguage();
  const placeholder = getT(TRANSLATION_KEYS.PLACEHOLDER_SEARCH, language, defaultLang);

  return (
    <SearchInput
      config={{ name: 'field-picker-search', placeholder }}
      value={value}
      onChange={onChange}
      onClear={() => onChange('')}
      autoFocus={autoFocus}
      className={cn('[&_label]:hidden', className)}
    />
  );
}

FieldPickerSearchInput.displayName = 'FieldPickerSearchInput';
