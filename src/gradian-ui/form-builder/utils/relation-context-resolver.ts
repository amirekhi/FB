import { apiRequest } from '@/gradian-ui/shared/utils/api';
import { safeGetProperty, isPrototypePollutionKey } from '@/gradian-ui/shared/utils/security-utils';
import { resolveDisplayLabel, getDefaultLanguage } from '@/gradian-ui/shared/utils/translation-utils';
import { replaceDynamicContext } from './dynamic-context-replacer';

type ApiRequestFn = typeof apiRequest;

let apiRequestOverride: ApiRequestFn | null = null;

function getApiRequest(): ApiRequestFn {
  return apiRequestOverride ?? apiRequest;
}

/** @internal Used by unit tests only */
export function setRelationContextApiRequestForTests(fn: ApiRequestFn | null): void {
  apiRequestOverride = fn;
  clearFormRelationCache();
}

export const FORM_RELATION_PATTERN = /\{\{formRelation\.([^}]+)\}\}/g;

export type FormRelationContext = {
  formSchema?: { id?: string } | null;
  formData?: { id?: string } | null;
};

export type ParsedFormRelationPath = {
  relationSchemaId: string;
  fieldPath: string;
};

const relationFetchCache = new Map<string, Promise<any[]>>();

/** Clear in-memory relation cache (for tests). */
export function clearFormRelationCache(): void {
  relationFetchCache.clear();
}

export function hasFormRelationContext(template: string): boolean {
  if (!template || typeof template !== 'string') return false;
  return /\{\{formRelation\.[^}]+\}\}/.test(template);
}

/**
 * Parse `services.id`, `services.[0].id`, or `services.name` into schema id + field path.
 */
export function parseFormRelationPath(path: string): ParsedFormRelationPath | null {
  const trimmed = path.trim();
  if (!trimmed) return null;

  const parts = trimmed.split('.').filter(Boolean);
  if (parts.length === 0) return null;

  const relationSchemaId = parts[0];
  if (!relationSchemaId || isPrototypePollutionKey(relationSchemaId)) return null;

  const fieldPath = parts.slice(1).join('.');
  return { relationSchemaId, fieldPath };
}

function coerceToString(value: unknown): string {
  if (value === null || value === undefined) return '';

  const resolvedFromTranslations = resolveDisplayLabel(value, getDefaultLanguage(), getDefaultLanguage());
  if (resolvedFromTranslations) {
    return resolvedFromTranslations;
  }

  if (Array.isArray(value)) {
    if (value.length === 0) return '';
    return coerceToString(value[0]);
  }

  if (typeof value === 'object') {
    const obj = value as Record<string, unknown>;
    if (obj.id !== undefined && obj.id !== null) return String(obj.id);
    if (obj.value !== undefined && obj.value !== null) return String(obj.value);
  }

  return String(value);
}

/**
 * Walk fieldPath on related entity items (array or single object).
 */
export function extractFormRelationValue(relatedItems: unknown, fieldPath: string): string {
  let current: unknown = relatedItems;

  if (Array.isArray(current) && current.length > 0 && !fieldPath.startsWith('[')) {
    current = current[0];
  }

  const parts = fieldPath.split('.').filter(Boolean);

  if (parts.length === 0) {
    return coerceToString(current);
  }

  for (const part of parts) {
    if (current === null || current === undefined) {
      return '';
    }

    if (isPrototypePollutionKey(part)) {
      return '';
    }

    const arrayMatch = part.match(/^\[(\d+)\]$/);
    if (arrayMatch) {
      const index = parseInt(arrayMatch[1], 10);
      if (Array.isArray(current) && index >= 0 && index < current.length) {
        current = current[index];
      } else {
        return '';
      }
    } else {
      if (Array.isArray(current)) {
        current = current[0];
        if (current === null || current === undefined) {
          return '';
        }
      }

      if (typeof current !== 'object') {
        return '';
      }

      current = safeGetProperty(current as Record<string, unknown>, part);
      if (current === undefined) {
        return '';
      }
    }
  }

  return coerceToString(current);
}

function buildRelationCacheKey(formSchemaId: string, formDataId: string, relationSchemaId: string): string {
  return `${formSchemaId}:${formDataId}:${relationSchemaId}`;
}

