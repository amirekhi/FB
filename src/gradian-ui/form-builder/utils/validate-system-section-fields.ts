import { getSystemSectionFields } from '@/gradian-ui/form-builder/configs/system-section-fields';
import { validateSchemaFieldValue } from '@/gradian-ui/form-builder/utils/validate-schema-field-value';
import { hasActiveFieldValidationRules } from '@/gradian-ui/form-builder/utils/field-validation-rules-utils';
import {
  getEffectiveRequiredForFieldValidation,
  getEffectiveWizards,
  getRulesForContentType,
  isSectionHiddenByContentType,
  resolveFieldContentTypeDisplayState,
  type FieldContentTypeDisplayState,
  type FormValidationIntent,
} from '@/gradian-ui/form-builder/utils/content-type-rule-renderer';
import {
  resolveValidationRulesForField,
} from '@/gradian-ui/schema-manager/utils/resolve-field-validation-rules';
import type { FormData, FormErrors, FormField, FormSchema, FormSection } from '@/gradian-ui/schema-manager/types/form-schema';

const SYSTEM_SECTION: FormSection = { id: 'system-section', title: '' };

export interface ValidateSystemSectionFieldsParams {
  schema: FormSchema;
  values: FormData;
  contentTypeFieldUi?: Record<string, FieldContentTypeDisplayState>;
  activeContentTypeId?: string | null;
  intent?: FormValidationIntent;
}

function validateSystemSectionFieldConfig(
  config: ReturnType<typeof getSystemSectionFields>[number],
  params: ValidateSystemSectionFieldsParams,
  rules: ReturnType<typeof getRulesForContentType>,
  wizardId: string,
): { fieldName: string; error: string } | null {
  const { schema, values, contentTypeFieldUi } = params;
  // Hidden-by-gate fields (e.g. Force dueDate while isForce is false) must not validate.
  if (config.shouldShow && !config.shouldShow(schema, values)) {
    return null;
  }

  const fieldPartial = config.getFieldConfig(schema, values);
  const fieldName = String(fieldPartial.name || '').trim();
  if (!fieldName) return null;

  const field = fieldPartial as FormField;
  const fieldId = String(field.id || '').trim();

  const ctState =
    contentTypeFieldUi?.[fieldName] ??
    (fieldId ? contentTypeFieldUi?.[fieldId] : undefined) ??
    resolveFieldContentTypeDisplayState({
      rules,
      field,
      section: SYSTEM_SECTION,
      wizardId,
    });

  if (ctState.hidden || ctState.readonly || field.disabled === true) {
    return { fieldName, error: '' };
  }

  const fieldValue = config.getValue ? config.getValue(values) : values[fieldName];
  const intent = params.intent ?? 'save';
  const uiForRequired: Record<string, FieldContentTypeDisplayState> = {
    ...(contentTypeFieldUi ?? {}),
    [fieldName]: ctState,
    ...(fieldId ? { [fieldId]: ctState } : {}),
  };
  const isRequired = getEffectiveRequiredForFieldValidation(field, uiForRequired, intent);
  const validationRules = resolveValidationRulesForField(field, { required: isRequired });
  if (!hasActiveFieldValidationRules(field, { required: isRequired, rules: validationRules })) {
    return { fieldName, error: '' };
  }

  const result = validateSchemaFieldValue(
    field,
    fieldValue,
    values as Record<string, unknown>,
    validationRules,
    { formSchema: schema },
  );

  return {
    fieldName,
    error: result.isValid ? '' : result.error || 'Invalid value',
  };
}

export function validateSingleSystemSectionField(
  fieldName: string,
  params: ValidateSystemSectionFieldsParams,
): { isValid: boolean; error: string } {
  const systemFieldConfigs = getSystemSectionFields(params.schema, params.values);
  if (systemFieldConfigs.length === 0) {
    return { isValid: true, error: '' };
  }

  const rules = getRulesForContentType(params.schema, params.activeContentTypeId ?? null);
  const wizardId = getEffectiveWizards(params.schema)[0]?.id ?? '__default__';

  if (
    rules.length > 0 &&
    isSectionHiddenByContentType({ rules, section: SYSTEM_SECTION, wizardId })
  ) {
    return { isValid: true, error: '' };
  }

  const config = systemFieldConfigs.find((entry) => {
    const partial = entry.getFieldConfig(params.schema, params.values);
    return String(partial.name || '').trim() === fieldName;
  });

  if (!config) {
    return { isValid: true, error: '' };
  }

  const validated = validateSystemSectionFieldConfig(config, params, rules, wizardId);
  const error = validated?.error ?? '';
  return { isValid: !error, error };
}

export function validateSystemSectionFields({
  schema,
  values,
  contentTypeFieldUi,
  activeContentTypeId = null,
  intent = 'save',
}: ValidateSystemSectionFieldsParams): { isValid: boolean; errors: FormErrors } {
  const systemFieldConfigs = getSystemSectionFields(schema, values);
  if (systemFieldConfigs.length === 0) {
    return { isValid: true, errors: {} };
  }

  const rules = getRulesForContentType(schema, activeContentTypeId);
  const wizardId = getEffectiveWizards(schema)[0]?.id ?? '__default__';

  if (
    rules.length > 0 &&
    isSectionHiddenByContentType({ rules, section: SYSTEM_SECTION, wizardId })
  ) {
    return { isValid: true, errors: {} };
  }

  let isValid = true;
  const errors: FormErrors = {};

  for (const config of systemFieldConfigs) {
    const validated = validateSystemSectionFieldConfig(
      config,
      { schema, values, contentTypeFieldUi, activeContentTypeId, intent },
      rules,
      wizardId,
    );
    if (!validated) continue;
    if (validated.error) {
      errors[validated.fieldName] = validated.error;
      isValid = false;
    }
  }

  return { isValid, errors };
}
