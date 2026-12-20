import type { DynamicContextData } from './dynamic-context-replacer';
import { replaceDynamicContext } from './dynamic-context-replacer';

/**
 * Tokens that mean "this field's current value" in moreInfo URLs.
 * `form.value` is accepted as a common alias (avoids Invalid context key: form).
 */
const FIELD_VALUE_TOKEN = /\{\{\s*(?:field|form)\.value\s*\}\}/gi;

/** Prefer id, then code, then label — lookup rows often surface part no. as id/code. */
function extractSingleOptionId(item: unknown): string {
  if (item === undefined || item === null) return '';
  if (typeof item !== 'object') return String(item).trim();
  const record = item as { id?: unknown; code?: unknown; label?: unknown };
  for (const key of ['id', 'code', 'label'] as const) {
    const raw = record[key];
    if (raw === undefined || raw === null) continue;
    if (typeof raw === 'string' || typeof raw === 'number' || typeof raw === 'boolean') {
      const text = String(raw).trim();
      if (text) return text;
    }
  }
  return '';
}

/**
 * Extract a template-ready string from a field value.
 * Picker/select/outer-array → comma-separated IDs (no spaces).
 * Scalars → stringified whole value.
 */
export function extractFieldMoreInfoValue(value: unknown): string {
  if (value === undefined || value === null) return '';

  if (Array.isArray(value)) {
    if (value.length === 0) return '';
    const ids = value.map((item) => extractSingleOptionId(item)).filter(Boolean);
    return ids.join(',');
  }

  if (typeof value === 'object') {
    return extractSingleOptionId(value);
  }

  if (typeof value === 'boolean') return value ? 'true' : 'false';
  if (typeof value === 'number') return Number.isFinite(value) ? String(value) : '';

  return String(value).trim();
}

/** True when the field has a usable value for more-info (gates the label icon). */
export function hasNonEmptyFieldValue(value: unknown): boolean {
  return extractFieldMoreInfoValue(value).length > 0;
}

export type ResolveFieldMoreInfoUrlOptions = {
  /** Default true: append `embedded=true` for chrome-less iframe/open-in-new-tab. */
  embedded?: boolean;
};

/** Ensure `embedded=true` is present (or removed) on a resolved URL. */
export function applyMoreInfoEmbeddedQuery(
  url: string,
  embedded: boolean = true,
): string {
  const trimmed = url.trim();
  if (!trimmed) return '';

  try {
    const base =
      typeof window !== 'undefined' && window.location?.origin
        ? window.location.origin
        : 'http://localhost';
    const isAbsolute = /^[a-z][a-z0-9+.-]*:/i.test(trimmed);
    const parsed = new URL(trimmed, base);
    if (embedded) {
      parsed.searchParams.set('embedded', 'true');
    } else {
      parsed.searchParams.delete('embedded');
    }
    if (isAbsolute) return parsed.toString();
    return `${parsed.pathname}${parsed.search}${parsed.hash}`;
  } catch {
    // Fallback for odd relative templates: naive append.
    if (!embedded) return trimmed;
    if (/([?&])embedded=/i.test(trimmed)) return trimmed;
    return trimmed.includes('?') ? `${trimmed}&embedded=true` : `${trimmed}?embedded=true`;
  }
}

/**
 * Resolve moreInfo.url: substitute `{{field.value}}` / `{{form.value}}` first,
 * then run the shared dynamic-context replacer for `{{formData.*}}`, `{{appContext.*}}`, etc.
 * Optionally appends `embedded=true` (default on).
 */
export function resolveFieldMoreInfoUrl(
  template: string | undefined | null,
  fieldValue: unknown,
  dynamicContext?: DynamicContextData | null,
  options?: ResolveFieldMoreInfoUrlOptions,
): string {
  const raw = typeof template === 'string' ? template.trim() : '';
  if (!raw) return '';

  const fieldValueStr = extractFieldMoreInfoValue(fieldValue);
  const withFieldValue = raw.replace(FIELD_VALUE_TOKEN, () => fieldValueStr);
  // Pass `field` so any remaining `{{field.*}}` tokens resolve without console warnings.
  const resolved = replaceDynamicContext(withFieldValue, {
    ...dynamicContext,
    field: { value: fieldValueStr },
  } as DynamicContextData).trim();

  const embedded = options?.embedded !== false;
  return applyMoreInfoEmbeddedQuery(resolved, embedded);
}
