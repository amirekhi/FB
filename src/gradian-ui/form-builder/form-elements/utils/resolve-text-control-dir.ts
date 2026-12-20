import { isRTL } from '@/gradian-ui/shared/utils/language-utils';

/**
 * `dir="auto"` ignores placeholder text when the control is empty and falls back to LTR
 * in most browsers. Use UI language direction while empty so RTL placeholders align correctly;
 * switch to `auto` once the user has typed so mixed LTR/RTL values still align naturally.
 */
export function resolveTextControlDir(
  language: string,
  value: string | null | undefined,
): 'ltr' | 'rtl' | 'auto' {
  const empty = value == null || String(value).length === 0;
  if (empty) {
    return isRTL(language) ? 'rtl' : 'ltr';
  }
  return 'auto';
}
