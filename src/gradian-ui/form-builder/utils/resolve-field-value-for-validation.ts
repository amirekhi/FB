import { parseFormula, type FormulaContext } from '@/gradian-ui/formula-engine/utils/formula-parser';
import type { FormField } from '@/gradian-ui/schema-manager/types/form-schema';
import {
  getDefaultLanguage,
  isTranslationArray,
  resolveFromTranslationsArray,
} from '@/gradian-ui/shared/utils/translation-utils';

/**
 * Resolve the value to validate for a field. Formula fields are evaluated synchronously from
 * current form data so min/max/equal checks work on wizard next before submit sync.
 * Translation arrays (allowTranslation text fields) are resolved to a scalar string.
 */
export function resolveFieldValueForValidation(
  field: Pick<FormField, 'component' | 'name' | 'formula'>,
  value: unknown,
  formValues: Record<string, unknown>,
  formSchema?: unknown,
): unknown {
  if (isTranslationArray(value)) {
    const defaultLang = getDefaultLanguage();
    return resolveFromTranslationsArray(value, defaultLang, defaultLang);
  }

  if (field.component !== 'formula' || !field.formula?.trim()) {
    return value;
  }

  const cleanedFormData = { ...formValues };
  if (field.name && Object.prototype.hasOwnProperty.call(cleanedFormData, field.name)) {
    delete cleanedFormData[field.name];
  }

  const context: FormulaContext = {
    formData: cleanedFormData,
    formSchema: formSchema as FormulaContext['formSchema'],
  };

  const result = parseFormula(field.formula, context);
  if (result.success && result.value !== null && result.value !== undefined) {
    return result.value;
  }

  return value;
}
