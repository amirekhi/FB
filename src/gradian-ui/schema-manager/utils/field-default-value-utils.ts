import type { FormField, FormSchema } from '../types/form-schema';
import { resolveDisplayLabel } from '@/gradian-ui/shared/utils/translation-utils';
import { normalizeEntityCodeField } from './builder-utils';

/** Components that cannot meaningfully set a schema-level default in the field editor. */
const COMPONENTS_WITHOUT_DEFAULT_VALUE = new Set([
  'formula',
  'graph',
  'opc-designer',
  'ai-response',
  'presentation-slider',
  'code-viewer',
  'image-viewer',
  'video-viewer',
  'signature-pad',
  'swipe-button',
  'barcode-scanner',
]);

function normalizeComponentId(component: string | undefined): string {
  return (component ?? '').trim().toLowerCase().replace(/_/g, '-');
}

export function componentSupportsDefaultValue(component: string | undefined): boolean {
  if (!component) return false;
  return !COMPONENTS_WITHOUT_DEFAULT_VALUE.has(normalizeComponentId(component));
}

/** True when the field has a persisted schema default (null counts as unset for sliders). */
export function fieldHasDefaultValue(field: Partial<FormField>): boolean {
  return field.defaultValue !== undefined && !isUnsetFieldDefaultValue(field.defaultValue);
}

function resolveOptionLabel(field: Partial<FormField>, id: string): string {
  const opt = field.options?.find((o) => o.id === id || o.value === id);
  return resolveDisplayLabel(opt?.label) || id;
}

/** Plain-text tooltip for field list badges (resolves option labels when possible). */
export function formatFieldDefaultValueForTooltip(
  field: Partial<FormField>,
  value: unknown,
): string {
  if (value === undefined) return '';
  if (value === null) return 'null';
  if (typeof value === 'boolean') return value ? 'true' : 'false';
  if (typeof value === 'number') return String(value);
  if (typeof value === 'string') {
    return resolveOptionLabel(field, value);
  }
  if (Array.isArray(value)) {
    const parts = value.map((item) =>
      typeof item === 'string' ? resolveOptionLabel(field, item) : String(item),
    );
    const joined = parts.join(', ');
    return joined.length > 500 ? `${joined.slice(0, 497)}…` : joined;
  }
  try {
    const json = JSON.stringify(value);
    return json.length > 500 ? `${json.slice(0, 497)}…` : json;
  } catch {
    return String(value);
  }
}

/** True when the user cleared the default and the property should be removed from the field. */
export function isUnsetFieldDefaultValue(value: unknown): boolean {
  return value === undefined || value === null || value === '';
}

/** Apply a default-value edit onto a field object (returns a new object; sets defaultValue to undefined when cleared). */
export function patchFieldDefaultValue(
  field: Partial<FormField>,
  value: unknown,
): Partial<FormField> {
  if (isUnsetFieldDefaultValue(value)) {
    return { ...field, defaultValue: undefined };
  }
  return { ...field, defaultValue: value };
}

/** Compare saved field vs in-dialog edits (same merge/normalize path as save). */
export function hasFieldEditorUnsavedChanges(
  field: FormField,
  tempField: Partial<FormField>,
  schemaContext?: Pick<FormSchema, 'allowDataEntityCode' | 'fields'>,
): boolean {
  const baseline = normalizeEntityCodeField(field, schemaContext);
  const working = normalizeEntityCodeField(mergeFieldUpdate(field, tempField), schemaContext);
  return JSON.stringify(baseline) !== JSON.stringify(working);
}

/** Merge field updates; explicitly cleared defaultValue (undefined) removes the property. */
export function mergeFieldUpdate(
  current: FormField,
  updates: Partial<FormField>,
): FormField {
  const merged = { ...current, ...updates } as FormField;
  if ('defaultValue' in updates && updates.defaultValue === undefined) {
    delete merged.defaultValue;
  }
  return merged;
}
