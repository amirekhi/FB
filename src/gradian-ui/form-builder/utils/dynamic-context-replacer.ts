import { addDays, addHours, addMinutes, addMonths, addSeconds, addYears } from 'date-fns';
import { useDynamicFormContextStore, getFormDataLiveRef } from '@/stores/dynamic-form-context.store';
import { safeGetProperty, isPrototypePollutionKey } from '@/gradian-ui/shared/utils/security-utils';
import { resolveDisplayLabel, getDefaultLanguage } from '@/gradian-ui/shared/utils/translation-utils';
import { useLanguageStore } from '@/stores/language.store';
import { getAppContext, type AppContextData } from '@/gradian-ui/shared/utils/app-context.util';

/**
 * Resolve `now` / `now+1H` / `now-2D` expressions to an ISO datetime string.
 *
 * Units (case-sensitive except hour/day/year aliases):
 * - H / h — hours
 * - m — minutes
 * - s — seconds
 * - M — months
 * - D / d — days
 * - Y / y — years
 *
 * @example resolveNowExpression('now')
 * @example resolveNowExpression('now+1H')
 * @example resolveNowExpression('now-7D')
 */
export function resolveNowExpression(
  expression: string,
  now: Date = new Date(),
): string | null {
  const trimmed = expression.trim();
  const match = /^now(?:([+-]\d+)([HhmsMDYyDd]))?$/.exec(trimmed);
  if (!match) return null;

  const offsetRaw = match[1];
  const unit = match[2];
  let date = new Date(now.getTime());

  if (offsetRaw && unit) {
    const amount = Number.parseInt(offsetRaw, 10);
    if (!Number.isFinite(amount)) return null;
    switch (unit) {
      case 'H':
      case 'h':
        date = addHours(date, amount);
        break;
      case 'm':
        date = addMinutes(date, amount);
        break;
      case 's':
        date = addSeconds(date, amount);
        break;
      case 'M':
        date = addMonths(date, amount);
        break;
      case 'D':
      case 'd':
        date = addDays(date, amount);
        break;
      case 'Y':
      case 'y':
        date = addYears(date, amount);
        break;
      default:
        return null;
    }
  }

  return date.toISOString();
}

/** True when a string looks like a dynamic default template (`{{...}}`). */
export function isDynamicDefaultTemplate(value: unknown): boolean {
  return typeof value === 'string' && value.includes('{{') && value.includes('}}');
}

export type DynamicContextKey =
  | 'formSchema'
  | 'parentFormSchema'
  | 'formData'
  | 'userData'
  | 'referenceData'
  | 'pageData'
  | 'appContext'
  | 'threshold'
  | 'nodeData'
  | 'relationTypeId'
  | 'otherSchema'
  | 'fieldId'
  | 'field'
  | 'kvData'
  | 'kvSection'
  | 'specification'
  | 'parameter';

export interface DynamicContextData {
  formSchema?: any;
  parentFormSchema?: any;
  formData?: any;
  userData?: any;
  referenceData?: any;
  pageData?: any;
  /**
   * Current field value context for more-info URLs (`{{field.value}}`).
   * Only present when callers pass it (e.g. resolveFieldMoreInfoUrl).
   */
  field?: { value?: string };
  /** App-level context: tenant, company, user (from global stores). */
  appContext?: AppContextData;
  /** Per-threshold caption placeholders: {{threshold.from}}, {{threshold.to}} */
  threshold?: Record<string, unknown>;
  /** Graph navigation: active node entity context (schemaId, id, title, payload fields). */
  nodeData?: Record<string, unknown>;
  /** Graph navigation: selected relation type id for expand URL templates. */
  relationTypeId?: string;
  /** Graph navigation: target schema id for expand URL templates. */
  otherSchema?: string;
  /** Graph navigation: picker field id for HAS_FIELD_VALUE expand URL templates. */
  fieldId?: string;
  /** Parametric matrix readings keyed by parameterCode. */
  kvData?: Record<string, unknown>;
  /** Cross-section KV readings keyed by section code then parameterCode. */
  kvSection?: Record<string, Record<string, unknown>>;
  /** Active specification limits (lsl, usl, target). */
  specification?: Record<string, unknown>;
  /** Production parameter catalog metadata for active row. */
  parameter?: Record<string, unknown>;
}

const FORM_STORE_CONTEXT_KEYS = [
  'formSchema',
  'parentFormSchema',
  'formData',
  'userData',
  'referenceData',
] as const;

type FormStoreContextKey = (typeof FORM_STORE_CONTEXT_KEYS)[number];

const STORE_CONTEXT_KEYS: DynamicContextKey[] = [
  ...FORM_STORE_CONTEXT_KEYS,
  'pageData',
  'appContext',
];

/**
 * Get page data (URL, query parameters, etc.) from browser
 * Only works in browser environment
 */
