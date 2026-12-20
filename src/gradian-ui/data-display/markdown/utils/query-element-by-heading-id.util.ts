/**
 * Safely find an element by id / data-id without building an invalid `#` selector.
 * Empty / whitespace ids must never call `querySelector('#')` (throws DOMException).
 */
function escapeCssIdent(value: string): string {
  if (typeof CSS !== 'undefined' && typeof CSS.escape === 'function') {
    return CSS.escape(value);
  }
  // Node / non-DOM fallback (ids we look up are already sanitized slugs)
  return value.replace(/\\/g, '\\\\').replace(/"/g, '\\"');
}

export function queryElementByHeadingId(
  scope: ParentNode | null | undefined,
  id: string | null | undefined,
): HTMLElement | null {
  if (!scope || id == null) return null;
  let trimmed = String(id).trim();
  if (trimmed.startsWith('#')) {
    trimmed = trimmed.slice(1).trim();
  }
  if (!trimmed) return null;

  const escaped = escapeCssIdent(trimmed);

  try {
    const byDataId = scope.querySelector<HTMLElement>(`[data-id="${escaped}"]`);
    if (byDataId) return byDataId;
  } catch {
    // Invalid selector characters after escape are unexpected; fall through.
  }

  // Prefer getElementById — never builds `#` and does not throw on empty (already guarded).
  const byDocumentId =
    typeof document !== 'undefined' ? document.getElementById(trimmed) : null;
  if (byDocumentId && (scope === document || scope.contains(byDocumentId))) {
    return byDocumentId;
  }

  try {
    return scope.querySelector<HTMLElement>(`#${escaped}`);
  } catch {
    return null;
  }
}
