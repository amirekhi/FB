/**
 * Translation utilities: key-based app strings and schema field label/placeholder resolution.
 * For user/API localized fields (LocalizedField), use resolveLocalizedField from localization.ts.
 */

import { TRANSLATIONS } from '@/gradian-ui/shared/translations';
import { SUPPORTED_LOCALES } from '@/gradian-ui/shared/utils/language-availables';
import { resolveLocalizedField } from '@/gradian-ui/shared/utils/localization';

export { getDefaultLanguage, isRTL } from '@/gradian-ui/shared/utils/language-utils';
import { getDefaultLanguage } from '@/gradian-ui/shared/utils/language-utils';

type LangRecord = Record<string, string>;

/** Map: translation key -> Record<langCode, string> for O(1) lookup */
let appTranslationsMap: Map<string, LangRecord> | null = null;

function getAppTranslationsMap(): Map<string, LangRecord> {
  if (appTranslationsMap) return appTranslationsMap;
  const map = new Map<string, LangRecord>();
  for (const entry of TRANSLATIONS) {
    const merged: LangRecord = {};
    for (const rec of entry.translations) {
      for (const [lang, value] of Object.entries(rec)) {
        const str = value != null ? String(value).trim() : '';
        if (str !== '') merged[lang] = str;
      }
    }
    map.set(entry.key, merged);
  }
  appTranslationsMap = map;
  return map;
}

/**
 * Resolve a value from an array of single-key records (e.g. [{ en: "Edit" }, { fa: "ویرایش" }]).
 * Fallback order: lang -> defaultLang -> first available.
 */
export function resolveFromTranslationsArray(
  arr: Array<Record<string, string>> | undefined,
  lang: string,
  defaultLang: string
): string {
  if (!Array.isArray(arr) || arr.length === 0) return '';
  const merged: LangRecord = {};
  for (const rec of arr) {
    for (const [l, value] of Object.entries(rec)) {
      if (value != null && String(value).trim() !== '') merged[l] = String(value).trim();
    }
  }
  if (merged[lang]) return merged[lang];
  if (defaultLang && merged[defaultLang]) return merged[defaultLang];
  const first = Object.values(merged).find(Boolean);
  return first ?? '';
}

/**
 * Resolve only the requested locale from a translation array (no cross-locale fallback).
 * Use for machine identifiers (field names, schema codes) that must stay English.
 */
export function resolveExactLocaleFromTranslationsArray(
  arr: Array<Record<string, string>> | undefined,
  lang: string,
): string {
  if (!Array.isArray(arr) || arr.length === 0) return '';
  const code = (lang || '').trim().toLowerCase();
  if (!code) return '';
  for (const rec of arr) {
    if (!rec || typeof rec !== 'object') continue;
    for (const [l, value] of Object.entries(rec)) {
      if (l.toLowerCase() === code && value != null && String(value).trim() !== '') {
        return String(value).trim();
      }
    }
  }
  return '';
}

/**
 * Get translated string for a key. Fallback: lang -> defaultLang -> first available.
 */
export function getT(
  key: string,
  lang?: string,
  defaultLang?: string
): string {
  const map = getAppTranslationsMap();
  const rec = map.get(key);
  if (!rec) return key;
  const l = lang ?? getDefaultLanguage();
  const d = defaultLang ?? getDefaultLanguage();
  if (rec[l]) return rec[l];
  if (rec[d]) return rec[d];
  const first = Object.values(rec).find(Boolean);
  return first ?? key;
}

/**
 * Get translations array for a key (e.g. for FormAlert message prop).
 * Returns Array<Record<string, string>> like [{ en: '...' }, { fa: '...' }].
 */
export function getTranslationsArray(key: string): Array<Record<string, string>> {
  const map = getAppTranslationsMap();
  const rec = map.get(key);
  if (!rec) return [];
  return Object.entries(rec).map(([lang, value]) => ({ [lang]: value }));
}

/** Label as string or translation array [{en:"..."}, {fa:"..."}]. */
type LabelInput = string | Array<Record<string, string>> | undefined;

/**
 * Resolve field label from field.translations (label) or field.label.
 * Accepts label as string or TranslatableString (translation array).
 */
export function resolveSchemaFieldLabel(
  field: { label?: LabelInput | unknown; translations?: Array<Record<string, string>> },
  lang: string,
  defaultLang: string
): string {
  const resolved = resolveFromTranslationsArray(field.translations, lang, defaultLang);
  if (resolved) return resolved;
  if (field.label == null) return '';
  if (typeof field.label === 'string') return field.label;
  if (isTranslationArray(field.label)) return resolveFromTranslationsArray(field.label, lang, defaultLang);
  return resolveDisplayLabel(field.label, lang, defaultLang);
}

type SchemaOptionLike = {
  label?: unknown;
  translations?: Array<Record<string, string>>;
  id?: string | number;
  value?: string | number;
};

/**
 * Resolve a schema field option label (static select / checkbox-list / radio options).
 * Mirrors {@link resolveSchemaFieldLabel}: `translations` first, then translatable `label`.
 */
