'use client';

import React from 'react';
import type { FormField } from '@/gradian-ui/schema-manager/types/form-schema';
import { FormulaField } from '../form-elements/components/FormulaField';

type HiddenFormulaFieldsProps = {
  fields: FormField[];
  values?: Record<string, unknown>;
  onChange: (fieldName: string, value: unknown) => void;
  disabled?: boolean;
};

function isHiddenFormulaField(field: FormField | undefined): field is FormField {
  return Boolean(
    field &&
      field.hidden &&
      !field.inactive &&
      String(field.component ?? '').toLowerCase() === 'formula' &&
      typeof field.formula === 'string' &&
      field.formula.trim() &&
      field.name,
  );
}

/**
 * Hidden formula fields are omitted from the visible form, but they still need to
 * write their calculated value into form state so roles such as subtitle persist.
 */
export function HiddenFormulaFields({
  fields,
  values,
  onChange,
  disabled = false,
}: HiddenFormulaFieldsProps) {
  const hiddenFormulas = fields.filter(isHiddenFormulaField);
  if (hiddenFormulas.length === 0) return null;

  return (
    <div className="hidden" aria-hidden="true">
      {hiddenFormulas.map((field) => (
        <FormulaField
          key={field.id || field.name}
          config={field}
          value={values?.[field.name]}
          disabled={disabled || Boolean(field.disabled)}
          formData={values}
          onChange={(next) => {
            const current = values?.[field.name];
            if (
              next === '' &&
              (current === undefined || current === null || current === '')
            ) {
              return;
            }
            onChange(field.name, next);
          }}
        />
      ))}
    </div>
  );
}
