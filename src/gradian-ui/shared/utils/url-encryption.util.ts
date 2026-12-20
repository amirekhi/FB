/**
 * URL Encryption Utilities
 * Edge-compatible encryption for URL parameters
 * Uses base64url encoding with timestamp and validation
 */

import { loggingCustom } from './logging-custom';
import { LogType } from '../configs/log-config';
import { isSafeRelativeAppPath } from './app-url-security.util';

/** Return URLs older than this are rejected (prevents stale bookmarks). */
const RETURN_URL_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

/**
 * Accept decoded query values that are already plain paths (e.g. older clients or
 * redirects that used encodeURIComponent(path) instead of encryptReturnUrl).
 * Rejects open redirects and absolute URLs.
 */
function tryPlainRelativePath(value: string): string | null {
  const trimmed = value.trim();
  if (!isSafeRelativeAppPath(trimmed)) {
    return null;
  }
  if (trimmed.length > 2048) {
    loggingCustom(LogType.CLIENT_LOG, 'warn', '[url-encryption] Plain return path rejected (too long)');
    return null;
  }
  return trimmed;
}

/** encryptReturnUrl output is base64url without slashes; real paths contain `/`. */
function looksLikeBase64UrlPayload(value: string): boolean {
  return /^[A-Za-z0-9_-]+$/.test(value.trim());
}

/**
 * Encrypt/encode a return URL for use in query parameters
 * This is not true encryption but provides obfuscation and validation
 */
export function encryptReturnUrl(url: string): string {
  try {
    // Add timestamp for validation
    const payload = {
      url,
      timestamp: Date.now(),
    };

    // Encode to base64url (URL-safe base64)
    const json = JSON.stringify(payload);
    const base64 = btoa(json);
    // Convert to base64url (replace + with -, / with _, remove = padding)
    const base64url = base64
      .replace(/\+/g, '-')
      .replace(/\//g, '_')
      .replace(/=/g, '');

    return base64url;
  } catch (error) {
    loggingCustom(LogType.CLIENT_LOG, 'error', `[url-encryption] Failed to encrypt return URL: ${error instanceof Error ? error.message : String(error)}`);
    // Fallback to simple encoding
    return btoa(url).replace(/\+/g, '-').replace(/\//g, '_').replace(/=/g, '');
  }
}

/**
 * Decrypt/decode a return URL from query parameters
 * Validates the timestamp (expires after 1 hour)
 */
export function decryptReturnUrl(encrypted: string): string | null {
  if (!encrypted || typeof encrypted !== 'string' || encrypted.trim().length === 0) {
    loggingCustom(LogType.CLIENT_LOG, 'warn', '[url-encryption] Invalid encrypted URL: empty or not a string');
    return null;
  }

  if (!looksLikeBase64UrlPayload(encrypted)) {
    const plain = tryPlainRelativePath(encrypted);
    if (plain) {
      loggingCustom(LogType.CLIENT_LOG, 'log', '[url-encryption] Using plain relative returnUrl (not base64-wrapped)');
      return plain;
    }
  }

  try {
    // Convert base64url back to base64
    let base64 = encrypted.replace(/-/g, '+').replace(/_/g, '/');
    // Add padding if needed
    while (base64.length % 4) {
      base64 += '=';
    }

    // Decode from base64
    let json: string;
    try {
      json = atob(base64);
    } catch (base64Error) {
      loggingCustom(LogType.CLIENT_LOG, 'warn', `[url-encryption] Invalid base64 encoding: ${JSON.stringify({
        error: base64Error instanceof Error ? base64Error.message : String(base64Error),
        encryptedLength: encrypted.length,
        encryptedPreview: encrypted.substring(0, 50),
      })}`);
      return null;
    }

    // Validate that decoded string looks like JSON
    if (!json.trim().startsWith('{')) {
      loggingCustom(LogType.CLIENT_LOG, 'warn', `[url-encryption] Decoded string does not appear to be JSON: ${JSON.stringify({
        decodedPreview: json.substring(0, 50),
        decodedLength: json.length,
      })}`);
      // Try simple fallback decoding (might be old format)
      return trySimpleDecoding(encrypted);
    }

    let payload: { url?: string; timestamp?: number };
    try {
      payload = JSON.parse(json);
    } catch (jsonError) {
      loggingCustom(LogType.CLIENT_LOG, 'warn', `[url-encryption] Failed to parse JSON: ${JSON.stringify({
        error: jsonError instanceof Error ? jsonError.message : String(jsonError),
        jsonPreview: json.substring(0, 100),
      })}`);
      // Try simple fallback decoding (might be old format)
      return trySimpleDecoding(encrypted);
    }

    // Validate timestamp (longer window so login links in open tabs stay valid)
    if (payload.timestamp) {
      const age = Date.now() - payload.timestamp;
      if (age > RETURN_URL_MAX_AGE_MS) {
        loggingCustom(LogType.CLIENT_LOG, 'warn', `[url-encryption] Return URL expired: ${JSON.stringify({
          age: `${Math.round(age / 1000)}s`,
          maxAge: `${RETURN_URL_MAX_AGE_MS / 1000}s`,
        })}`);
        return null;
      }
    }

    // Validate URL format
    if (!payload.url || typeof payload.url !== 'string') {
      loggingCustom(LogType.CLIENT_LOG, 'warn', `[url-encryption] Invalid return URL format in payload: ${JSON.stringify({
        hasUrl: !!payload.url,
        urlType: typeof payload.url,
      })}`);
      return null;
    }

    // Security: Only allow relative URLs (prevent open redirect)
    if (!isSafeRelativeAppPath(payload.url)) {
      loggingCustom(LogType.CLIENT_LOG, 'warn', '[url-encryption] Unsafe return URL rejected');
      return null;
    }

    return payload.url;
  } catch (error) {
    loggingCustom(LogType.CLIENT_LOG, 'error', `[url-encryption] Unexpected error decrypting return URL: ${JSON.stringify({
      error: error instanceof Error ? error.message : String(error),
      errorName: error instanceof Error ? error.name : undefined,
      encryptedLength: encrypted.length,
      encryptedPreview: encrypted.substring(0, 50),
    })}`);
    // Try simple fallback decoding
    return trySimpleDecoding(encrypted);
  }
}

/**
 * Try simple base64 decoding (for backward compatibility with old format)
 */
function trySimpleDecoding(encrypted: string): string | null {
  try {
    let base64 = encrypted.replace(/-/g, '+').replace(/_/g, '/');
    while (base64.length % 4) {
      base64 += '=';
    }
    const decoded = atob(base64);
    if (isSafeRelativeAppPath(decoded)) {
      loggingCustom(LogType.CLIENT_LOG, 'log', '[url-encryption] Successfully decoded using simple fallback');
      return decoded;
    }
    loggingCustom(LogType.CLIENT_LOG, 'warn', `[url-encryption] Simple fallback decoded but URL format invalid: ${JSON.stringify({
      decodedPreview: decoded.substring(0, 50),
    })}`);
  } catch (fallbackError) {
    loggingCustom(LogType.CLIENT_LOG, 'warn', `[url-encryption] Simple fallback decoding failed: ${JSON.stringify({
      error: fallbackError instanceof Error ? fallbackError.message : String(fallbackError),
    })}`);
  }
  return null;
}