export function resolveSchemaOptionLabel(
  option: SchemaOptionLike | null | undefined,
  lang?: string,
  defaultLang?: string,
): string {
  if (!option) return '';
  const l = lang ?? getDefaultLanguage();
  const d = defaultLang ?? getDefaultLanguage();
  const fromTranslations = resolveFromTranslationsArray(option.translations, l, d);
  if (fromTranslations) return fromTranslations;
  if (option.label != null && option.label !== '') {
    const fromLabel = resolveDisplayLabel(option.label, l, d);
    if (fromLabel) return fromLabel;
  }
  const fallback = option.id ?? option.value;
  return fallback != null ? String(fallback) : '';
}

export function findSchemaFieldOption(
  field: { options?: SchemaOptionLike[] } | null | undefined,
  idOrValue: unknown,
): SchemaOptionLike | undefined {
  if (!field?.options?.length || idOrValue == null) return undefined;
  const target = String(idOrValue).trim();
  if (!target) return undefined;
  return field.options.find((opt) => String(opt?.id ?? opt?.value ?? '').trim() === target);
}

export function resolveFieldOptionLabelById(
  field: { options?: SchemaOptionLike[] } | null | undefined,
  idOrValue: unknown,
  lang?: string,
  defaultLang?: string,
): string {
  const opt = findSchemaFieldOption(field, idOrValue);
  if (opt) return resolveSchemaOptionLabel(opt, lang, defaultLang);
  return idOrValue != null && idOrValue !== '' ? String(idOrValue) : '';
}

/**
 * Resolve field placeholder from field.placeholderTranslations or field.placeholder.
 * Handles both: placeholder as string, or placeholder as translation array [{en:"..."}, {fa:"..."}].
 */
export function resolveSchemaFieldPlaceholder(
  field: {
    placeholder?: string | Array<Record<string, string>>;
    placeholderTranslations?: Array<Record<string, string>>;
  },
  lang: string,
  defaultLang: string
): string {
  const resolved = resolveFromTranslationsArray(
    field.placeholderTranslations,
    lang,
    defaultLang
  );
  if (resolved) return resolved;
  if (field.placeholder == null) return '';
  if (typeof field.placeholder === 'string') return field.placeholder;
  if (isTranslationArray(field.placeholder)) return resolveFromTranslationsArray(field.placeholder, lang, defaultLang);
  return resolveDisplayLabel(field.placeholder, lang, defaultLang);
}

/**
 * Resolve field caption (subtitle under label) from field.captionTranslations or field.caption.
 * Used when placeholder text is shown as caption instead of input placeholder.
 */
export function resolveSchemaFieldCaption(
  field: {
    caption?: string | Array<Record<string, string>>;
    captionTranslations?: Array<Record<string, string>>;
  },
  lang: string,
  defaultLang: string
): string {
  const resolved = resolveFromTranslationsArray(
    field.captionTranslations,
    lang,
    defaultLang
  );
  if (resolved) return resolved;
  if (field.caption == null) return '';
  if (typeof field.caption === 'string') return field.caption;
  if (isTranslationArray(field.caption)) {
    return resolveFromTranslationsArray(field.caption, lang, defaultLang);
  }
  return resolveDisplayLabel(field.caption, lang, defaultLang);
}

// --- Translation array value helpers (for allowTranslation fields) ---

/**
 * Resolve application (or any) display name to a string.
 * Accepts the same format as API applications[].name: string or translation array.
 */
export function resolveDisplayName(
  name: string | Array<Record<string, string>> | undefined,
  lang?: string,
  defaultLang?: string
): string {
  if (name == null) return '';
  const l = lang ?? getDefaultLanguage();
  const d = defaultLang ?? getDefaultLanguage();
  if (isTranslationArray(name)) return resolveFromTranslationsArray(name, l, d);
  return typeof name === 'string' ? name : String(name);
}

/**
 * True if value is a non-empty array of single-key records (e.g. [{ en: "x" }, { fa: "y" }]).
 * Used to distinguish translation array from plain string or other arrays.
 */
export function isTranslationArray(value: unknown): value is Array<Record<string, string>> {
  if (!Array.isArray(value) || value.length === 0) return false;

  // Minimized picker options are stored as `[{ id: "…" }]`. That shape collides with
  // Indonesian locale code `id`, so treat sole-key `{ id }` arrays as non-translations.
  const isIdOnlyPickerStub = value.every(
    (entry) =>
      typeof entry === 'object' &&
      entry !== null &&
      !Array.isArray(entry) &&
      Object.keys(entry).length === 1 &&
      Object.prototype.hasOwnProperty.call(entry, 'id') &&
      typeof (entry as { id?: unknown }).id === 'string',
  );
  if (isIdOnlyPickerStub) return false;

  return value.every((entry) => {
    if (typeof entry !== 'object' || entry === null || Array.isArray(entry)) return false;
    const keys = Object.keys(entry);
    if (keys.length !== 1) return false;
    const key = keys[0];
    if (!/^[a-z]{2}(-[A-Za-z]+)?$/.test(key)) return false;
    return typeof (entry as Record<string, unknown>)[key] === 'string';
  });
}

