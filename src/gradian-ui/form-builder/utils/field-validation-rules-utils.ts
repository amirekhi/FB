import type { FormField } from '@/gradian-ui/schema-manager/types/form-schema';
import type { ValidationRule } from '@/gradian-ui/shared/types';
import { isSliderTwoPowersField } from '@/gradian-ui/schema-manager/utils/resolve-field-validation-rules';

const NUMERIC_BOUND_KEYS = ['min', 'max', 'equal'] as const;
const STRING_RULE_KEYS = ['minLength', 'maxLength'] as const;

function boundIsSet(value: unknown): boolean {
  return value !== undefined && value !== null && value !== '';
}

function validationRecordHasActiveRules(validation: Record<string, unknown> | undefined): boolean {
  if (!validation) return false;

  for (const key of NUMERIC_BOUND_KEYS) {
    if (boundIsSet(validation[key])) return true;
  }
  for (const key of STRING_RULE_KEYS) {
    if (boundIsSet(validation[key])) return true;
  }
  if (validation.pattern) return true;
  if (typeof validation.custom === 'function') return true;

  return false;
}

/** True when the field has schema or content-type rules that must run before save / wizard next. */
export function hasActiveFieldValidationRules(
  field: Pick<FormField, 'component' | 'validation'>,
  options?: { required?: boolean; rules?: ValidationRule },
): boolean {
  if (isSliderTwoPowersField(field as FormField)) return true;
  if (options?.required) return true;
  if (options?.rules && validationRecordHasActiveRules(options.rules as Record<string, unknown>)) {
    return true;
  }
  return validationRecordHasActiveRules(field.validation as Record<string, unknown> | undefined);
}
