/**
 * Collapse accidental `//` in badge hrefs (path joins, CRM option urls).
 * Keeps scheme separators like `http://` / `https://` (any `://`).
 */
export function sanitizeBadgeHref(raw: string | null | undefined): string {
  const trimmed = typeof raw === 'string' ? raw.trim() : '';
  if (!trimmed) return '';
  // `(^|[^:])` leaves `://` alone; collapses leading `//host` and path `//` segments.
  return trimmed.replace(/(^|[^:])\/{2,}/g, '$1/');
}
