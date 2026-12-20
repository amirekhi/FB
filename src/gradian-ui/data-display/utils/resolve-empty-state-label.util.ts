/**
 * True when a display string is missing or still a raw schema/section id (kebab-case).
 */
export function isLikelySchemaIdLabel(
  value: string | null | undefined,
  schemaId?: string | null,
): boolean {
  if (!value?.trim()) return true;
  const v = value.trim();
  if (schemaId && v === schemaId) return true;
  return /^[a-z0-9]+(?:-[a-z0-9]+)+$/.test(v);
}

/** Turn `change-assessments` into `Change Assessments` as a last-resort label. */
export function humanizeSchemaIdLabel(id: string): string {
  return id
    .split('-')
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');
}

/**
 * Prefer a translated label; if it still looks like a schema id, humanize the id.
 */
export function resolveEmptyStateEntityLabel(
  preferred: string | null | undefined,
  fallbackId?: string | null,
): string {
  const candidate = preferred?.trim() || '';
  if (candidate && !isLikelySchemaIdLabel(candidate, fallbackId)) {
    return candidate;
  }
  const id = (fallbackId || candidate || '').trim();
  if (!id) return candidate || 'Items';
  return humanizeSchemaIdLabel(id);
}
