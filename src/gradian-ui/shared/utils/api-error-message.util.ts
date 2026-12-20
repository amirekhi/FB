import { TRANSLATION_KEYS } from '@/gradian-ui/shared/translations';
import { getDefaultLanguage, getT } from '@/gradian-ui/shared/utils/translation-utils';

/** Exact English / key bodies that map to translation keys. */
const KNOWN_API_ERROR_KEYS: Record<string, string> = {
  ERROR_LOOKUP_FETCH_FAILED: TRANSLATION_KEYS.ERROR_LOOKUP_FETCH_FAILED,
  'Lookup fetch failed.': TRANSLATION_KEYS.ERROR_LOOKUP_FETCH_FAILED,
  'Lookup fetch failed': TRANSLATION_KEYS.ERROR_LOOKUP_FETCH_FAILED,
  ERROR_UNAUTHORIZED: TRANSLATION_KEYS.ERROR_UNAUTHORIZED,
  Unauthorized: TRANSLATION_KEYS.ERROR_UNAUTHORIZED,
  ACCESS_DENIED_DRAFT_SCHEMA: TRANSLATION_KEYS.ACCESS_DENIED_DRAFT_SCHEMA,
  'This schema is not published for this tenant.': TRANSLATION_KEYS.ACCESS_DENIED_DRAFT_SCHEMA,
  'This schema is not published for this tenant': TRANSLATION_KEYS.ACCESS_DENIED_DRAFT_SCHEMA,
  ACCESS_DENIED_DRAFT_SCHEMA_REASON: TRANSLATION_KEYS.ACCESS_DENIED_DRAFT_SCHEMA_REASON,
  'This schema is not published for this tenant and is only available to System Administrators.':
    TRANSLATION_KEYS.ACCESS_DENIED_DRAFT_SCHEMA_REASON,
  'This schema is not published for this tenant and is only available to System Administrators':
    TRANSLATION_KEYS.ACCESS_DENIED_DRAFT_SCHEMA_REASON,
  ACCESS_DENIED_SCHEMA_ROLE_VIEW: TRANSLATION_KEYS.ACCESS_DENIED_SCHEMA_ROLE_VIEW,
  'Your role does not have access to this schema.': TRANSLATION_KEYS.ACCESS_DENIED_SCHEMA_ROLE_VIEW,
  'You do not have access to this schema.': TRANSLATION_KEYS.ACCESS_DENIED_SCHEMA_ROLE_VIEW,
  ACCESS_DENIED_SCHEMA_ROLE_CREATE_UPDATE: TRANSLATION_KEYS.ACCESS_DENIED_SCHEMA_ROLE_CREATE_UPDATE,
  'You do not have permission to modify records for this schema.':
    TRANSLATION_KEYS.ACCESS_DENIED_SCHEMA_ROLE_CREATE_UPDATE,
  'You do not have permission to modify this schema definition.':
    TRANSLATION_KEYS.ACCESS_DENIED_SCHEMA_ROLE_CREATE_UPDATE,
  ACCESS_DENIED_SCHEMA_ROLE_DELETE: TRANSLATION_KEYS.ACCESS_DENIED_SCHEMA_ROLE_DELETE,
  'You do not have permission to delete records for this schema.':
    TRANSLATION_KEYS.ACCESS_DENIED_SCHEMA_ROLE_DELETE,
};

/** Genora ForbiddenException: Schema "01ABC…" is not published for this tenant */
const GENORA_DRAFT_SCHEMA_PATTERN =
  /^Schema\s+".+"\s+is not published for this tenant\.?$/i;

/** Genora ForbiddenException: Role mappings do not allow view|create-update|delete on schema "…" */
const GENORA_ROLE_MAPPINGS_PATTERN =
  /^Role mappings do not allow (view|create-update|delete) on schema ".+"$/i;

function schemaRoleMappingsKeyForMode(mode: string): string {
  if (mode === 'view') return TRANSLATION_KEYS.ACCESS_DENIED_SCHEMA_ROLE_VIEW;
  if (mode === 'delete') return TRANSLATION_KEYS.ACCESS_DENIED_SCHEMA_ROLE_DELETE;
  return TRANSLATION_KEYS.ACCESS_DENIED_SCHEMA_ROLE_CREATE_UPDATE;
}

