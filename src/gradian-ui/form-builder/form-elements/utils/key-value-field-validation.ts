import type { FormField } from '@/gradian-ui/schema-manager/types/form-schema';
import {
  resolveValidationRulesForField,
  isSliderTwoPowersField,
} from '@/gradian-ui/schema-manager/utils/resolve-field-validation-rules';
import { validateField as validateFieldUtil } from '@/gradian-ui/shared/utils';
import type { ValidateFieldOptions } from '@/gradian-ui/shared/utils';
import { getGlobalTranslator } from '@/gradian-ui/shared/utils/global-translator';
import { TRANSLATION_KEYS } from '@/gradian-ui/shared/translations';
import { isKeyValueFieldComponent } from './key-value-aggregation.utils';
import {
  isKeyValueRepeatingField,
  resolveKeyValueInputFieldProps,
} from './key-value-field-config';
import { unwrapKeyValueChecklistStoredValue } from './key-value-checklist-utils';
import {
  hasInstanceIncompleteRequired,
  normalizeChecklistInstances,
  type ListInputChecklistInstance,
} from './list-input-checklist-utils';
import type { KeyValueInputItem } from '../components/KeyValueInput';
import {
  isKeyValueNotApplicableValue,
  resolveKeyValueShowNotApplicable,
  validateKeyValueContentOrNotApplicable,
} from './key-value-not-applicable-utils';

function isPlainRecord(v: unknown): v is Record<string, unknown> {
  return Boolean(v && typeof v === 'object' && !Array.isArray(v));
}

function translateValidationMessage(key: string, fallback: string, t?: (key: string) => string): string {
  const translator = t ?? getGlobalTranslator();
  if (!translator) return fallback;
  return translator(key) || fallback;
}

/** True when field-level `required` should enforce at least one repeating item. */
export function keyValueRepeatingRequiresMinItems(field: unknown, fieldRequired: boolean): boolean {
  return isKeyValueFieldComponent(field) && isKeyValueRepeatingField(field) && fieldRequired;
}

/** Repeating key-value: at least one list/checklist instance when the field is required. */
export function validateKeyValueRepeatingMinItems(
  field: unknown,
  value: unknown,
  fieldRequired: boolean,
  options?: { t?: (key: string) => string },
): { isValid: boolean; error?: string } {
  if (resolveKeyValueShowNotApplicable(field)) {
    return validateKeyValueContentOrNotApplicable(field, value, fieldRequired, options);
  }

  if (!keyValueRepeatingRequiresMinItems(field, fieldRequired)) {
    return { isValid: true };
  }

  const atLeastOneItemRequired = translateValidationMessage(
    TRANSLATION_KEYS.MESSAGE_AT_LEAST_ONE_ITEM_REQUIRED,
    'At least one item is required',
    options?.t,
  );

  const props = resolveKeyValueInputFieldProps(field);
  if (props.referenceEntityId) {
    if (normalizeChecklistInstances(value).length === 0) {
      return { isValid: false, error: atLeastOneItemRequired };
    }
    return { isValid: true };
  }

  if (!Array.isArray(value) || value.length === 0) {
    return { isValid: false, error: atLeastOneItemRequired };
  }

  return { isValid: true };
}

function extractNonRepeatingValuesMap(value: unknown): Record<string, unknown> {
  const instances = normalizeChecklistInstances(value);
  if (instances.length > 0) {
    return instances[0].values;
  }

  const { valueForMerge } = unwrapKeyValueChecklistStoredValue(value);
  if (isPlainRecord(valueForMerge) && !Array.isArray(valueForMerge)) {
    return { ...valueForMerge };
  }

  return {};
}

function validateReferencedChecklistValues(
  definitions: KeyValueInputItem[],
  instances: ListInputChecklistInstance[],
  options?: { t?: (key: string) => string },
): { isValid: boolean; error?: string } {
  if (definitions.length === 0) {
    return { isValid: true };
  }

  for (const instance of instances) {
    if (hasInstanceIncompleteRequired(definitions, instance)) {
      return {
        isValid: false,
        error: translateValidationMessage(
          TRANSLATION_KEYS.MESSAGE_COMPLETE_REQUIRED_CHECKLIST_FIELDS,
          'Please complete all required checklist fields',
          options?.t,
        ),
      };
    }
  }

  return { isValid: true };
}

/**
 * Validates a key-value-input field value.
 * - Repeating + required: at least one item.
 * - Referenced checklist (repeating or not): required sub-fields from checklist definitions.
 * - Non-repeating without reference: standard required / row rules via {@link validateFieldUtil}.
 */
export function validateKeyValueInputFieldValue(
  field: FormField,
  value: unknown,
  options?: {
    required?: boolean;
    definitions?: KeyValueInputItem[];
    validateOptions?: ValidateFieldOptions;
  },
): { isValid: boolean; error?: string } {
  const props = resolveKeyValueInputFieldProps(field);
  const fieldRequired = Boolean(options?.required ?? field.validation?.required ?? false);
  const definitions = options?.definitions;
  const t = options?.validateOptions?.t;

  if (resolveKeyValueShowNotApplicable(field)) {
    const contentOrNa = validateKeyValueContentOrNotApplicable(field, value, fieldRequired, { t });
    if (!contentOrNa.isValid) {
      return contentOrNa;
    }
    if (isKeyValueNotApplicableValue(value)) {
      return { isValid: true };
    }
  }

  if (props.isRepeating) {
    const minItems = validateKeyValueRepeatingMinItems(field, value, fieldRequired, { t });
    if (!minItems.isValid) {
      return minItems;
    }

    if (props.referenceEntityId && definitions && definitions.length > 0) {
      return validateReferencedChecklistValues(definitions, normalizeChecklistInstances(value), { t });
    }

    return { isValid: true };
  }

  if (props.referenceEntityId) {
    if (!definitions || definitions.length === 0) {
      return { isValid: true };
    }

    const valuesMap = extractNonRepeatingValuesMap(value);
    return validateReferencedChecklistValues(
      definitions,
      [{ id: 'single', values: valuesMap }],
      { t },
    );
  }

  if (fieldRequired || field.validation) {
    return validateFieldUtil(
      value,
      resolveValidationRulesForField(field, { required: fieldRequired }),
      options?.validateOptions,
    );
  }

  return { isValid: true };
}

export function validateFormFieldValue(
  field: FormField,
  value: unknown,
  options?: {
    required?: boolean;
    definitions?: KeyValueInputItem[];
    validateOptions?: ValidateFieldOptions;
  },
): { isValid: boolean; error?: string } {
  const isRequired =
    options?.required ??
    Boolean(field.validation?.required || isSliderTwoPowersField(field));

  if (isKeyValueFieldComponent(field)) {
    return validateKeyValueInputFieldValue(field, value, {
      ...options,
      required: options?.required ?? isRequired,
    });
  }

  if (!isRequired && !field.validation && !isSliderTwoPowersField(field)) {
    return { isValid: true };
  }

  return validateFieldUtil(
    value,
    resolveValidationRulesForField(field, { required: isRequired }),
    options?.validateOptions,
  );
}