function getPageData(): {
  host?: string;
  hostname?: string;
  origin?: string;
  pathname?: string;
  query?: Record<string, string>;
} {
  if (typeof window === 'undefined') {
    return {};
  }

  try {
    const url = new URL(window.location.href);
    const query: Record<string, string> = {};
    
    // Extract all query parameters
    url.searchParams.forEach((value, key) => {
      query[key] = value;
    });

    return {
      host: url.host,
      hostname: url.hostname,
      origin: url.origin,
      pathname: url.pathname,
      query,
    };
  } catch (error) {
    console.warn('Failed to get page data:', error);
    return {};
  }
}

/**
 * Extract a value from the dynamic form context using dot-notation path
 * Supports array access like [0] in the path
 * Returns the raw value (not URI-encoded)
 * 
 * @param contextKey - The context key: 'formSchema', 'formData', 'userData', 'referenceData', 'pageData', or 'appContext'
 * @param path - Dot-notation path with optional array access, e.g., 'statusGroup.[0].id', 'query.inquiry_id'
 * @param data - Optional data object to use instead of context store
 * @returns The extracted value as a string, or empty string if not found
 * 
 * @example
 * extractValueFromContext('formSchema', 'statusGroup.[0].id')
 * extractValueFromContext('formData', 'status.id')
 * extractValueFromContext('userData', 'email')
 * extractValueFromContext('pageData', 'query.inquiry_id')
 * extractValueFromContext('pageData', 'host')
 * extractValueFromContext('appContext', 'tenantId')
 * extractValueFromContext('appContext', 'selectedCompanyId')
 * extractValueFromContext('appContext', 'username')
 */
export function extractValueFromContext(
  contextKey: DynamicContextKey,
  path: string,
  data?: DynamicContextData
): string {
  // Special handling for pageData / appContext - resolve from runtime if not provided
  let source: any;
  if (contextKey === 'pageData') {
    source = data?.pageData ?? getPageData();
  } else if (contextKey === 'appContext') {
    source = data?.appContext ?? getAppContext();
  } else if (contextKey === 'threshold') {
    source = data?.threshold;
  } else if (contextKey === 'nodeData') {
    source = data?.nodeData;
  } else if (contextKey === 'relationTypeId') {
    return data?.relationTypeId != null ? String(data.relationTypeId) : '';
  } else if (contextKey === 'otherSchema') {
    return data?.otherSchema != null ? String(data.otherSchema) : '';
  } else if (contextKey === 'fieldId') {
    return data?.fieldId != null ? String(data.fieldId) : '';
  } else if ((FORM_STORE_CONTEXT_KEYS as readonly DynamicContextKey[]).includes(contextKey)) {
    const storeKey = contextKey as FormStoreContextKey;
    source = data?.[contextKey] ?? useDynamicFormContextStore.getState()[storeKey];
  } else {
    source = data?.[contextKey];
  }
  
  if (!source) {
    return '';
  }
  
  // Parse the path, handling array access like [0]
  const parts = path.split('.').filter(Boolean);
  let current: any = source;
  
  for (const part of parts) {
    if (current === null || current === undefined) {
      return '';
    }
    
    // SECURITY: Prevent prototype pollution using security utility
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
      // Picker/select fields are often stored as an array even when single-select.
      // Allow {{formData.somePicker.id}} to resolve to the first selected item's id.
      if (Array.isArray(current)) {
        current = current[0];
        if (current === null || current === undefined) {
          return '';
        }
      }

      // SECURITY: Use safe property access from security utility
      current = safeGetProperty(current, part);
      if (current === undefined) {
        return '';
      }
    }
  }
  
  // Convert to string (not URI-encoded)
  // Resolve translation arrays/label objects first (e.g. referenceData.firstName when it's [{en:"John"}, {fa:"جان"}])
  if (current !== null && current !== undefined) {
    const lang = useLanguageStore.getState?.()?.language ?? getDefaultLanguage();
    const defaultLang = getDefaultLanguage();
    const resolvedFromTranslations = resolveDisplayLabel(current, lang, defaultLang);
    if (resolvedFromTranslations) {
      return resolvedFromTranslations;
    }

    // Handle arrays (e.g. picker/select values with id/value)
    if (Array.isArray(current)) {
      if (current.length > 0) {
        const first = current[0];
        if (typeof first === 'object' && first !== null) {
          if ('id' in first && first.id !== undefined && first.id !== null) {
            return String(first.id);
          }
          if ('value' in first && first.value !== undefined && first.value !== null) {
            return String(first.value);
          }
        } else if (first !== undefined && first !== null) {
          return String(first);
        }
      }
      return '';
    }

    // If it's an object, try to extract 'id' or 'value' property (picker/select pattern)
    if (typeof current === 'object') {
      if ('id' in current && current.id !== undefined && current.id !== null) {
        return String(current.id);
      }
      if ('value' in current && current.value !== undefined && current.value !== null) {
        return String(current.value);
      }
    }

    return String(current);
  }
  return '';
}

