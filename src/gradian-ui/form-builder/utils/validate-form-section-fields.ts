import type { FormData, FormErrors, FormField, FormSchema } from '@/gradian-ui/schema-manager/types/form-schema';
import {
  getEffectiveRequiredForFieldValidation,
  type FieldContentTypeDisplayState,
  type FormValidationIntent,
} from '@/gradian-ui/form-builder/utils/content-type-rule-renderer';
import {
  resolveValidationRulesForField,
} from '@/gradian-ui/schema-manager/utils/resolve-field-validation-rules';
import { validateSchemaFieldValue } from '@/gradian-ui/form-builder/utils/validate-schema-field-value';
import { isKeyValueFieldComponent } from '@/gradian-ui/form-builder/form-elements/utils/key-value-aggregation.utils';
import { resolveKeyValueInputFieldProps } from '@/gradian-ui/form-builder/form-elements/utils/key-value-field-config';
import {
  validateFormFieldValue,
  validateKeyValueInputFieldValue,
} from '@/gradian-ui/form-builder/form-elements/utils/key-value-field-validation';
import {
  isLetterTemplateFieldComponent,
  validateLetterTemplateFieldValue,
  validateLetterTemplateFields,
} from '@/gradian-ui/form-builder/form-elements/utils/letter-template-field-validation';
import { fetchChecklistGroupDefinitions } from '@/gradian-ui/form-builder/form-elements/utils/fetch-checklist-group-definitions';
import { replaceDynamicContext } from '@/gradian-ui/form-builder/utils/dynamic-context-replacer';
import { hasActiveFieldValidationRules } from '@/gradian-ui/form-builder/utils/field-validation-rules-utils';

export function isReferencedKeyValueField(field: FormField): boolean {
  return (
    isKeyValueFieldComponent(field) &&
    Boolean(resolveKeyValueInputFieldProps(field).referenceEntityId)
  );
}

export function validateStandardFormField(
  field: FormField,
  value: unknown,
  formValues: Record<string, unknown>,
  contentTypeFieldUi?: Record<string, FieldContentTypeDisplayState>,
  formSchema?: unknown,
  intent: FormValidationIntent = 'save',
): { isValid: boolean; error?: string } {
  // Inactive fields are not rendered and must not block submit.
  if (field.inactive === true) {
    return { isValid: true };
  }

  if (isReferencedKeyValueField(field)) {
    return { isValid: true };
  }

  const isRequired = getEffectiveRequiredForFieldValidation(field, contentTypeFieldUi, intent);
  const validationRules = resolveValidationRulesForField(field, { required: isRequired });

  if (isKeyValueFieldComponent(field)) {
    if (!hasActiveFieldValidationRules(field, { required: isRequired, rules: validationRules })) {
      return { isValid: true };
    }
    return validateFormFieldValue(field, value, { required: isRequired });
  }

  if (isLetterTemplateFieldComponent(field)) {
    if (!isRequired) {
      return { isValid: true };
    }
    return validateLetterTemplateFieldValue(field, value, { required: true });
  }

  if (!hasActiveFieldValidationRules(field, { required: isRequired, rules: validationRules })) {
    return { isValid: true };
  }

  return validateSchemaFieldValue(
    field,
    value,
    formValues,
    validationRules,
    { formSchema },
  );
}

export async function validateReferencedKeyValueFields(
  fields: FormField[],
  params: {
    schema: FormSchema;
    values: FormData;
    contentTypeFieldUi?: Record<string, FieldContentTypeDisplayState>;
    intent?: FormValidationIntent;
  },
): Promise<FormErrors> {
  const errors: FormErrors = {};
  const intent = params.intent ?? 'save';
  const referencedFields = fields.filter(
    (field) =>
      isReferencedKeyValueField(field) &&
      field.inactive !== true &&
      !params.contentTypeFieldUi?.[field.name]?.hidden,
  );

  if (referencedFields.length === 0) {
    return errors;
  }

  const dynamicContext = { formSchema: params.schema, formData: params.values };

  await Promise.all(
    referencedFields.map(async (field) => {
      const props = resolveKeyValueInputFieldProps(field);
      const groupId = replaceDynamicContext(String(props.referenceEntityId || ''), dynamicContext).trim();
      if (!groupId) return;

      const { definitions } = await fetchChecklistGroupDefinitions(
        groupId,
        props.targetSchema ?? 'checklist-groups',
      );
      const isRequired = getEffectiveRequiredForFieldValidation(field, params.contentTypeFieldUi, intent);
      const result = validateKeyValueInputFieldValue(field, params.values[field.name], {
        definitions,
        required: isRequired,
      });
      if (!result.isValid) {
        errors[field.name] = result.error || 'Invalid value';
      }
    }),
  );

  return errors;
}

export async function validateRequiredLetterTemplateFields(
  fields: FormField[],
  params: {
    schema: FormSchema;
    values: FormData;
    contentTypeFieldUi?: Record<string, FieldContentTypeDisplayState>;
    intent?: FormValidationIntent;
  },
): Promise<FormErrors> {
  const intent = params.intent ?? 'save';
  const letterFields = fields.filter(
    (field) =>
      isLetterTemplateFieldComponent(field) &&
      field.inactive !== true &&
      !params.contentTypeFieldUi?.[field.name]?.hidden,
  );
  if (letterFields.length === 0) return {};

  const requiredByName: Record<string, boolean> = {};
  for (const field of letterFields) {
    requiredByName[field.name] = getEffectiveRequiredForFieldValidation(
      field,
      params.contentTypeFieldUi,
      intent,
    );
  }

  return validateLetterTemplateFields(letterFields, {
    values: params.values as Record<string, unknown>,
    requiredByName,
  });
}
