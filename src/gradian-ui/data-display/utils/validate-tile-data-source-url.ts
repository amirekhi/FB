/**
 * Dashboard tile / chart dataSourceUrl allowlist.
 * Client fetches must stay same-origin relative `/api/...` so cookies + Bearer
 * never leave the app origin. Server may accept absolute URLs only when the host
 * matches the incoming request origin (rewritten to internal loopback).
 */

/** Browser + schema authoring: relative app API paths only. */
export function isRelativeAppApiDataSourceUrl(dataSourceUrl: string): boolean {
  const u = dataSourceUrl.trim();
  if (!u) return false;
  if (u.startsWith('http://') || u.startsWith('https://') || u.startsWith('//')) {
    return false;
  }
  return u.startsWith('/api/');
}

/**
 * Server-side validation. Absolute `http(s)` allowed only when `requestOrigin`
 * is provided and matches the URL origin, and the path is under `/api/`.
 */
export function validateTileDataSourceUrl(
  dataSourceUrl: string,
  options?: { requestOrigin?: string },
): boolean {
  const u = dataSourceUrl.trim();
  if (!u) return false;

  if (u.startsWith('http://') || u.startsWith('https://')) {
    const requestOrigin = options?.requestOrigin?.trim();
    if (!requestOrigin) return false;
    try {
      const parsed = new URL(u);
      if (!parsed.pathname.startsWith('/api/')) return false;
      return parsed.origin === new URL(requestOrigin).origin;
    } catch {
      return false;
    }
  }

  if (u.startsWith('//')) return false;
  return u.startsWith('/api/');
}

/** Safe href for table `cellType: 'url'` — same-origin http(s) or root-relative path. */
export function sanitizeDashboardTableUrlHref(
  raw: string,
  options?: { origin?: string },
): string | null {
  const value = raw.trim();
  if (!value) return null;
  if (value.startsWith('//')) return null;

  if (value.startsWith('/') && !value.startsWith('//')) {
    // Root-relative app path (not protocol-relative).
    if (value.startsWith('/\\') || value.includes('\\')) return null;
    return value;
  }

  if (!value.startsWith('http://') && !value.startsWith('https://')) {
    return null;
  }

  try {
    const parsed = new URL(value);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null;
    const origin =
      options?.origin?.trim() ||
      (typeof window !== 'undefined' ? window.location.origin : '');
    if (!origin) return null;
    if (parsed.origin !== new URL(origin).origin) return null;
    return `${parsed.pathname}${parsed.search}${parsed.hash}` || '/';
  } catch {
    return null;
  }
}

/** Keys allowed to forward from the page URL into dashboard tile fetch routes. */
export const DASHBOARD_TILE_FETCH_PAGE_QUERY_ALLOWLIST = [
  'schemaId',
  'instanceId',
  'companyId',
  'company-uid',
  'companyUid',
  'formId',
  'recordId',
  'tab',
  'from',
  'to',
  'service',
  'lang',
  'calendar',
] as const;