/**
 * Translate known API / access-denied English bodies (and translation keys) for UI alerts.
 * Unknown freeform text is returned unchanged (or via getT when the string is itself a key).
 */
export function translateKnownApiErrorMessage(
  message: string,
  language?: string,
  defaultLang?: string,
): string {
  const trimmed = message.trim();
  if (!trimmed) return message;

  const lang = language ?? getDefaultLanguage();
  const def = defaultLang ?? getDefaultLanguage();

  const mappedKey = KNOWN_API_ERROR_KEYS[trimmed];
  if (mappedKey) return getT(mappedKey, lang, def);

  if (GENORA_DRAFT_SCHEMA_PATTERN.test(trimmed)) {
    return getT(TRANSLATION_KEYS.ACCESS_DENIED_DRAFT_SCHEMA, lang, def);
  }

  const roleMatch = GENORA_ROLE_MAPPINGS_PATTERN.exec(trimmed);
  if (roleMatch?.[1]) {
    return getT(schemaRoleMappingsKeyForMode(roleMatch[1]), lang, def);
  }

  return getT(trimmed, lang, def);
}

export function looksLikeHtmlResponse(text: string, contentType?: string | null): boolean {
  if (contentType?.includes('text/html')) {
    return true;
  }

  const trimmed = text.trim().toLowerCase();
  return trimmed.startsWith('<!doctype') || trimmed.startsWith('<html') || trimmed.includes('<html');
}

export function defaultHttpErrorMessage(status: number): string {
  switch (status) {
    case 400:
      return 'The request was invalid. Please check your input and try again.';
    case 401:
      return 'Authentication required. Please sign in and try again.';
    case 403:
      return 'You do not have permission to perform this action.';
    case 404:
      return 'The requested record was not found. It may have been deleted or you may not have access.';
    case 409:
      return 'This record conflicts with existing data. Please refresh and try again.';
    case 422:
      return 'Validation failed. Please check the form and try again.';
    case 429:
      return 'Too many requests. Please wait a moment and try again.';
    case 502:
    case 503:
    case 504:
      return 'The server is temporarily unavailable. Please try again later.';
    default:
      if (status >= 500) {
        return 'A server error occurred. Please try again later.';
      }
      return `Request failed (HTTP ${status}). Please try again.`;
  }
}

function substituteRateLimitParams(
  template: string,
  retryAfterSeconds: number | undefined,
): string {
  const retry = String(retryAfterSeconds ?? 60);
  return template.replace(/\{\{retryAfterSeconds\}\}/g, retry);
}

/**
 * Nginx / gateway infra failures often surface as:
 * - HTML `50x.html` bodies (or redirects to `/50x.html`)
 * - Octa `Unknown service: 50x.html` when a 502 redirect is followed onto the gateway root
 */
export function isGatewayInfrastructureErrorMessage(text: string): boolean {
  const lower = text.trim().toLowerCase();
  if (!lower) return false;
  return (
    lower.includes('50x.html') ||
    lower.includes('50x.htm') ||
    /^unknown service\b/.test(lower) ||
    lower.includes('unknown service:')
  );
}

/**
 * Whether a failed HTTP response should show the generic "Connection is out" toast.
 *
 * Integration/BFF often map application failures (e.g. MSSQL type conversion in a
 * lookup SP) to HTTP 502. Those must not be treated as connectivity outages when
 * the body carries a specific upstream message.
 */
export function isConnectivityOutageForToast(
  statusCode: number | undefined,
  errorMessage?: string | null,
  contentType?: string | null,
): boolean {
  if (statusCode !== 502 && statusCode !== 503 && statusCode !== 504) {
    return false;
  }

  const trimmed = typeof errorMessage === 'string' ? errorMessage.trim() : '';
  if (!trimmed) {
    return true;
  }

  if (looksLikeHtmlResponse(trimmed, contentType)) {
    return true;
  }

  if (isGatewayInfrastructureErrorMessage(trimmed)) {
    return true;
  }

  // Generic 50x placeholder from defaultHttpErrorMessage → still a connectivity toast.
  if (trimmed === defaultHttpErrorMessage(statusCode)) {
    return true;
  }

  // Specific upstream / application text (SP failure, validation, etc.).
  return false;
}

