'use client';

import React from 'react';
import { FormElementFactory } from '@/gradian-ui/form-builder/form-elements';

interface TableInlineFieldRendererProps {
  field: any;
  value: any;
  error?: string;
  disabled?: boolean;
  onChange: (nextValue: any) => void;
}

export function TableInlineFieldRenderer({
  field,
  value,
  error,
  disabled,
  onChange,
}: TableInlineFieldRendererProps) {
  const inlineFieldConfig = {
    ...(field ?? {}),
    label: '',
    placeholder: undefined,
    translations: undefined,
    placeholderTranslations: undefined,
  };

  return (
    <div className="min-w-0 w-full max-w-full">
      <FormElementFactory
        config={inlineFieldConfig}
        value={value}
        error={error}
        touched={true}
        disabled={disabled}
        onChange={onChange}
      />
    </div>
  );
}

