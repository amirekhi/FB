'use client';

import { useCallback } from 'react';
import { useLanguageStore } from '@/stores/language.store';
import { getDefaultLanguage, getT } from '@/gradian-ui/shared/utils/translation-utils';

/** Resolves process-flow translation keys for the active UI language. */
export function useProcessFlowT() {
  const language = useLanguageStore((s) => s.language) ?? getDefaultLanguage();
  const defaultLang = getDefaultLanguage();

  return useCallback((key: string) => getT(key, language, defaultLang), [language, defaultLang]);
}
