import { ulid } from 'ulid';

/**
 * Design-mode field keys: camelCase, kebab-case, or snake_case (letters, numbers, hyphens, underscores).
 * Strips spaces and other invalid characters; collapses repeated hyphens.
 */
export function sanitizeEditModeKey(value: string): string {
  return value.replace(/[^\w-]+/g, '').replace(/-{2,}/g, '-');
}

/**
 * Maps a field key (e.g. `unit-test-done`, `inspectionDate`) to a Title Case label
 * for design-mode defaults. Splits on hyphens, underscores, whitespace, and camelCase boundaries.
 */
export function keySlugToProperCaseLabel(key: string): string {
  const trimmed = key.trim();
  if (!trimmed) return '';

  const withCamelSplits = trimmed
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replace(/([A-Z]+)([A-Z][a-z])/g, '$1 $2');

  return withCamelSplits
    .split(/[-_\s]+/)
    .filter(Boolean)
    .map((segment) => {
      const lower = segment.toLowerCase();
      if (!lower) return '';
      return lower.charAt(0).toUpperCase() + lower.slice(1);
    })
    .filter(Boolean)
    .join(' ');
}

/** Auto-generated design-mode row key (`k_<ulid>`), unique within `existingKeys`. */
export function generateKeyValueRandomRowKey(existingKeys: Iterable<string> = []): string {
  const taken = new Set(
    Array.from(existingKeys)
      .map((key) => key.trim())
      .filter(Boolean),
  );
  for (let attempt = 0; attempt < 16; attempt += 1) {
    const candidate = `k_${ulid().toLowerCase()}`;
    if (!taken.has(candidate)) {
      return candidate;
    }
  }
  return `k_${ulid().toLowerCase()}_${Math.random().toString(36).slice(2, 8)}`;
}
