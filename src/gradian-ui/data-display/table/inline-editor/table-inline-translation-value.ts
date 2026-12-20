import { isTranslationArray } from '@/gradian-ui/shared/utils/translation-utils';

/**
 * Table column accessors resolve `allowTranslation` values to the active language string.
 * Inline edit must keep the full translation array (or companion `*_translations`) so the
 * TranslationDialog can show every language, matching the full form.
 */
export function getAllowTranslationInlineValue(
  field: { allowTranslation?: boolean; name?: string } | null | undefined,
  row: Record<string, unknown> | null | undefined,
  fallback: unknown,
): unknown {
  if (!field?.allowTranslation || !row || typeof field.name !== 'string') {
    return fallback;
  }
  const companion = row[`${field.name}_translations`];
  if (isTranslationArray(companion)) return companion;
  const raw = row[field.name];
  if (raw != null) return raw;
  return fallback;
}
