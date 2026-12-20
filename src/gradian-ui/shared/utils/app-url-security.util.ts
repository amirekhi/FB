/**
 * App URL security — path traversal, open redirects, and dangerous schemes.
 * Edge-safe (no Node-only APIs) for use in middleware and client/server utilities.
 */

/**
 * Query params commonly used for open-redirect attacks (case-insensitive).
 * Do not include analytics date bounds such as `to` / `from` — those are ISO
 * timestamps across product/task/eqms analytics and are not navigation targets.
 */
export const OPEN_REDIRECT_QUERY_PARAMS = new Set([
  'returnurl',
  'return_url',
  'redirect',
  'redirect_uri',
  'redirect_url',
  'next',
  'url',
  'callback',
  'continue',
  'dest',
  'destination',
  'redir',
  'target',
  'goto',
  'link',
  'forward',
  'out',
  'view',
]);

const MAX_PATHNAME_LENGTH = 4096;
const MAX_SEARCH_LENGTH = 8192;
const MAX_OPEN_REDIRECT_VALUE_LENGTH = 4096;
const MAX_DECODE_PASSES = 4;

const DANGEROUS_SCHEME_RE = /(?:^|\/\/|:)(javascript|data|vbscript|file):/i;

/** File extensions served from `public/` — must not be treated as hostname-like TLDs. */
const STATIC_FILE_EXTENSION_RE =
  /\.(?:ico|png|jpg|jpeg|gif|svg|webp|avif|bmp|tiff|woff2?|ttf|eot|otf|css|js|mjs|cjs|html?|pdf|json|xml|txt|csv|mp3|mp4|webm|ogg|wav|zip|tar|gz|map|webmanifest|manifest)(?:\?.*)?$/i;

/** Public page shown when middleware blocks a suspicious URL. */
export const SECURITY_BLOCKED_PAGE_PATH = '/security/blocked';

export type UrlSecurityBlockCode =
  | 'hostname'
  | 'traversal'
  | 'redirect'
  | 'scheme'
  | 'invalid';

export type AppUrlValidationResult =
  | { safe: true }
  | { safe: false; reason: string; code: UrlSecurityBlockCode };

/** Maps internal validation reasons to stable UI / query codes. */
export function urlSecurityBlockCode(reason: string): UrlSecurityBlockCode {
  const lower = reason.toLowerCase();
  if (lower.includes('hostname') || lower.includes('domain-like')) return 'hostname';
  if (lower.includes('traversal') || lower.includes('..')) return 'traversal';
  if (lower.includes('redirect')) return 'redirect';
  if (lower.includes('scheme') || lower.includes('javascript') || lower.includes('vbscript')) {
    return 'scheme';
  }
  return 'invalid';
}

function decodeUriLoop(value: string): string {
  let current = value;
  for (let i = 0; i < MAX_DECODE_PASSES; i += 1) {
    try {
      const decoded = decodeURIComponent(current);
      if (decoded === current) break;
      current = decoded;
    } catch {
      break;
    }
  }
  return current;
}

function hasControlCharacters(value: string): boolean {
  return /[\x00-\x1f\x7f]/.test(value);
}

function hasDangerousScheme(value: string): boolean {
  return DANGEROUS_SCHEME_RE.test(value);
}

function reject(reason: string): AppUrlValidationResult {
  return { safe: false, reason, code: urlSecurityBlockCode(reason) };
}

/** Detects `/evil.com/phish`-style paths that mimic external hostnames on this origin. */
function isHostnameLikeSegment(segment: string): boolean {
  const decoded = decodeUriLoop(segment).toLowerCase();
  if (STATIC_FILE_EXTENSION_RE.test(decoded)) return false;
  if (!decoded.includes('.')) return false;
  if (!/^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]*[a-z0-9])?)+$/i.test(decoded)) {
    return false;
  }
  const labels = decoded.split('.');
  const tld = labels[labels.length - 1] ?? '';
  // Semver tails (v1.2.3) and numeric segments are not treated as domains.
  if (!/^[a-z]{2,24}$/.test(tld)) return false;
  return labels.length >= 2;
}

