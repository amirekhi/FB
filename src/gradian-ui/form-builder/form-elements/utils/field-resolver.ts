import { FormSchema as BuilderFormSchema, FormField as BuilderFormField } from '@/gradian-ui/schema-manager/types/form-schema';
import { FormSchema, FormField } from '@/gradian-ui/schema-manager/types/form-schema';
import { AD_MODE } from '@/gradian-ui/shared/configs/env-config';
import { extractLabels } from './option-normalizer';
import {
  getDefaultLanguage,
  isTranslationArray,
  resolveFieldTranslationLanguages,
  resolveFromTranslationsArray,
  resolveDisplayLabel,
} from '@/gradian-ui/shared/utils/translation-utils';
import { useLanguageStore } from '@/stores/language.store';
import { getDisplayStrings, getPrimaryDisplayString } from '@/gradian-ui/data-display/utils/value-display';
import { formatDisplayDateLikeTable } from '@/gradian-ui/data-display/table/utils/display-date-format';
import { resolveEntityFieldRawValue } from '@/gradian-ui/shared/utils/json-utils';
import {
  formatFieldValueTextForRoleDisplay,
  formatLabeledSubtitleFieldSegment,
  isPickerLikeRoleComponent,
  resolvePickerEntry,
} from './role-field-display';

function schemaFieldDateIncludeTime(component: string | undefined): boolean | null {
  const c = String(component ?? '').toLowerCase();
  if (c === 'date') return false;
  if (c === 'datetime' || c === 'datetime-local') return true;
  return null;
}

function formatSchemaDateEntries(
  field: { component?: string },
  valueArray: unknown[],
  joiner: string,
  localeCode: string
): string | null {
  const includeTime = schemaFieldDateIncludeTime(field.component);
  if (includeTime === null) return null;
  const parts = valueArray
    .map((entry) => {
      if (entry === null || entry === undefined) return '';
      const d =
        entry instanceof Date
          ? entry
          : new Date(typeof entry === 'number' || typeof entry === 'string' ? entry : NaN);
      if (Number.isNaN(d.getTime())) return '';
      return formatDisplayDateLikeTable(d, includeTime, localeCode);
    })
    .filter(Boolean);
  if (parts.length === 0) return null;
  return parts.join(joiner).trim();
}

/**
 * Apply default properties to a field if they are not specified
 */
/** When AD_MODE is on, schema fields with hideInAD true are not rendered on forms. */
export function isFormFieldHiddenInAdMode(field: Pick<FormField, 'hideInAD'>): boolean {
  return Boolean(AD_MODE && field.hideInAD);
}

export const applyFieldUIDefaults = (field: FormField): FormField => {
  const fieldCopy = { ...field };
  
  // Apply defaults for colSpan and order only if not already specified
  if (fieldCopy.colSpan == null) {
    fieldCopy.colSpan = 1;
  }
  // Preserve order of 0, but default undefined/null to 999
  if (fieldCopy.order == null) {
    fieldCopy.order = 999; // Default high order for unsorted fields
  }
  
  return fieldCopy;
};

/**
 * Get all fields for a specific section from the schema
 */
export const getFieldsForSection = (schema: FormSchema | BuilderFormSchema, sectionId: string): FormField[] => {
  if (!schema?.fields) {
    return [];
  }
  return schema.fields
    .filter(field => field.sectionId === sectionId)
    .map(field => applyFieldUIDefaults(field));
};

/**
 * Get all fields from the schema that have a specific role
 */
export const getFieldsByRole = (schema: FormSchema, role: string): any[] => {
  const fields: any[] = [];
  if (schema?.fields) {
    schema.fields.forEach((field: any) => {
      if (field.role === role) {
        fields.push(field);
      }
    });
    // Sort by order to ensure consistent concatenation order
    fields.sort((a, b) => {
      const orderA = a.order ?? 999;
      const orderB = b.order ?? 999;
      return orderA - orderB;
    });
  }
  return fields;
};

/**
 * Get concatenated values by role (multiple fields with same role joined with |)
 * For picker fields, attempts to resolve the ID to a label from the target schema
 */
