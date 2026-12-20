import type { FormErrors, FormField, FormSchema, FormSection } from '@/gradian-ui/schema-manager/types/form-schema';
import { getSectionTranslatedTitle } from '@/gradian-ui/schema-manager/utils/schema-utils';
import { resolveFieldLabel } from '@/gradian-ui/schema-manager/utils/uniqueness-strategy-utils';
import { TRANSLATION_KEYS } from '@/gradian-ui/shared/translations';
import {
  entitySystemFieldKindFromName,
  resolveEntitySystemFieldLabel,
} from '@/gradian-ui/shared/utils/entity-system-field-label';

export type FormValidationErrorSummary = {
  message: string;
  subtitle?: string;
};

type TranslateFn = (key: string, fallback: string) => string;

type BuildFormValidationErrorSummaryParams = {
  errors: FormErrors;
  schema: Pick<FormSchema, 'sections' | 'fields' | 'singular_name' | 'singular_name_translations'>;
  values?: Record<string, unknown>;
  language: string;
  defaultLang: string;
  requiredFieldMessage: string;
  requiredFieldsTitle: string;
  validationErrorsTitle: string;
  /** App translator for system-section field labels (entityType, status, …). */
  translate?: TranslateFn;
  itemLabelPrefix?: (itemIndex: number) => string;
};

const isTruthyError = (value: unknown): value is string =>
  typeof value === 'string' && value.trim().length > 0;

const normalizeErrorText = (value: string): string => value.trim().toLowerCase();

/** Known system-section field names → translation key + English fallback. */
const SYSTEM_FIELD_LABELS: Record<string, { key: string; fallback: string }> = {
  status: { key: TRANSLATION_KEYS.LABEL_STATUS, fallback: 'Status' },
  relatedCompanies: { key: TRANSLATION_KEYS.LABEL_RELATED_COMPANIES, fallback: 'Related Companies' },
  relatedTenants: { key: TRANSLATION_KEYS.LABEL_RELATED_TENANTS, fallback: 'Related Tenants' },
  assignedTo: { key: TRANSLATION_KEYS.LABEL_ASSIGNED_TO, fallback: 'Assigned To' },
  dueDate: { key: TRANSLATION_KEYS.LABEL_DUE_DATE, fallback: 'Due Date' },
  startDate: { key: TRANSLATION_KEYS.LABEL_START_DATE, fallback: 'Start Date' },
  parent: { key: TRANSLATION_KEYS.LABEL_PARENT_HIERARCHICAL, fallback: 'Parent' },
  inactive: { key: TRANSLATION_KEYS.LABEL_INACTIVE, fallback: 'Inactive' },
  isTestData: { key: TRANSLATION_KEYS.LABEL_TEST_DATA, fallback: 'Test data' },
  isForce: { key: TRANSLATION_KEYS.LABEL_FORCE, fallback: 'Force' },
  forceReason: { key: TRANSLATION_KEYS.LABEL_FORCE_REASON, fallback: 'Force Reason' },
  forceGroup: { key: TRANSLATION_KEYS.LABEL_FORCE_GROUP, fallback: 'Force Group' },
  terminationReason: {
    key: TRANSLATION_KEYS.LABEL_TERMINATION_REASON,
    fallback: 'Termination Reason',
  },
  terminationGroup: {
    key: TRANSLATION_KEYS.LABEL_TERMINATION_GROUP,
    fallback: 'Termination Group',
  },
  referenceEntity: { key: TRANSLATION_KEYS.LABEL_REFERENCE_ENTITY, fallback: 'Reference to {name}' },
  approvalToPostLevel: {
    key: TRANSLATION_KEYS.LABEL_APPROVAL_TO_POST_LEVEL,
    fallback: 'Approval To Post Level',
  },
  requireMyApproval: {
    key: TRANSLATION_KEYS.LABEL_REQUIRE_MY_APPROVAL,
    fallback: 'Require My Approval',
  },
};

export function isRequiredFieldErrorMessage(
  error: string,
  requiredFieldMessage: string,
): boolean {
  const normalized = normalizeErrorText(error);
  const required = normalizeErrorText(requiredFieldMessage);
  if (normalized === required) return true;
  return (
    normalized === 'this field is required' ||
    normalized === 'این فیلد الزامی است' ||
    normalized === 'at least one item is required' ||
    normalized === 'حداقل یک مورد الزامی است' ||
    normalized.includes('field is required') ||
    normalized.includes('item is required') ||
    normalized.includes('الزامی است')
  );
}

function resolveSectionTitle(
  section: Pick<FormSection, 'id' | 'title' | 'titleTranslations'> | undefined,
  language: string,
  fallback: string,
): string {
  if (!section) return fallback;
  return getSectionTranslatedTitle(section, language, fallback) || fallback;
}