/**
 * Only the first path segment is checked. Phishing looks like `/evil.com/...`.
 * Later segments can be legitimate dotted AD usernames
 * (`/api/auth/profiles/john.doe`, `/profiles/abidi.m`).
 */
function hasHostnameLikePathSegments(pathname: string): boolean {
  const normalized = pathname.replace(/\\/g, '/');
  const first = normalized.split('/').find((segment) => Boolean(segment));
  return Boolean(first && isHostnameLikeSegment(first));
}

function hasPathTraversalSegments(pathname: string): boolean {
  const normalized = pathname.replace(/\\/g, '/').replace(/\/+/g, '/');
  return normalized.split('/').some((segment) => {
    if (!segment) return false;
    const decoded = decodeUriLoop(segment);
    if (decoded === '..' || decoded === '.') return true;
    return /^(javascript|data|vbscript|file):/i.test(decoded);
  });
}

/** Scan the raw path segment before the URL parser normalizes `%2e%2e` away. */
function validateRawPathSegment(rawHref: string): AppUrlValidationResult {
  const schemeEnd = rawHref.indexOf('://');
  if (schemeEnd < 0) return { safe: true };
  const pathStart = rawHref.indexOf('/', schemeEnd + 3);
  if (pathStart < 0) return { safe: true };

  const queryStart = rawHref.indexOf('?', pathStart);
  const hashStart = rawHref.indexOf('#', pathStart);
  const end =
    queryStart >= 0
      ? queryStart
      : hashStart >= 0
        ? hashStart
        : rawHref.length;
  const rawPath = rawHref.slice(pathStart, end);

  if (rawPath.includes('\\') || /%5c/i.test(rawPath)) {
    return reject('backslash in raw path');
  }
  if (rawPath.includes('..') || /%2e%2e|%2E%2E/i.test(rawPath)) {
    return reject('path traversal in raw path');
  }
  if (/(^|\/)\/\//.test(rawPath) || /%2f%2f|%2F%2F/i.test(rawPath)) {
    return reject('protocol-relative segment in raw path');
  }
  if (/javascript:|data:|vbscript:|file:/i.test(rawPath)) {
    return reject('dangerous scheme in raw path');
  }

  return { safe: true };
}

/**
 * Validates a relative in-app path (optionally with `?query`).
 * Blocks open redirects, traversal, backslashes, and dangerous schemes.
 */
export function isSafeRelativeAppPath(path: string): boolean {
  const trimmed = path.trim();
  if (!trimmed || trimmed.length > MAX_PATHNAME_LENGTH + MAX_SEARCH_LENGTH) {
    return false;
  }
  if (!trimmed.startsWith('/') || trimmed.startsWith('//')) {
    return false;
  }
  if (trimmed.includes('://') || hasDangerousScheme(trimmed)) {
    return false;
  }
  if (trimmed.includes('\\') || hasControlCharacters(trimmed)) {
    return false;
  }

  const qIndex = trimmed.indexOf('?');
  const pathname = qIndex >= 0 ? trimmed.slice(0, qIndex) : trimmed;
  const search = qIndex >= 0 ? trimmed.slice(qIndex) : '';

  if (pathname.length > MAX_PATHNAME_LENGTH || search.length > MAX_SEARCH_LENGTH) {
    return false;
  }

  const decodedPath = decodeUriLoop(pathname);
  if (!decodedPath.startsWith('/') || decodedPath.startsWith('//')) {
    return false;
  }
  if (decodedPath.includes('://') || hasDangerousScheme(decodedPath)) {
    return false;
  }
  if (decodedPath.includes('\\') || hasControlCharacters(decodedPath)) {
    return false;
  }
  if (hasPathTraversalSegments(decodedPath)) {
    return false;
  }
  if (hasHostnameLikePathSegments(decodedPath)) {
    return false;
  }

  if (search && (hasControlCharacters(search) || hasDangerousScheme(decodeUriLoop(search)))) {
    return false;
  }

  return true;
}