export function normalizeApiErrorMessage(
  raw: unknown,
  status: number,
  contentType?: string | null,
): string {
  if (raw === null || raw === undefined) {
    return defaultHttpErrorMessage(status);
  }

  if (typeof raw !== 'string') {
    return defaultHttpErrorMessage(status);
  }

  const trimmed = raw.trim();
  if (!trimmed) {
    return defaultHttpErrorMessage(status);
  }

  if (looksLikeHtmlResponse(trimmed, contentType)) {
    return defaultHttpErrorMessage(status);
  }

  if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
    try {
      const parsed = JSON.parse(trimmed) as { error?: unknown; message?: unknown };
      const nested = parsed.error ?? parsed.message;
      if (typeof nested === 'string' && nested.trim()) {
        return normalizeApiErrorMessage(nested, status, contentType);
      }
    } catch {
      // Not JSON — fall through to length check.
    }
  }

  if (isGatewayInfrastructureErrorMessage(trimmed)) {
    // Treat as temporary upstream outage even if the gateway answered 404.
    return defaultHttpErrorMessage(status >= 500 ? status : 502);
  }

  if (trimmed.length > 500) {
    return defaultHttpErrorMessage(status);
  }

  return trimmed;
}

const GENERIC_HTTP_ERROR_LABELS = new Set([
  'conflict',
  'bad request',
  'unauthorized',
  'forbidden',
  'not found',
  'internal server error',
  'error',
]);

export const FIELD_UNIQUENESS_VIOLATION_CODE = 'FIELD_UNIQUENESS_VIOLATION';

export function isFieldUniquenessViolationPayload(
  parsed: { code?: unknown; conflictType?: unknown } | null | undefined,
): boolean {
  if (!parsed) return false;
  return (
    parsed.code === FIELD_UNIQUENESS_VIOLATION_CODE ||
    parsed.conflictType === 'field_uniqueness'
  );
}

/**
 * Prefer actionable server text (hint / message) over generic labels like "Conflict".
 * Field uniqueness 409 bodies use `error: "Conflict"` plus `hint` and `message`.
 */
export function resolveApiErrorFromPayload(
  parsed:
    | {
        error?: unknown;
        message?: unknown;
        hint?: unknown;
        code?: unknown;
        messageKey?: unknown;
        retryAfterSeconds?: unknown;
        conflictType?: unknown;
      }
    | null
    | undefined,
  status: number,
  contentType?: string | null,
): string {
  if (status === 429 && parsed?.code === 'RATE_LIMIT_EXCEEDED') {
    if (typeof parsed?.message === 'string' && parsed.message.trim()) {
      return parsed.message.trim();
    }
    if (typeof parsed?.messageKey === 'string' && parsed.messageKey.trim()) {
      const retryAfter =
        typeof parsed.retryAfterSeconds === 'number' && Number.isFinite(parsed.retryAfterSeconds)
          ? parsed.retryAfterSeconds
          : undefined;
      return substituteRateLimitParams(getT(parsed.messageKey.trim()), retryAfter);
    }
  }

  // Prefer stable messageKey (e.g. Genora ACCESS_DENIED_DRAFT_SCHEMA) over English bodies.
  if (typeof parsed?.messageKey === 'string' && parsed.messageKey.trim()) {
    const keyed = translateKnownApiErrorMessage(parsed.messageKey.trim());
    if (keyed && keyed !== parsed.messageKey.trim()) {
      return keyed;
    }
  }

  if (isFieldUniquenessViolationPayload(parsed)) {
    for (const candidate of [parsed?.hint, parsed?.message, parsed?.error]) {
      if (typeof candidate === 'string' && candidate.trim()) {
        return normalizeApiErrorMessage(candidate, status, contentType);
      }
    }
  }

  const errorText =
    typeof parsed?.error === 'string' ? parsed.error.trim() : '';
  const messageText =
    typeof parsed?.message === 'string' ? parsed.message.trim() : '';
  const hintText = typeof parsed?.hint === 'string' ? parsed.hint.trim() : '';

  if (errorText && !GENERIC_HTTP_ERROR_LABELS.has(errorText.toLowerCase())) {
    return normalizeApiErrorMessage(errorText, status, contentType);
  }

  for (const candidate of [hintText, messageText, errorText]) {
    if (candidate) {
      return normalizeApiErrorMessage(candidate, status, contentType);
    }
  }

  return defaultHttpErrorMessage(status);
}
