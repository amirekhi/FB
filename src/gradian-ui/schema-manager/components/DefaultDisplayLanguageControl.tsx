'use client';

import { LanguageSelector } from '@/gradian-ui/form-builder/form-elements';

export interface DefaultDisplayLanguageControlProps {
  fieldId: string;
  label: string;
  value?: string;
  onChange: (code: string) => void;
}

export function DefaultDisplayLanguageControl({
  fieldId,
  label,
  value,
  onChange,
}: DefaultDisplayLanguageControlProps) {
  return (
    <div className="sm:col-span-2 lg:col-span-3">
      <LanguageSelector
        config={{ name: `defaultDisplayLanguage-${fieldId}`, label }}
        value={value ?? ''}
        onChange={onChange}
        syncToStore={false}
        size="sm"
      />
    </div>
  );
}
