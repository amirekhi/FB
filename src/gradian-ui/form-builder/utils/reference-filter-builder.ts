import { getDefaultLanguage } from '@/gradian-ui/shared/utils/translation-utils';
import { useLanguageStore } from '@/stores/language.store';
import { extractFromDynamicContext } from './dynamic-context-extractor';
import { extractValueFromContext } from './dynamic-context-replacer';

function getCurrentLanguage(): string {
  try {
    const lang = useLanguageStore.getState?.()?.getLanguage?.();
    if (lang) return lang;
  } catch {
    // ignore (SSR or store unavailable)
  }
  return getDefaultLanguage();
}

type StaticQueryParams = Record<string, string | number | boolean | undefined | null>;

/** Genora DSL only stores `source parameter-items "<groupId>"` — restore relation defaults. */
export const PARAMETER_ITEMS_REFERENCE_SCHEMA = 'parameter-groups';
export const PARAMETER_ITEMS_RELATION_TYPE_ID = 'HAS_PARAMETER_ITEM';

/**
 * When a field targets parameter-items with a referenceEntityId (parameter group),
 * default referenceSchema / referenceRelationTypeId if omitted (e.g. after Genora import).
 */
export function resolveParameterItemReferenceDefaults(input: {
  targetSchema?: string | null;
  referenceEntityId?: string | null;
  referenceSchema?: string | null;
  referenceRelationTypeId?: string | null;
}): {
  referenceSchema: string | undefined;
  referenceRelationTypeId: string | undefined;
} {
  const target = input.targetSchema?.trim() || '';
  const entityId = input.referenceEntityId?.trim() || '';
  const referenceSchema = input.referenceSchema?.trim() || undefined;
  const referenceRelationTypeId = input.referenceRelationTypeId?.trim() || undefined;

  if (target !== 'parameter-items' || !entityId) {
    return { referenceSchema, referenceRelationTypeId };
  }

  return {
    referenceSchema: referenceSchema || PARAMETER_ITEMS_REFERENCE_SCHEMA,
    referenceRelationTypeId: referenceRelationTypeId || PARAMETER_ITEMS_RELATION_TYPE_ID,
  };
}

const SAFE_QUERY_KEY = /^[a-zA-Z0-9_-]+$/;
const SAFE_QUERY_VALUE = /^[a-zA-Z0-9_.:-]+$/;

const ALLOWED_PARAMETER_TYPES = new Set(['general', 'status', 'entity-type', 'force-group', 'rating']);

const isSafeQueryPair = (key: string, value: string): boolean => {
  if (!SAFE_QUERY_KEY.test(key)) return false;
  if (!SAFE_QUERY_VALUE.test(value)) return false;
  if (key === 'parameterType' && !ALLOWED_PARAMETER_TYPES.has(value)) return false;
  return true;
};

export const appendStaticQueryParams = (url: string, queryParams?: StaticQueryParams): string => {
  if (!url || !queryParams) return url;
  const nextUrl = new URL(url, 'http://localhost');
  Object.entries(queryParams).forEach(([key, rawValue]) => {
    if (rawValue === undefined || rawValue === null) return;
    const value = String(rawValue).trim();
    if (!value) return;
    if (!isSafeQueryPair(key, value)) return;
    nextUrl.searchParams.set(key, value);
  });
  const query = nextUrl.searchParams.toString();
  return `${nextUrl.pathname}${query ? `?${query}` : ''}`;
};

/** Append `includeIds` for targeted lookup-option hydration (comma-separated ids). */
export function appendIncludeIdsToUrl(url: string, includeIds: string | string[]): string {
  const ids = (Array.isArray(includeIds) ? includeIds : [includeIds])
    .map((id) => String(id).trim())
    .filter(Boolean);
  if (!ids.length || !url) return url;
  const joined = ids.join(',');
  try {
    const nextUrl = new URL(url, 'http://localhost');
    nextUrl.searchParams.set('includeIds', joined);
    const query = nextUrl.searchParams.toString();
    return `${nextUrl.pathname}${query ? `?${query}` : ''}`;
  } catch {
    const sep = url.includes('?') ? '&' : '?';
    return `${url}${sep}includeIds=${encodeURIComponent(joined)}`;
  }
}