/** Returns a safe relative path or `/` when the input is unsafe. */
export function sanitizeRelativeAppPath(path: string | null | undefined): string {
  const trimmed = (path ?? '/').trim() || '/';
  if (!isSafeRelativeAppPath(trimmed)) {
    return '/';
  }
  return trimmed;
}

/** Validates redirect-style query values before decrypt / navigation. */
export function isSafeOpenRedirectQueryValue(value: string): boolean {
  if (!value || typeof value !== 'string') return false;
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > MAX_OPEN_REDIRECT_VALUE_LENGTH) return false;
  if (hasControlCharacters(trimmed)) return false;

  const lower = trimmed.toLowerCase();
  if (
    lower.startsWith('javascript:') ||
    lower.startsWith('data:') ||
    lower.startsWith('vbscript:') ||
    lower.startsWith('file:')
  ) {
    return false;
  }
  if (trimmed.startsWith('//')) return false;
  if (/^https?:\/\//i.test(trimmed)) return false;
  if (trimmed.includes('\\')) return false;

  const decoded = decodeUriLoop(trimmed);
  if (decoded.startsWith('//') || /^https?:\/\//i.test(decoded)) return false;
  if (hasDangerousScheme(decoded)) return false;

  // Encrypted returnUrl tokens — full validation happens in decryptReturnUrl.
  if (/^[A-Za-z0-9_-]+$/.test(trimmed)) {
    return true;
  }

  const pathPart = decoded.split('#')[0]?.split('?')[0] ?? decoded;
  if (!pathPart.startsWith('/')) return false;
  return isSafeRelativeAppPath(decoded.startsWith('/') ? decoded : `/${decoded}`);
}

/**
 * Validates an incoming Next.js request URL (pathname + open-redirect query params).
 * Pass `rawHref` (request.url) to catch encoded traversal before URL normalization.
 */
export function validateAppRequestUrl(url: URL, rawHref?: string): AppUrlValidationResult {
  const pathname = url.pathname ?? '';
  if (pathname === SECURITY_BLOCKED_PAGE_PATH || pathname.startsWith(`${SECURITY_BLOCKED_PAGE_PATH}/`)) {
    return { safe: true };
  }

  if (rawHref) {
    const rawPathCheck = validateRawPathSegment(rawHref);
    if (!rawPathCheck.safe) return rawPathCheck;
  }

  if (!pathname.startsWith('/')) {
    return reject('pathname must start with /');
  }
  if (pathname.length > MAX_PATHNAME_LENGTH) {
    return reject('pathname too long');
  }
  if (!isSafeRelativeAppPath(pathname)) {
    if (hasHostnameLikePathSegments(decodeUriLoop(pathname))) {
      return reject('hostname-like path segment');
    }
    return reject('unsafe pathname');
  }

  const search = url.search ?? '';
  if (search.length > MAX_SEARCH_LENGTH) {
    return reject('query string too long');
  }
  if (search && hasControlCharacters(search)) {
    return reject('control characters in query string');
  }

  for (const [key, value] of url.searchParams.entries()) {
    if (!OPEN_REDIRECT_QUERY_PARAMS.has(key.toLowerCase())) continue;
    if (!isSafeOpenRedirectQueryValue(value)) {
      return reject(`unsafe redirect query param: ${key}`);
    }
  }

  return { safe: true };
}

/** Safe http(s) href for user-provided external links, or null when unsafe. */
export function safeExternalHref(value: string): string | null {
  if (!value || typeof value !== 'string') return null;
  try {
    const url = new URL(value.trim());
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return null;
    return url.href;
  } catch {
    return null;
  }
}