function resolveSchemaFieldLabel(
  field: Pick<FormField, 'name' | 'label' | 'translations'> | undefined,
  fieldName: string,
  schema: BuildFormValidationErrorSummaryParams['schema'],
  language: string,
  defaultLang: string,
  translate?: TranslateFn,
): string {
  const namedKind = entitySystemFieldKindFromName(fieldName);
  if (namedKind) {
    return resolveEntitySystemFieldLabel(namedKind, schema, language, defaultLang);
  }

  if (field) {
    const fromField = resolveFieldLabel(field, language, defaultLang);
    if (fromField && fromField !== fieldName) return fromField;
    if (fromField) return fromField;
  }

  const system = SYSTEM_FIELD_LABELS[fieldName];
  if (system) {
    return translate?.(system.key, system.fallback) || system.fallback;
  }

  return fieldName;
}

/**
 * Builds a top-of-form validation alert: title + aggregated field list so users
 * can see which required/invalid fields failed (not only a generic "required").
 * Section/field labels honor the selected language (`titleTranslations` / `translations`).
 */
export function buildFormValidationErrorSummary(
  params: BuildFormValidationErrorSummaryParams,
): FormValidationErrorSummary {
  const {
    errors,
    schema,
    values = {},
    language,
    defaultLang,
    requiredFieldMessage,
    requiredFieldsTitle,
    validationErrorsTitle,
    translate,
    itemLabelPrefix = (itemIndex) => `Item ${itemIndex + 1}`,
  } = params;

  const suppressedSectionErrors = new Set<string>();
  const labeledErrors: Array<{ label: string; error: string }> = [];

  // Section-level repeating errors (min/max items)
  for (const [key, value] of Object.entries(errors)) {
    if (!isTruthyError(value)) continue;
    const section = schema.sections.find((s) => s.id === key);
    if (!section?.isRepeatingSection) continue;

    if (section.repeatingConfig?.targetSchema) {
      const sectionValue = values[key];
      if (Array.isArray(sectionValue) && sectionValue.length > 0) {
        suppressedSectionErrors.add(key);
        continue;
      }
    }

    const sectionTitle = resolveSectionTitle(section, language, section.id);
    labeledErrors.push({ label: sectionTitle, error: value });
  }

  // Repeating item field errors: section[index].field
  for (const [key, value] of Object.entries(errors)) {
    if (!isTruthyError(value) || !key.includes('[') || !key.includes(']')) continue;
    const match = key.match(/^(.+)\[(\d+)\]\.(.+)$/);
    if (!match) {
      labeledErrors.push({ label: key, error: value });
      continue;
    }
    const [, sectionId, itemIndex, fieldName] = match;
    const section = schema.sections.find((s) => s.id === sectionId);
    const field = schema.fields.find((f) => f.sectionId === sectionId && f.name === fieldName);
    if (field?.inactive === true) {
      continue;
    }
    const sectionTitle = resolveSectionTitle(section, language, sectionId);
    const fieldLabel = resolveSchemaFieldLabel(field, fieldName, schema, language, defaultLang, translate);
    labeledErrors.push({
      label: `${sectionTitle} - ${itemLabelPrefix(parseInt(itemIndex, 10))} (${fieldLabel})`,
      error: value,
    });
  }

  // Regular field / remaining errors
  for (const [key, value] of Object.entries(errors)) {
    if (!isTruthyError(value) || suppressedSectionErrors.has(key)) continue;
    if (schema.sections.some((s) => s.id === key && s.isRepeatingSection)) continue;
    if (key.includes('[') && key.includes(']')) continue;

    const field = schema.fields.find((f) => f.name === key);
    if (field) {
      if (field.inactive === true) {
        continue;
      }
      const fieldLabel = resolveSchemaFieldLabel(field, field.name, schema, language, defaultLang, translate);
      const section = schema.sections.find((s) => s.id === field.sectionId);
      const sectionTitle = section ? resolveSectionTitle(section, language, '') : '';
      labeledErrors.push({
        label: sectionTitle ? `${sectionTitle} › ${fieldLabel}` : fieldLabel,
        error: value,
      });
      continue;
    }

    const section = schema.sections.find((s) => s.id === key);
    if (section) {
      labeledErrors.push({
        label: resolveSectionTitle(section, language, section.id),
        error: value,
      });
      continue;
    }

    // System section fields (entityType, status, …) or unknown keys
    labeledErrors.push({
      label: resolveSchemaFieldLabel(undefined, key, schema, language, defaultLang, translate),
      error: value,
    });
  }

  if (labeledErrors.length === 0) {
    return { message: '' };
  }

  const allRequired = labeledErrors.every(({ error }) =>
    isRequiredFieldErrorMessage(error, requiredFieldMessage),
  );

  const labels = labeledErrors.map(({ label }) => label);
  const subtitle = allRequired
    ? labels.join(' · ')
    : labeledErrors.map(({ label, error }) => `${label}: ${error}`).join(' · ');

  return {
    message: allRequired ? requiredFieldsTitle : validationErrorsTitle,
    subtitle,
  };
}