/**
 * Fetch related entities for the current form record and relation schema id.
 */
export async function fetchRelatedEntities(params: {
  formSchemaId: string;
  formDataId: string;
  relationSchemaId: string;
}): Promise<any[]> {
  const { formSchemaId, formDataId, relationSchemaId } = params;
  if (!formSchemaId || !formDataId || !relationSchemaId) {
    return [];
  }

  const cacheKey = buildRelationCacheKey(formSchemaId, formDataId, relationSchemaId);
  const cached = relationFetchCache.get(cacheKey);
  if (cached) {
    return cached;
  }

  const fetchPromise = (async () => {
    const url = `/api/all-relations/${encodeURIComponent(formSchemaId)}/${encodeURIComponent(formDataId)}/${encodeURIComponent(relationSchemaId)}?direction=both`;
    const response = await getApiRequest()<{ data?: Array<{ schema?: string; data?: unknown[] }> }>(url);

    if (!response.success || !Array.isArray(response.data)) {
      return [];
    }

    const group = response.data.find((entry) => entry?.schema === relationSchemaId);
    if (!group || !Array.isArray(group.data)) {
      return [];
    }

    return group.data;
  })();

  relationFetchCache.set(cacheKey, fetchPromise);

  try {
    return await fetchPromise;
  } catch {
    relationFetchCache.delete(cacheKey);
    return [];
  }
}

/**
 * Resolve a single {{formRelation.*}} placeholder path to a string value.
 */
export async function resolveFormRelationPlaceholder(
  path: string,
  context: FormRelationContext,
): Promise<string> {
  const parsed = parseFormRelationPath(path);
  if (!parsed) return '';

  const formSchemaId = context.formSchema?.id ? String(context.formSchema.id) : '';
  const formDataId = context.formData?.id ? String(context.formData.id) : '';
  if (!formSchemaId || !formDataId) {
    return '';
  }

  const relatedItems = await fetchRelatedEntities({
    formSchemaId,
    formDataId,
    relationSchemaId: parsed.relationSchemaId,
  });

  if (!relatedItems.length) {
    return '';
  }

  return extractFormRelationValue(relatedItems, parsed.fieldPath);
}

export type DynamicContextData = {
  formSchema?: any;
  formData?: any;
  userData?: any;
  referenceData?: any;
  pageData?: any;
  appContext?: import('@/gradian-ui/shared/utils/app-context.util').AppContextData;
};

/**
 * Replace sync placeholders first, then resolve {{formRelation.*}} via all-relations API.
 *
 * @example
 * replaceDynamicContextAsync(
 *   '/api/all-relations/services/{{formRelation.services.id}}/service-scopes',
 *   { formSchema, formData }
 * )
 */
export async function replaceDynamicContextAsync(
  template: string,
  data?: DynamicContextData,
): Promise<string> {
  if (!template || typeof template !== 'string') {
    return template || '';
  }

  const preservedPlaceholders: string[] = [];
  const protectedTemplate = template.replace(FORM_RELATION_PATTERN, (match) => {
    const index = preservedPlaceholders.length;
    preservedPlaceholders.push(match);
    return `__FORM_RELATION_${index}__`;
  });

  let syncResolved = replaceDynamicContext(protectedTemplate, data);

  preservedPlaceholders.forEach((placeholder, index) => {
    syncResolved = syncResolved.replace(`__FORM_RELATION_${index}__`, placeholder);
  });

  if (!hasFormRelationContext(syncResolved)) {
    return syncResolved;
  }

  const matches = [...syncResolved.matchAll(FORM_RELATION_PATTERN)];
  if (matches.length === 0) {
    return syncResolved;
  }

  const uniquePaths = [...new Set(matches.map((m) => m[1].trim()))];
  const resolvedByPath = new Map<string, string>();

  await Promise.all(
    uniquePaths.map(async (path) => {
      const value = await resolveFormRelationPlaceholder(path, {
        formSchema: data?.formSchema,
        formData: data?.formData,
      });
      resolvedByPath.set(path, value);
    }),
  );

  return syncResolved.replace(FORM_RELATION_PATTERN, (_match, path: string) => {
    return resolvedByPath.get(path.trim()) ?? '';
  });
}
