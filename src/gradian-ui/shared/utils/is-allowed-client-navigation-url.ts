/**
 * Allowlist for client navigation targets (nextAction `openClientNavigationUrl`).
 *
 * Allowed:
 * - Site-relative paths that start with `/` and are not protocol-relative (`//host`)
 * - `http:` (legacy)
 * - `https:`
 * - `mailto:` — required. `executeMailtoAction` builds `mailto:` and navigates through
 *   `openClientNavigationUrl`. That scheme is not stored on nextAction URL fields; it is
 *   runtime-only, and this gate is what keeps those links working.
 *
 * Denied: `javascript:`, `data:`, `vbscript:`, `blob:`, protocol-relative `//host`,
 * and any other scheme.
 */

const ALLOWED_SCHEMES = new Set(['http', 'https', 'mailto']);
const MAX_DECODE_PASSES = 4;

/** C0 controls and DEL. Browsers strip tab/newline before parsing a URL scheme. */
const CONTROL_CHARACTERS = /[\u0000-\u001F\u007F]/;

const SCHEME_RE = /^([a-zA-Z][a-zA-Z0-9+.-]*):/;

function decodeUriLoop(value: string): string | null {
  let current = value;
  for (let i = 0; i < MAX_DECODE_PASSES; i += 1) {
    try {
      const decoded = decodeURIComponent(current);
      if (decoded === current) return current;
      current = decoded;
    } catch {
      return null;
    }
  }
  return current;
}

function isSafeRelativePath(value: string): boolean {
  if (!value.startsWith('/') || value.startsWith('//')) return false;
  if (value.includes('\\')) return false;

  const decoded = decodeUriLoop(value);
  if (decoded == null) return false;
  if (!decoded.startsWith('/') || decoded.startsWith('//')) return false;
  if (decoded.includes('\\')) return false;
  if (CONTROL_CHARACTERS.test(decoded)) return false;
  return true;
}

/**
 * True when `url` may be assigned to an anchor `href` for client navigation.
 * `mailto:` is allowed. `javascript:` and the other denied schemes are not.
 */
export function isAllowedClientNavigationUrl(url: string): boolean {
  if (typeof url !== 'string') return false;
  const trimmed = url.trim();
  if (!trimmed || CONTROL_CHARACTERS.test(trimmed)) return false;
  if (trimmed.startsWith('//')) return false;
  if (trimmed.startsWith('/')) return isSafeRelativePath(trimmed);

  const schemeMatch = SCHEME_RE.exec(trimmed);
  if (!schemeMatch) return false;
  return ALLOWED_SCHEMES.has(schemeMatch[1].toLowerCase());
}
