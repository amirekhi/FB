'use client';

import { useState } from 'react';
import { useLanguageStore } from '@/stores/language.store';
import {
  getDefaultLanguage,
  languageToDir,
  peekStoredLanguage,
} from '@/gradian-ui/shared/utils/language-utils';
import { useZustandPersistHydrated } from '@/gradian-ui/shared/hooks/use-zustand-persist-hydrated';

/**
 * Document-aligned text direction from the language store.
 * Before persist rehydrate, peeks localStorage so auth/page skeletons match the
 * root-layout bootstrap script and do not flash LTR↔RTL.
 */
export function useLanguageDir(): 'rtl' | 'ltr' {
  const language = useLanguageStore((s) => s.language);
  const hydrated = useZustandPersistHydrated(useLanguageStore.persist);

  // Lazy init once on the client — aligns first paint with the layout bootstrap script.
  const [peekedLang] = useState(() =>
    typeof window === 'undefined'
      ? getDefaultLanguage()
      : peekStoredLanguage() ?? getDefaultLanguage(),
  );

  const resolved = hydrated
    ? language || getDefaultLanguage()
    : peekedLang || language || getDefaultLanguage();

  return languageToDir(resolved);
}
