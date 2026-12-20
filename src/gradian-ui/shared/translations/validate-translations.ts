import type { TranslationEntry } from './types';
import { TRANSLATION_MODULE_IDS, type TranslationModuleId } from './types';

/**
 * Dev-time parity checks for the translation catalog.
 */
export function assertTranslationsValid(
  translationKeys: Record<string, string>,
  translations: TranslationEntry[],
  keyModule: Record<string, TranslationModuleId>
): void {
  const keyNames = Object.keys(translationKeys);
  const translationKeySet = new Set(translations.map((e) => e.key));

  const missingEntries = keyNames.filter((k) => !translationKeySet.has(k));
  if (missingEntries.length > 0 && typeof process !== 'undefined' && process.env.TRANSLATIONS_STRICT === '1') {
    throw new Error(
      `TRANSLATIONS missing entries for keys: ${missingEntries.slice(0, 20).join(', ')}${
        missingEntries.length > 20 ? ` (+${missingEntries.length - 20} more)` : ''
      }`
    );
  }

  const orphanEntries = translations.filter((e) => !(e.key in translationKeys));
  if (orphanEntries.length > 0) {
    throw new Error(
      `TRANSLATIONS has entries without TRANSLATION_KEYS: ${orphanEntries
        .slice(0, 20)
        .map((e) => e.key)
        .join(', ')}`
    );
  }

  const duplicateKeys = keyNames.filter((k, i) => keyNames.indexOf(k) !== i);
  if (duplicateKeys.length > 0) {
    throw new Error(`Duplicate TRANSLATION_KEYS: ${duplicateKeys.join(', ')}`);
  }

  const seenTranslationKeys = new Set<string>();
  for (const entry of translations) {
    if (seenTranslationKeys.has(entry.key)) {
      throw new Error(`Duplicate TRANSLATIONS entry for key: ${entry.key}`);
    }
    seenTranslationKeys.add(entry.key);
  }

  for (const key of keyNames) {
    const mod = keyModule[key];
    if (!mod) {
      throw new Error(`TRANSLATION_KEY_MODULE missing key: ${key}`);
    }
    if (!TRANSLATION_MODULE_IDS.includes(mod)) {
      throw new Error(`TRANSLATION_KEY_MODULE invalid module for ${key}: ${mod}`);
    }
  }

  for (const key of Object.keys(keyModule)) {
    if (!(key in translationKeys)) {
      throw new Error(`TRANSLATION_KEY_MODULE orphan key: ${key}`);
    }
  }
}
