/**
 * Gradian API key utilities — generation, validation, display masking, and preview field naming.
 */

export const GRADIAN_API_KEY_PREFIX = 'sk-gr-';

/** Bytes of entropy for the secret segment (256 bits). */
export const API_KEY_SECRET_BYTE_LENGTH = 32;

export const API_KEY_PREVIEW_SUFFIX = 'Preview';

export function getApiKeyPreviewFieldName(fieldName: string): string {
  return `${fieldName}${API_KEY_PREVIEW_SUFFIX}`;
}

export function isGradianApiKey(value: string): boolean {
  return typeof value === 'string' && value.startsWith(GRADIAN_API_KEY_PREFIX);
}

function toBase64UrlFromStandardBase64(base64: string): string {
  return base64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function bytesToBase64Url(bytes: Uint8Array): string {
  // Prefer btoa — Next.js polyfills Buffer in the browser without `base64url` support.
  if (typeof btoa !== 'undefined') {
    let binary = '';
    for (let i = 0; i < bytes.length; i += 1) {
      binary += String.fromCharCode(bytes[i]);
    }
    return toBase64UrlFromStandardBase64(btoa(binary));
  }
  if (typeof Buffer !== 'undefined') {
    return toBase64UrlFromStandardBase64(Buffer.from(bytes).toString('base64'));
  }
  throw new Error('Secure encoding is not available');
}

function getRandomBytes(length: number): Uint8Array {
  const bytes = new Uint8Array(length);
  const cryptoRef = globalThis.crypto;
  if (cryptoRef?.getRandomValues) {
    cryptoRef.getRandomValues(bytes);
    return bytes;
  }
  throw new Error('Secure random generation is not available');
}

/**
 * Generate a new Gradian API key: `sk-gr-` + URL-safe base64 secret (256-bit entropy).
 */
export function generateGradianApiKey(): string {
  const secret = bytesToBase64Url(getRandomBytes(API_KEY_SECRET_BYTE_LENGTH));
  return `${GRADIAN_API_KEY_PREFIX}${secret}`;
}

/**
 * Mask an API key for safe display (prefix + bullets + suffix).
 */
export function truncateApiKeyForDisplay(
  apiKey: string,
  options?: { visiblePrefix?: number; visibleSuffix?: number }
): string {
  const visiblePrefix = options?.visiblePrefix ?? GRADIAN_API_KEY_PREFIX.length;
  const visibleSuffix = options?.visibleSuffix ?? 4;

  if (!apiKey || typeof apiKey !== 'string') {
    return '••••••••';
  }

  const trimmed = apiKey.trim();
  if (trimmed.length <= visiblePrefix + visibleSuffix) {
    return '••••••••';
  }

  const prefix = trimmed.slice(0, visiblePrefix);
  const suffix = trimmed.slice(-visibleSuffix);
  const maskedLength = Math.min(Math.max(trimmed.length - visiblePrefix - visibleSuffix, 8), 16);
  return `${prefix}${'•'.repeat(maskedLength)}${suffix}`;
}

/**
 * Masked API key string for list/detail display.
 * Prefers `apiKeyPreview` from GET responses; falls back to masking plaintext or indicating a stored key.
 */
export function resolveApiKeyDisplayValue(
  fieldName: string,
  record?: Record<string, unknown> | null,
  rawApiKey?: unknown,
): string | null {
  const preview = record?.[getApiKeyPreviewFieldName(fieldName)];
  if (typeof preview === 'string' && preview.trim() !== '') {
    return preview.trim();
  }

  const apiKey = rawApiKey ?? record?.[fieldName];
  if (typeof apiKey !== 'string' || apiKey.trim() === '') {
    return null;
  }

  const trimmed = apiKey.trim();
  if (trimmed.startsWith('{') && trimmed.includes('ciphertext')) {
    return `${GRADIAN_API_KEY_PREFIX}${'•'.repeat(16)}`;
  }

  return truncateApiKeyForDisplay(trimmed);
}

/** True when required validation is satisfied (persisted preview, encrypted blob, or new plaintext key). */
export function isApiKeyRequiredSatisfied(
  fieldName: string,
  apiKeyValue: unknown,
  formValues?: Record<string, unknown> | null
): boolean {
  const preview = formValues?.[getApiKeyPreviewFieldName(fieldName)];
  return hasPersistedApiKeyValue(apiKeyValue, preview);
}

/** True when a persisted key exists (preview from GET or non-empty plaintext / encrypted blob). */
export function hasPersistedApiKeyValue(
  apiKey: unknown,
  apiKeyPreview: unknown
): boolean {
  if (typeof apiKeyPreview === 'string' && apiKeyPreview.trim() !== '') {
    return true;
  }
  if (typeof apiKey !== 'string' || apiKey.trim() === '') {
    return false;
  }
  // Encrypted ciphertext JSON — key exists server-side
  if (apiKey.trim().startsWith('{') && apiKey.includes('ciphertext')) {
    return true;
  }
  return isGradianApiKey(apiKey);
}

/** Remove read-only preview fields before persistence. */
export function stripApiKeyPreviewFields<T extends Record<string, unknown>>(data: T): T {
  if (!data || typeof data !== 'object') {
    return data;
  }
  const out = { ...data } as T & Record<string, unknown>;
  for (const key of Object.keys(out)) {
    if (key.endsWith(API_KEY_PREVIEW_SUFFIX)) {
      delete out[key];
    }
  }
  return out as T;
}
