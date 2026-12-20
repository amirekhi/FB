import type { FormField } from '../types/form-schema';
import { mergeFieldUpdate } from './field-default-value-utils';

const TEMPLATE_VAR_PATTERN = /\{\{([^}]+)\}\}/g;

/**
 * Rename a field reference inside a single `{{context.path...}}` token.
 * Supports formData, reference, and relation variable paths.
 */
export function renameFieldNameInTemplateToken(
  inner: string,
  oldName: string,
  newName: string,
): string {
  if (!oldName || !newName || oldName === newName) return inner;

  const parts = inner.trim().split('.').filter(Boolean);
  if (parts.length === 0) return inner;

  const contextKey = parts[0];
  let fieldIndex = -1;

  if (contextKey === 'formData' || contextKey === 'reference') {
    fieldIndex = 1;
  } else if (contextKey === 'relation') {
    fieldIndex = 3;
  }

  if (fieldIndex < 0 || fieldIndex >= parts.length || parts[fieldIndex] !== oldName) {
    return inner;
  }

  parts[fieldIndex] = newName;
  return parts.join('.');
}

/** Replace `{{...}}` field-name references in a template string. */
export function renameFieldNameInTemplateString(
  value: string,
  oldName: string,
  newName: string,
): string {
  if (!value || !oldName || !newName || oldName === newName) return value;

  return value.replace(TEMPLATE_VAR_PATTERN, (match, inner: string) => {
    const nextInner = renameFieldNameInTemplateToken(inner, oldName, newName);
    return nextInner === inner ? match : `{{${nextInner}}}`;
  });
}

function renameFieldNameInValidation(
  validation: FormField['validation'],
  oldName: string,
  newName: string,
): FormField['validation'] {
  if (!validation) return validation;

  const next = { ...validation };
  let changed = false;

  for (const key of ['min', 'max', 'equal'] as const) {
    const bound = next[key];
    if (typeof bound === 'string' && bound.includes('{{')) {
      const renamed = renameFieldNameInTemplateString(bound, oldName, newName);
      if (renamed !== bound) {
        next[key] = renamed;
        changed = true;
      }
    }
  }

  return changed ? next : validation;
}

/** Update formula / template references after a schema field rename. */
export function renameFieldReferencesInField(
  field: FormField,
  oldName: string,
  newName: string,
): FormField {
  if (!oldName || !newName || oldName === newName) return field;

  let next: FormField = field;
  let changed = false;

  if (typeof field.formula === 'string' && field.formula.includes('{{')) {
    const renamedFormula = renameFieldNameInTemplateString(field.formula, oldName, newName);
    if (renamedFormula !== field.formula) {
      next = { ...next, formula: renamedFormula };
      changed = true;
    }
  }

  if (typeof field.defaultValue === 'string' && field.defaultValue.includes('{{')) {
    const renamedDefault = renameFieldNameInTemplateString(field.defaultValue, oldName, newName);
    if (renamedDefault !== field.defaultValue) {
      next = { ...next, defaultValue: renamedDefault };
      changed = true;
    }
  }

  const renamedValidation = renameFieldNameInValidation(field.validation, oldName, newName);
  if (renamedValidation !== field.validation) {
    next = { ...next, validation: renamedValidation };
    changed = true;
  }

  return changed ? next : field;
}

export function renameFieldReferencesInFields(
  fields: FormField[],
  oldName: string,
  newName: string,
): FormField[] {
  if (!oldName || !newName || oldName === newName) return fields;
  return fields.map((field) => renameFieldReferencesInField(field, oldName, newName));
}

export function applyFieldUpdatesWithRename(
  fields: FormField[],
  fieldId: string,
  updates: Partial<FormField>,
): FormField[] {
  const currentField = fields.find((f) => f.id === fieldId);
  if (!currentField) return fields;

  const merged = mergeFieldUpdate(currentField, updates);
  const oldName = currentField.name;
  const newName = merged.name;

  let updatedFields = fields.map((f) => (f.id === fieldId ? merged : f));

  if (oldName && newName && oldName !== newName) {
    updatedFields = renameFieldReferencesInFields(updatedFields, oldName, newName);
  }

  return updatedFields;
}
