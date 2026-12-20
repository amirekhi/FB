/**
 * Light language helpers with no TRANSLATIONS catalog import.
 * Use these from stores and layout dir/lang sync so helper-only call sites
 * do not pull the full i18n map. Prefer getT from translation-utils for strings.
 */

/** Zustand persist key for {@link useLanguageStore} (plain JSON, not encrypted). */
export const LANGUAGE_STORE_STORAGE_KEY = 'language-store';

/**
 * Return default language from env or 'fa'.
 * Safe for server and client (NEXT_PUBLIC_* is available on both).
 * Prefers NEXT_PUBLIC_DEFAULT_LANGUAGE; also accepts DEFAULT_LANGUAGE.
 */
export function getDefaultLanguage(): string {
  if (typeof process !== 'undefined' && process.env) {
    const fromPublic = process.env.NEXT_PUBLIC_DEFAULT_LANGUAGE;
    const fromServer = process.env.DEFAULT_LANGUAGE;
    const v = String(fromPublic ?? fromServer ?? '').trim();
    if (v) return v;
  }
  return 'fa';
}

/** RTL language codes (e.g. Arabic, Persian). */
const RTL_LANGS = new Set(['ar', 'fa']);

export function isRTL(lang: string): boolean {
  return RTL_LANGS.has(String(lang).toLowerCase());
}

export function languageToDir(lang: string): 'rtl' | 'ltr' {
  return isRTL(lang) ? 'rtl' : 'ltr';
}

/**
 * Read persisted UI language from localStorage (Zustand persist shape).
 * Client-only; returns null when missing/unreadable.
 */
export function peekStoredLanguage(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(LANGUAGE_STORE_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { state?: { language?: unknown } };
    const lang = parsed?.state?.language;
    if (typeof lang !== 'string') return null;
    const trimmed = lang.trim();
    return trimmed || null;
  } catch {
    return null;
  }
}

/**
 * Inline bootstrap script: apply stored language dir/lang before first paint
 * (same anti-flash pattern as the theme script in root layout).
 */
export function buildLanguageDirBootstrapScript(defaultLanguage: string): string {
  const fallback = JSON.stringify(defaultLanguage || 'fa');
  const key = JSON.stringify(LANGUAGE_STORE_STORAGE_KEY);
  return `(function(){try{var k=${key};var fallback=${fallback};var lang=fallback;var raw=localStorage.getItem(k);if(raw){try{var p=JSON.parse(raw);var l=p&&p.state&&p.state.language;if(typeof l==='string'&&l.trim())lang=l.trim();}catch(_p){}}var low=String(lang).toLowerCase();var rtl=low==='ar'||low==='fa';var d=document.documentElement;d.setAttribute('dir',rtl?'rtl':'ltr');d.setAttribute('lang',lang);}catch(e){}})();`;
}
