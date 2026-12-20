import type { DynamicContextData } from './dynamic-context-replacer';
import { replaceDynamicContextInObject } from './dynamic-context-replacer';

const TEMPLATE_PATTERN = /\{\{[^}]+\}\}/;

export function isBlankQueryParamValue(value: unknown): boolean {
  if (value === undefined || value === null) return true;
  return String(value).trim() === '';
}

/** Drop query params whose trimmed string value is empty. */
export function omitBlankQueryParamValues<T extends Record<string, unknown>>(
  params: T | undefined,
): Partial<T> | undefined {
  if (!params || typeof params !== 'object') return undefined;
  const result: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(params)) {
    if (isBlankQueryParamValue(value)) continue;
    result[key] = value;
  }
  return Object.keys(result).length > 0 ? (result as Partial<T>) : undefined;
}

/**
 * Keys whose schema template used {{...}} but resolved to a blank value
 * (e.g. PartIDs from {{formData.part.id}} before part is selected).
 */
export function getUnresolvedTemplateQueryParamKeys(
  staticQueryParams: Record<string, unknown> | undefined,
  resolvedQueryParams: Record<string, unknown> | undefined,
): string[] {
  if (!staticQueryParams || typeof staticQueryParams !== 'object') return [];
  const unresolved: string[] = [];
  for (const [key, template] of Object.entries(staticQueryParams)) {
    if (typeof template !== 'string' || !TEMPLATE_PATTERN.test(template)) continue;
    const resolved = resolvedQueryParams?.[key];
    if (isBlankQueryParamValue(resolved)) {
      unresolved.push(key);
    }
  }
  return unresolved;
}

/** Field names whose queryParams templates reference `formData.<changedFieldName>`. */
export function getDependentPickerFieldNames(
  fields: Array<{ name?: string; queryParams?: Record<string, unknown> }> | undefined,
  changedFieldName: string,
): string[] {
  if (!fields?.length || !changedFieldName.trim()) return [];
  const needle = `{{formData.${changedFieldName}`;
  const names: string[] = [];
  for (const field of fields) {
    const qp = field.queryParams;
    if (!qp || typeof qp !== 'object') continue;
    const depends = Object.values(qp).some(
      (template) => typeof template === 'string' && template.includes(needle),
    );
    if (depends && field.name?.trim()) {
      names.push(field.name.trim());
    }
  }
  return names;
}

export function resolveQueryParamsFromTemplates(
  staticQueryParams: Record<string, unknown> | undefined,
  data?: DynamicContextData,
): Record<string, unknown> | undefined {
  if (!staticQueryParams || typeof staticQueryParams !== 'object') return undefined;
  return replaceDynamicContextInObject(staticQueryParams, data) as Record<string, unknown>;
}