/**
 * Builds a sourceUrl for filtering picker items based on a reference entity relation.
 * This is used to filter items (like parameter-items) based on their
 * relation to a parent entity (like parameter-groups).
 * 
 * @param params - Configuration for building the reference filter URL
 * @param params.referenceSchema - Schema of the reference entity (e.g., "parameter-groups")
 * @param params.referenceRelationTypeId - Relation type ID (e.g., "HAS_PARAMETER_ITEM")
 * @param params.referenceEntityId - ID of the reference entity, can be static or use dynamic context
 * @param params.targetSchema - Target schema to filter (e.g., "parameter-items") - optional, defaults to targetSchema from field
 * @param params.schema - Form schema object (for dynamic context extraction, optional)
 * @param params.values - Form values (for dynamic context extraction, optional)
 * @returns Source URL string or empty string if parameters are invalid
 * 
 * @example
 * // Static reference entity ID
 * buildReferenceFilterUrl({
 *   referenceSchema: 'parameter-groups',
 *   referenceRelationTypeId: 'HAS_PARAMETER_ITEM',
 *   referenceEntityId: '01KCXSBQMD17BR96WWSKBJMEZ4',
 *   targetSchema: 'parameter-items'
 * })
 * // Returns: '/api/all-relations/parameter-groups/01KCXSBQMD17BR96WWSKBJMEZ4/parameter-items/HAS_PARAMETER_ITEM?direction=both'
 * 
 * @example
 * // Dynamic reference entity ID from schema
 * buildReferenceFilterUrl({
 *   referenceSchema: 'parameter-groups',
 *   referenceRelationTypeId: 'HAS_PARAMETER_ITEM',
 *   referenceEntityId: '{{formSchema.parameterGroup.[0].id}}',
 *   targetSchema: 'parameter-items',
 *   schema: formSchema
 * })
 * 
 * @example
 * // Dynamic reference entity ID from form data
 * buildReferenceFilterUrl({
 *   referenceSchema: 'categories',
 *   referenceRelationTypeId: 'HAS_SUBCATEGORY',
 *   referenceEntityId: '{{formData.category.id}}',
 *   targetSchema: 'subcategories',
 *   values: formValues
 * })
 */
export function buildReferenceFilterUrl(params: {
  referenceSchema: string;
  referenceRelationTypeId: string;
  referenceEntityId: string;
  targetSchema?: string;
  schema?: any;
  values?: any;
  queryParams?: StaticQueryParams;
}): string {
  const { referenceSchema, referenceRelationTypeId, referenceEntityId, targetSchema, schema, values, queryParams: staticQueryParams } = params;

  // Validate required parameters
  if (!referenceSchema || !referenceRelationTypeId || !referenceEntityId) {
    return '';
  }

  // Resolve referenceEntityId - check if it uses dynamic context syntax
  let resolvedEntityId: string = '';
  
  if (referenceEntityId.includes('{{') && referenceEntityId.includes('}}')) {
    // Extract dynamic context pattern: {{contextKey.path}}
    const match = referenceEntityId.match(/\{\{(\w+)\.([^}]+)\}\}/);
    if (match) {
      const [, contextKey, path] = match;
      
      // Try using provided schema/values first (more reliable)
      if (contextKey === 'formSchema' && schema) {
        resolvedEntityId = extractValueFromContext('formSchema', path, { formSchema: schema });
      } else if (contextKey === 'formData' && values) {
        resolvedEntityId = extractValueFromContext('formData', path, { formData: values });
      } else {
        // Fallback to using extractFromDynamicContext (uses dynamic context store)
        // This is URI-encoded, so we decode it
        if (contextKey === 'formSchema') {
          resolvedEntityId = decodeURIComponent(extractFromDynamicContext('formSchema', path));
        } else if (contextKey === 'formData') {
          resolvedEntityId = decodeURIComponent(extractFromDynamicContext('formData', path));
        }
      }
      
      // If dynamic resolution failed and we got an empty string, return empty to indicate failure
      // This allows the caller to handle the case where dynamic context isn't ready yet
      if (!resolvedEntityId || resolvedEntityId === '') {
        return '';
      }
    } else {
      // Invalid dynamic context syntax - return empty
      return '';
    }
  } else {
    // Static value - use as-is (trim whitespace to handle any accidental spaces)
    resolvedEntityId = referenceEntityId.trim();
  }

  // If resolved entity ID is empty, return empty string
  if (!resolvedEntityId || resolvedEntityId === '') {
    return '';
  }

  // Build the API URL using the path-based all-relations route.
  const safeSchema = encodeURIComponent(referenceSchema);
  const safeEntityId = encodeURIComponent(resolvedEntityId);
  const safeRelationType = encodeURIComponent(referenceRelationTypeId);
  const baseUrl = targetSchema
    ? `/api/all-relations/${safeSchema}/${safeEntityId}/${encodeURIComponent(targetSchema)}/${safeRelationType}`
    : `/api/all-relations/${safeSchema}/${safeEntityId}`;

  return appendStaticQueryParams(`${baseUrl}?direction=both`, staticQueryParams);
}