export const getValueByRole = (schema: FormSchema, data: any, role: string): string => {
  if (data == null) return '';
  const fields = getFieldsByRole(schema, role);
  if (fields.length === 0) return '';

  const joiner = role === 'title' ? ' ' : ' | ';

  const lang = useLanguageStore.getState?.()?.language || getDefaultLanguage();
  const defaultLang = getDefaultLanguage();

  const values = fields
    .map((field) => {
      if (role === 'subtitle') {
        return formatLabeledSubtitleFieldSegment(field, data, schema, lang, defaultLang, joiner);
      }
      const rawValue = resolveEntityFieldRawValue(data, field.name);
      return formatFieldValueTextForRoleDisplay(
        field,
        rawValue,
        data,
        schema,
        lang,
        defaultLang,
        joiner,
      );
    })
    .filter((val) => typeof val === 'string' && val.trim() !== '');

  return values.join(joiner).trim();
};

/**
 * Get single value by role (for backwards compatibility)
 * For picker fields, attempts to resolve the ID to a label from the target schema
 */
export const getSingleValueByRole = (schema: FormSchema, data: any, role: string, defaultValue: string = ''): string => {
  if (data == null) return defaultValue;
  const fields = getFieldsByRole(schema, role);
  if (fields.length === 0) return defaultValue;
  
  const field = fields[0];
  const joiner = role === 'title' ? ' ' : ' | ';
  const rawValue = resolveEntityFieldRawValue(data, field.name);
  
  if (rawValue === undefined || rawValue === null) {
    return defaultValue;
  }

  const uiLang = useLanguageStore.getState?.()?.language || getDefaultLanguage();
  const appDefault = getDefaultLanguage();
  const { lang, defaultLang } = resolveFieldTranslationLanguages(field, uiLang, appDefault);

  if (isTranslationArray(rawValue)) {
    return resolveFromTranslationsArray(rawValue, lang, defaultLang) || defaultValue;
  }

  const valueArray = Array.isArray(rawValue)
    ? rawValue
    : [rawValue];

  if (isPickerLikeRoleComponent(field.component) && field.targetSchema) {
    const pickerStrings = valueArray
      .map((entry) => resolvePickerEntry(field, entry, data, lang, defaultLang))
      .filter(Boolean);

    if (pickerStrings.length > 0) {
      return pickerStrings[0];
    }

    return defaultValue;
  }

  // Option-like or localized object / MultilingualText – never String(object)
  if (typeof rawValue === 'object' && rawValue !== null) {
    const resolved = getPrimaryDisplayString(rawValue);
    if (resolved && resolved.trim() !== '' && resolved !== '[object Object]') {
      return resolved;
    }
  }

  // For select fields, resolve ID to label from options
  if (field.component === 'select' && field.options && field.options.length > 0) {
    const selectStrings = valueArray
      .map((entry) => {
        if (entry === null || entry === undefined) return '';
        // If entry is an object, try to extract label
        if (typeof entry === 'object') {
          const labels = extractLabels(entry);
          if (labels.length > 0) return labels[0];
          return '';
        }
        // If entry is a string/number ID, find matching option
        const entryId = String(entry);
        const option = field.options.find((opt: { id?: string; value?: string; label?: unknown }) =>
          String(opt.id) === entryId || String(opt.value) === entryId
        );
        if (option) {
          return resolveDisplayLabel(option.label ?? option.id ?? entryId, lang, defaultLang) || entryId;
        }
        return entryId;
      })
      .filter(Boolean);

    if (selectStrings.length > 0) {
      return selectStrings[0];
    }
    return defaultValue;
  }

  const dateJoinedSingle = formatSchemaDateEntries(field, valueArray, joiner, lang);
  if (dateJoinedSingle) {
    const first = dateJoinedSingle.split(joiner).find(Boolean);
    if (first) return first.trim();
  }

  const labels = extractLabels(valueArray);
  if (labels.length > 0) {
    return labels[0];
  }
  
  const fallbackStrings = valueArray
    .map((entry) => {
      if (entry === null || entry === undefined) return '';
      if (typeof entry === 'object') {
        return (
          getPrimaryDisplayString(entry) ||
          resolveDisplayLabel(entry, lang, defaultLang) ||
          ''
        );
      }
      return String(entry);
    })
    .filter((s) => Boolean(s) && s !== '[object Object]');
  
  return fallbackStrings.length > 0 ? fallbackStrings[0] : defaultValue;
};

