import type { FormField } from '../types/form-schema';
import type { ValidationRule } from '@/gradian-ui/shared/types';
import { isKeyValueFieldComponent } from '@/gradian-ui/form-builder/form-elements/utils/key-value-aggregation.utils';
import {
  isKeyValueRepeatingField,
  resolveKeyValueInputFieldProps,
} from '@/gradian-ui/form-builder/form-elements/utils/key-value-field-config';
import { validateKeyValueRepeatingMinItems } from '@/gradian-ui/form-builder/form-elements/utils/key-value-field-validation';
import {
  resolveKeyValueShowNotApplicable,
  validateKeyValueContentOrNotApplicable,
} from '@/gradian-ui/form-builder/form-elements/utils/key-value-not-applicable-utils';

/** Slider behavior uses validation keys directly. */
function mergedSliderProps(field: FormField) {
  return field as unknown as Record<string, unknown>;
}

/** Slider with `stepType: twoPowers` stores 2^n; field `min`/`max` are exponent bounds. */
export function isSliderTwoPowersField(field: FormField): boolean {
  if (field.component !== 'slider') return false;
  const stepType = (mergedSliderProps(field) as { stepType?: string }).stepType;
  return stepType === 'twoPowers';
}

/**
 * Effective validation rules for a field. For `twoPowers` sliders, `validation.min` / `validation.max`
 * are ignored and derived as `2 ** field.min` … `2 ** field.max` so schemas do not duplicate bounds.
 * @param contentTypeOverrides When set, `required` overrides schema `validation.required` (e.g. content types).
 */
export function resolveValidationRulesForField(
  field: FormField,
  contentTypeOverrides?: { required?: boolean },
): ValidationRule {
  const v = field.validation;
  const required = contentTypeOverrides?.required ?? v?.required ?? false;

  if (isSliderTwoPowersField(field)) {
    const m = mergedSliderProps(field) as { min?: number; max?: number };
    const sliderMin = m.min ?? 0;
    const sliderMax = m.max ?? 100;
    const emin =
      typeof sliderMin === 'number' && Number.isFinite(sliderMin) ? sliderMin : 0;
    const emax =
      typeof sliderMax === 'number' && Number.isFinite(sliderMax) ? sliderMax : 100;
    const { min: _dropMin, max: _dropMax, ...rest } = v ?? {};
    return {
      ...rest,
      required,
      min: 2 ** emin,
      max: 2 ** emax,
    };
  }

  const base: ValidationRule = {
    ...(v ?? {}),
    required,
  };

  if (!isKeyValueFieldComponent(field)) {
    return base;
  }

  const props = resolveKeyValueInputFieldProps(field);

  if (isKeyValueRepeatingField(field)) {
    return {
      ...base,
      required: false,
      custom: (val: unknown) => {
        const min = validateKeyValueRepeatingMinItems(field, val, required);
        return min.isValid ? true : (min.error ?? false);
      },
    };
  }

  if (props.referenceEntityId) {
    return {
      ...base,
      required: false,
      ...(resolveKeyValueShowNotApplicable(field)
        ? {
            custom: (val: unknown) => {
              const result = validateKeyValueContentOrNotApplicable(field, val, required);
              return result.isValid ? true : (result.error ?? false);
            },
          }
        : {}),
    };
  }

  if (resolveKeyValueShowNotApplicable(field)) {
    return {
      ...base,
      required: false,
      custom: (val: unknown) => {
        const result = validateKeyValueContentOrNotApplicable(field, val, required);
        return result.isValid ? true : (result.error ?? false);
      },
    };
  }

  return base;
}