/**
 * Flatten translation array to a record for editing in TranslationDialog.
 * e.g. [{ en: "x" }, { fa: "y" }] -> { en: "x", fa: "y" }
 */
export function translationArrayToRecord(
  arr: Array<Record<string, string>> | undefined
): Record<string, string> {
  const out: Record<string, string> = {};
  if (!Array.isArray(arr)) return out;
  for (const rec of arr) {
    for (const [lang, value] of Object.entries(rec)) {
      if (value != null && typeof value === 'string') out[lang] = value;
    }
  }
  return out;
}

/**
 * Build translation array from record, including only non-empty values.
 * e.g. { en: "x", fa: "" } -> [{ en: "x" }]
 */
export function recordToTranslationArray(record: Record<string, string>): Array<Record<string, string>> {
  const result: Array<Record<string, string>> = [];
  for (const [lang, value] of Object.entries(record)) {
    if (value != null && String(value).trim() !== '') result.push({ [lang]: String(value).trim() });
  }
  return result;
}

/**
 * Merge label/placeholder sources into `[{en},{fa},...]`.
 * First source wins per locale; a plain string fills `en` only (never the UI default lang).
 */
export function mergeTranslationSources(
  ...sources: Array<Array<Record<string, string>> | string | null | undefined>
): Array<Record<string, string>> {
  const merged: Record<string, string> = {};
  for (const src of sources) {
    if (src == null || src === '') continue;
    if (typeof src === 'string') {
      const text = src.trim();
      if (text && !merged.en) merged.en = text;
      continue;
    }
    if (!Array.isArray(src)) continue;
    const rec = translationArrayToRecord(src);
    for (const [lang, value] of Object.entries(rec)) {
      if (value && !merged[lang]) merged[lang] = value;
    }
  }
  return recordToTranslationArray(merged);
}

const ALLOWED_DISPLAY_LANGUAGE_CODES = new Set(
  SUPPORTED_LOCALES.map((locale) => locale.code.toLowerCase()),
);

/**
 * Accept only locales the app can show. Empty or unknown codes are rejected.
 */
export function normalizeDisplayLanguageCode(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const code = raw.trim().toLowerCase();
  if (!code || !ALLOWED_DISPLAY_LANGUAGE_CODES.has(code)) return '';
  return code;
}

type FieldWithDisplayLanguage = {
  validation?: {
    defaultDisplayLanguage?: unknown;
    [key: string]: unknown;
  } | null;
};

/**
 * Language pair for a field value stored as a translation array.
 * A configured default display language wins over the UI language; the UI
 * language remains the fallback when that locale is missing on the record.
 */
export function resolveFieldTranslationLanguages(
  field: FieldWithDisplayLanguage | null | undefined,
  uiLanguage: string,
  appDefaultLanguage: string,
): { lang: string; defaultLang: string } {
  const app = (appDefaultLanguage || '').trim().toLowerCase() || getDefaultLanguage();
  const ui = (uiLanguage || '').trim().toLowerCase() || app;
  const configured = normalizeDisplayLanguageCode(field?.validation?.defaultDisplayLanguage);
  if (configured) {
    return { lang: configured, defaultLang: ui };
  }
  return { lang: ui, defaultLang: app };
}

/**
 * Resolve a display label that may be a string or a translation array.
 * Use for option labels, item names, titles, subtitles, etc. so .trim() and string methods never run on arrays.
 * Returns: resolved string (never throws).
 */
export function resolveDisplayLabel(
  value: unknown,
  lang?: string,
  defaultLang?: string
): string {
  if (value == null) return '';
  const l = lang ?? getDefaultLanguage();
  const d = defaultLang ?? getDefaultLanguage();
  // Plain strings, including stringified locale maps like '{"fa":"…","en":"…"}'
  if (typeof value === 'string') {
    return resolveLocalizedField(value, l, d);
  }
  if (isTranslationArray(value)) return resolveFromTranslationsArray(value, l, d);
  // API localized format: array of objects (e.g. [{ en: "X", fa: "Y" }]) or record – resolve via localization
  if (Array.isArray(value) || (typeof value === 'object' && value !== null)) {
    const resolved = resolveLocalizedField(value as Parameters<typeof resolveLocalizedField>[0], l, d);
    if (resolved) return resolved;
    // Avoid String(object) → "[object Object]" (e.g. unsupported label shape on entityType/status options).
    // Prefer stable id when present (same pattern as option-normalizer fallbacks).
    if (typeof value === 'object' && value !== null && !Array.isArray(value)) {
      const id = (value as { id?: unknown }).id;
      if (typeof id === 'string' || typeof id === 'number') return String(id);
    }
    return '';
  }
  if (typeof value === 'number' || typeof value === 'boolean' || typeof value === 'bigint') {
    return String(value);
  }
  return '';
}
