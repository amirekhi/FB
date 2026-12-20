import type { FormField } from '@/gradian-ui/schema-manager/types/form-schema';
import type { ValidationRule } from '@/gradian-ui/shared/types';
import { validateField } from '@/gradian-ui/shared/utils';
import { isApiKeyRequiredSatisfied } from '@/gradian-ui/shared/utils/api-key-utils';
import { isReversiblePasswordRequiredSatisfied } from '@/gradian-ui/shared/utils/password-utils';
import { resolveNumericValidationRules } from '@/gradian-ui/form-builder/form-elements/utils/field-validation-bound-utils';
import type { DynamicContextData } from '@/gradian-ui/form-builder/utils/dynamic-context-replacer';
import { resolveFieldValueForValidation } from '@/gradian-ui/form-builder/utils/resolve-field-value-for-validation';

export interface ValidateSchemaFieldValueOptions {
  formSchema?: unknown;
  dynamicContext?: DynamicContextData;
}

/**
 * Validates a schema field value, treating persisted apiKeyPreview as satisfying required rules on edit.
 * Resolves `validation.min` / `max` / `equal` templates via dynamic context before checking bounds.
 */
export function validateSchemaFieldValue(
  field: Pick<FormField, 'name' | 'component' | 'formula'>,
  value: unknown,
  formValues: Record<string, unknown>,
  rules: ValidationRule,
  options?: ValidateSchemaFieldValueOptions,
): { isValid: boolean; error?: string } {
  const context: DynamicContextData = options?.dynamicContext ?? {
    formData: formValues,
    formSchema: options?.formSchema,
  };
  const effectiveValue = resolveFieldValueForValidation(
    field,
    value,
    formValues,
    options?.formSchema,
  );
  const { rules: resolvedRules, caption } = resolveNumericValidationRules(rules, context);
  const validateOptions = caption ? { validationCaption: caption } : undefined;

  if (field.component === 'apiKey' && isApiKeyRequiredSatisfied(field.name, value, formValues)) {
    const isEmpty =
      value === undefined ||
      value === null ||
      value === '' ||
      (typeof value === 'string' && value.trim() === '');
    if (isEmpty) {
      return { isValid: true };
    }
    return validateField(effectiveValue, { ...resolvedRules, required: false }, validateOptions);
  }
  if (
    field.component === 'password' &&
    isReversiblePasswordRequiredSatisfied(field.name, value, formValues)
  ) {
    const isEmpty =
      value === undefined ||
      value === null ||
      value === '' ||
      (typeof value === 'string' && value.trim() === '');
    if (isEmpty) {
      return { isValid: true };
    }
    return validateField(effectiveValue, { ...resolvedRules, required: false }, validateOptions);
  }
  return validateField(effectiveValue, resolvedRules, validateOptions);
}