/**
 * Get concatenated display string(s) for all fields with the given role.
 * Uses getValueByRole for role resolution and getDisplayStrings for robust label extraction.
 */
export const getConcatenatedValueByRole = (
  schema: FormSchema,
  data: any,
  role: string,
  separator = ' | '
): string => {
  const raw = getValueByRole(schema, data, role);
  const strings = getDisplayStrings(raw);
  if (strings.length === 0) {
    return '';
  }
  return strings.join(separator);
};

/** Joiner between multiple card-line fields sharing the same role (subtitle, description, …). */
export const CARD_ROLE_FIELD_JOINER = ' | ';

export function isSwitchFieldComponent(field: { component?: string } | null | undefined): boolean {
  return String(field?.component ?? '').toLowerCase() === 'switch';
}

/**
 * Plain text segment for one schema field when building card subtitle/description lines.
 * Uses {@link getValueByRole} when the field has a role; otherwise {@link getDisplayStrings} on raw row data.
 */
export function getCardFieldTextSegment(field: any, data: any, schema: FormSchema): string {
  if (field?.role) {
    return getValueByRole({ ...schema, fields: [field] } as FormSchema, data, field.role).trim();
  }
  const raw = data[field.name];
  const lang = useLanguageStore.getState?.()?.language || getDefaultLanguage();
  const appDefault = getDefaultLanguage();
  if (isTranslationArray(raw)) {
    const preferred = resolveFieldTranslationLanguages(field, lang, appDefault);
    return resolveFromTranslationsArray(raw, preferred.lang, preferred.defaultLang);
  }
  const valueArray = Array.isArray(raw) ? raw : raw !== undefined && raw !== null ? [raw] : [];
  const dateLine = formatSchemaDateEntries(field, valueArray, CARD_ROLE_FIELD_JOINER, lang);
  if (dateLine) return dateLine;
  return getDisplayStrings(raw).join(CARD_ROLE_FIELD_JOINER).trim();
}

/**
 * Resolve field by ID from form schema
 */
export const resolveFieldById = (schema: FormSchema, fieldId: string): any => {
  if (!schema?.fields) {
    return { id: fieldId, name: fieldId };
  }
  
  const field = schema.fields.find(f => f.id === fieldId);
  if (!field) {
    return { id: fieldId, name: fieldId };
  }
  return field;
};

/**
 * Get field value from data using dot notation
 */
export const getFieldValue = (fieldPath: string, data: any) => {
  return fieldPath.split('.').reduce((obj, key) => obj?.[key], data);
};

/**
 * Get array values by role - specifically for badge/category fields
 */
export const getArrayValuesByRole = (schema: FormSchema | null | undefined, data: any, role: string): any[] => {
  if (!schema || !Array.isArray(schema.fields) || data === null || data === undefined) {
    return [];
  }

  const fields = getFieldsByRole(schema, role);
  if (fields.length === 0) return [];
  
  // Get the first field with this role
  const fieldName = fields[0].name;
  const value = data[fieldName];
  
  // Return as array if it exists and is an array
  if (value !== undefined && value !== null && Array.isArray(value)) {
    return value;
  }
  
  return [];
};

/**
 * Get metrics by role - specifically for performance metrics fields
 */
export const getMetricsByRole = (schema: FormSchema, data: any, role: string): any => {
  const fields = getFieldsByRole(schema, role);
  if (fields.length === 0) return null;
  
  // Get the first field with this role
  const fieldName = fields[0].name;
  const value = data[fieldName];
  
  // Return the object if it exists and is not an array
  if (value !== undefined && value !== null && typeof value === 'object' && !Array.isArray(value)) {
    return value;
  }
  
  return null;
};

// resolvePickerEntry lives in role-field-display.ts (shared with subtitle formatting)
export { resolvePickerEntry } from './role-field-display';

