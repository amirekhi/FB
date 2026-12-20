/**
 * Auth-route strings only. Login must not import the full TRANSLATIONS barrel.
 */

import { authTranslationKeys, authTranslations } from '@/gradian-ui/shared/translations/auth';
import { getDefaultLanguage } from '@/gradian-ui/shared/utils/language-utils';

type LangRecord = Record<string, string>;

/** Copied from common.ts PLACEHOLDER_SELECT_LANGUAGE. Do not import common.ts. */
const PLACEHOLDER_SELECT_LANGUAGE_ENTRY: (typeof authTranslations)[number] = {
  key: 'PLACEHOLDER_SELECT_LANGUAGE',
  translations: [
    { en: 'Select language...' },
    { tr: 'Dil seçin...' },
    { fa: 'زبان را انتخاب کنید...' },
    { ar: 'اختر اللغة...' },
    { es: 'Seleccionar idioma...' },
    { fr: 'Choisir la langue...' },
    { de: 'Sprache wählen...' },
    { it: 'Seleziona lingua...' },
    { ru: 'Выберите язык...' },
  ],
};

export const AUTH_PAGE_KEYS = {
  ...authTranslationKeys,
  PLACEHOLDER_SELECT_LANGUAGE: 'PLACEHOLDER_SELECT_LANGUAGE',
} as const;

/** Map: translation key -> Record<langCode, string> for O(1) lookup */
let authPageTranslationsMap: Map<string, LangRecord> | null = null;

function getAuthPageTranslationsMap(): Map<string, LangRecord> {
  if (authPageTranslationsMap) return authPageTranslationsMap;
  const map = new Map<string, LangRecord>();
  for (const entry of [...authTranslations, PLACEHOLDER_SELECT_LANGUAGE_ENTRY]) {
    const merged: LangRecord = {};
    for (const rec of entry.translations) {
      for (const [lang, value] of Object.entries(rec)) {
        const str = value != null ? String(value).trim() : '';
        if (str !== '') merged[lang] = str;
      }
    }
    map.set(entry.key, merged);
  }
  authPageTranslationsMap = map;
  return map;
}

/**
 * Get an auth-page translated string. Fallback: lang -> defaultLang -> first available.
 */
export function getAuthPageT(
  key: string,
  lang?: string,
  defaultLang?: string,
): string {
  const map = getAuthPageTranslationsMap();
  const rec = map.get(key);
  if (!rec) return key;
  const l = lang ?? getDefaultLanguage();
  const d = defaultLang ?? getDefaultLanguage();
  if (rec[l]) return rec[l];
  if (rec[d]) return rec[d];
  const first = Object.values(rec).find(Boolean);
  return first ?? key;
}
