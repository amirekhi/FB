'use client';

import { useEffect } from 'react';
import { useLanguageStore } from '@/stores/language.store';
import {
  getDefaultLanguage,
  LANGUAGE_STORE_STORAGE_KEY,
  languageToDir,
} from '@/gradian-ui/shared/utils/language-utils';
import { setGlobalTranslator } from '@/gradian-ui/shared/utils/global-translator';

/**
 * Syncs document dir and lang with the current language (for RTL and accessibility).
 * Also sets the global translator so validateField and other utils show translated messages.
 * Listens for storage events so language changes in other tabs apply without refresh.
 * Renders nothing; only runs effects.
 */
export function LayoutDirLang() {
  const language = useLanguageStore((state) => state.language);
  const defaultLang = getDefaultLanguage();
  const lang = language || defaultLang;

  // Rehydrate after mount so persist does not update subscribers during first render.
  // setTimeout(0) waits for sibling mount effects (React 19 mid-mount notify).
  useEffect(() => {
    const timer = window.setTimeout(() => {
      void useLanguageStore.persist.rehydrate();
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    root.setAttribute('dir', languageToDir(lang));
    root.setAttribute('lang', lang);
  }, [lang]);

  useEffect(() => {
    let cancelled = false;
    void import('@/gradian-ui/shared/utils/translation-utils').then(({ getT }) => {
      if (cancelled) return;
      setGlobalTranslator((key) => getT(key, lang, defaultLang));
    });
    return () => {
      cancelled = true;
      setGlobalTranslator(null);
    };
  }, [lang, defaultLang]);

  // Cross-tab sync: when another tab changes language (writes to localStorage), rehydrate so this tab updates
  useEffect(() => {
    const handleStorage = (event: StorageEvent) => {
      if (event.key === LANGUAGE_STORE_STORAGE_KEY && event.newValue != null) {
        void useLanguageStore.persist.rehydrate();
      }
    };
    window.addEventListener('storage', handleStorage);
    return () => window.removeEventListener('storage', handleStorage);
  }, []);

  return null;
}
