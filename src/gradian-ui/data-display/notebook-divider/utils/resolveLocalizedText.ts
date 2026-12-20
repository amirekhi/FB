import { resolveDisplayLabel } from '@/gradian-ui/shared/utils/translation-utils';
import type { LocalizedText } from '../types/notebook.types';

const FALLBACK_PLACEHOLDER = '—';

/**
 * Resolve multilingual notebook labels with predictable fallback:
 * preferred locale → en → any available → placeholder.
 */
export function resolveLocalizedText(
  value: LocalizedText | unknown,
  locale = 'fa',
): string {
  const preferred = String(locale || 'fa').toLowerCase();
  const primary = resolveDisplayLabel(value, preferred, 'en').trim();
  if (primary) return primary;

  if (preferred !== 'en') {
    const english = resolveDisplayLabel(value, 'en', 'en').trim();
    if (english) return english;
  }

  // Try common locales when preferred/en missing
  for (const lang of ['tr', 'ar', 'de', 'fr', 'es']) {
    if (lang === preferred) continue;
    const next = resolveDisplayLabel(value, lang, lang).trim();
    if (next) return next;
  }

  if (typeof value === 'string' && value.trim()) return value.trim();
  return FALLBACK_PLACEHOLDER;
}