/**
 * Resolves referenceEntityId (static or dynamic context) to a string.
 * Shared by buildReferenceFilterUrl, buildLookupOptionsUrl, and picker "view list" navigation.
 */
export function resolveReferenceEntityId(
  referenceEntityId: string,
  schema?: any,
  values?: any
): string {
  if (!referenceEntityId || typeof referenceEntityId !== 'string') {
    return '';
  }
  if (!referenceEntityId.includes('{{') || !referenceEntityId.includes('}}')) {
    return referenceEntityId.trim();
  }
  const match = referenceEntityId.match(/\{\{(\w+)\.([^}]+)\}\}/);
  if (!match) return '';
  const [, contextKey, path] = match;
  let resolved: string = '';
  if (contextKey === 'formSchema' && schema) {
    resolved = extractValueFromContext('formSchema', path, { formSchema: schema });
  } else if (contextKey === 'formData' && values) {
    resolved = extractValueFromContext('formData', path, { formData: values });
  } else {
    if (contextKey === 'formSchema') {
      resolved = decodeURIComponent(extractFromDynamicContext('formSchema', path));
    } else if (contextKey === 'formData') {
      resolved = decodeURIComponent(extractFromDynamicContext('formData', path));
    }
  }
  return typeof resolved === 'string' && resolved.trim() !== '' ? resolved.trim() : '';
}

/**
 * Builds sourceUrl for lookup options when targetSchema=lookups and referenceEntityId is the lookup id.
 * Calls GET /api/lookups/options/[lookup-id] which returns normalized options [{ id, label, icon, color }].
 *
 * @param params.referenceEntityId - Lookup id (static or dynamic e.g. "{{formData.lookup.id}}")
 * @param params.schema - Form schema (for dynamic context)
 * @param params.values - Form values (for dynamic context)
 */
export function buildLookupOptionsUrl(params: {
  referenceEntityId: string;
  schema?: any;
  values?: any;
  /** When set (e.g. server/MCP), avoids client language store. */
  locale?: string;
}): string {
  const { referenceEntityId, schema, values, locale: localeParam } = params;
  if (!referenceEntityId || typeof referenceEntityId !== 'string') {
    return '';
  }
  const resolvedId = resolveReferenceEntityId(referenceEntityId, schema, values);
  if (!resolvedId) {
    return '';
  }
  const locale = localeParam?.trim() || getCurrentLanguage();
  return `/api/lookups/options/${encodeURIComponent(resolvedId)}?locale=${encodeURIComponent(locale)}`;
}