/**
 * Replace dynamic context variables in a string
 * Supports variables in the format: {{contextKey.path}}
 * 
 * @param template - String template with variables like {{formData.id}} or {{formSchema.name}}
 * @param data - Optional data object to use instead of context store (for testing or custom data)
 * @returns String with all variables replaced
 * 
 * @example
 * replaceDynamicContext('/api/data/vendors?id={{formData.id}}')
 * replaceDynamicContext('/api/data/{{formSchema.id}}/{{formData.id}}')
 * replaceDynamicContext('User: {{userData.email}}')
 * replaceDynamicContext('/api/data/inquiries?id={{pageData.query.inquiry_id}}')
 * replaceDynamicContext('Host: {{pageData.host}}')
 * replaceDynamicContext('/api/data/items?companyId={{appContext.selectedCompanyId}}')
 * replaceDynamicContext('Tenant: {{appContext.tenantId}}, User: {{appContext.username}}')
 * replaceDynamicContext('{{now}}')
 * replaceDynamicContext('{{now+1H}}')
 * replaceDynamicContext('{{appContext.currentUser}}')
 *
 * For async relation placeholders use {@link replaceDynamicContextAsync}:
 * replaceDynamicContextAsync('/api/all-relations/services/{{formRelation.services.id}}/service-scopes')
 */
export function replaceDynamicContext(
  template: string,
  data?: DynamicContextData,
  options?: { now?: Date },
): string {
  if (!template || typeof template !== 'string') {
    return template || '';
  }

  // Get context from store or use provided data
  // For pageData, always get fresh from browser unless explicitly provided
  const context = data || {
    formSchema: useDynamicFormContextStore.getState().formSchema,
    formData: useDynamicFormContextStore.getState().formData ?? getFormDataLiveRef(),
    userData: useDynamicFormContextStore.getState().userData,
    referenceData: useDynamicFormContextStore.getState().referenceData,
    // pageData is always fetched fresh from browser, so don't store it
  };

  const now = options?.now ?? new Date();

  // Resolve {{now}} / {{now+1H}} / {{now-2D}} before context-key matching
  // (context regex would otherwise treat "now" as an invalid key).
  const withNow = template.replace(
    /\{\{(now(?:[+-]\d+[HhmsMDYyDd])?)\}\}/g,
    (_match, expression: string) => resolveNowExpression(expression, now) ?? '',
  );

  const GRAPH_NAV_SCALAR_KEYS = new Set(['relationTypeId', 'otherSchema', 'fieldId']);

  // Match {{contextKey.path}} and scalar {{relationTypeId}} / {{otherSchema}}
  const variablePattern = /\{\{(\w+)(?:\.([^}]+))?\}\}/g;

  return withNow.replace(variablePattern, (match, contextKey, path) => {
    const key = contextKey as DynamicContextKey;
    const isStoreKey = STORE_CONTEXT_KEYS.includes(key as (typeof STORE_CONTEXT_KEYS)[number]);
    const isGraphNavScalar = GRAPH_NAV_SCALAR_KEYS.has(contextKey);
    const isNodeData = contextKey === 'nodeData';
    const isThreshold = contextKey === 'threshold';
    const isFieldContext = contextKey === 'field';

    if (!isStoreKey && !isThreshold && !isNodeData && !isGraphNavScalar && !isFieldContext) {
      console.warn(`Invalid context key in template: ${contextKey}`);
      return '';
    }

    if (isThreshold && !data?.threshold) {
      return '';
    }

    if (isFieldContext && !data?.field) {
      return '';
    }

    if (isGraphNavScalar || (isNodeData && !path)) {
      const value = extractValueFromContext(key, path?.trim() ?? '', data || context);
      return value;
    }

    const value = extractValueFromContext(key, path.trim(), data || context);
    return value;
  });
}

/**
 * Replace dynamic context variables in an object recursively
 * Useful for replacing variables in nested objects like preloadRoutes
 * 
 * @param obj - Object to process (can be nested)
 * @param data - Optional data object to use instead of context store
 * @returns New object with all string values processed
 * 
 * @example
 * replaceDynamicContextInObject({
 *   route: '/api/data/vendors?id={{formData.id}}',
 *   queryParameters: {
 *     schema: 'vendors',
 *     id: '{{formData.id}}'
 *   }
 * })
 */
export function replaceDynamicContextInObject<T>(
  obj: T,
  data?: DynamicContextData
): T {
  if (obj === null || obj === undefined) {
    return obj;
  }

  // Handle strings
  if (typeof obj === 'string') {
    return replaceDynamicContext(obj, data) as T;
  }

  // Handle arrays
  if (Array.isArray(obj)) {
    return obj.map(item => replaceDynamicContextInObject(item, data)) as T;
  }

  // Handle objects
  if (typeof obj === 'object') {
    const result: any = {};
    for (const [key, value] of Object.entries(obj)) {
      result[key] = replaceDynamicContextInObject(value, data);
    }
    return result as T;
  }

  // Return primitive values as-is
  return obj;
}

