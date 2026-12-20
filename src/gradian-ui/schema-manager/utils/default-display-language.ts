import type { FormField } from '../types/form-schema';
import { normalizeDisplayLanguageCode } from '@/gradian-ui/shared/utils/translation-utils';

type FieldWithDisplayLanguage = {
  allowTranslation?: boolean;
  validation?: FormField['validation'];
};

function omitDefaultDisplayLanguage(
  validation: FormField['validation'] | undefined,
): FormField['validation'] | undefined {
  if (!validation || validation.defaultDisplayLanguage === undefined) return validation;
  const next = { ...validation };
  delete next.defaultDisplayLanguage;
  return Object.keys(next).length > 0 ? next : undefined;
}

export function withAllowTranslation<T extends FieldWithDisplayLanguage>(
  field: T,
  checked: boolean,
): T {
  if (checked) {
    return { ...field, allowTranslation: true };
  }
  return {
    ...field,
    allowTranslation: undefined,
    validation: omitDefaultDisplayLanguage(field.validation),
  };
}

export function withDefaultDisplayLanguage<T extends FieldWithDisplayLanguage>(
  field: T,
  rawCode: string,
): T {
  const code = normalizeDisplayLanguageCode(rawCode);
  const validation = { ...(field.validation ?? {}) };
  if (code) {
    validation.defaultDisplayLanguage = code;
  } else {
    delete validation.defaultDisplayLanguage;
  }
  return {
    ...field,
    validation: Object.keys(validation).length > 0 ? validation : undefined,
  };
}
