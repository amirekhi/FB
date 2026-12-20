'use client';

import { useMemo } from 'react';
import { useLanguageStore } from '@/stores/language.store';
import { getDefaultLanguage } from '@/gradian-ui/shared/utils/translation-utils';
import {
  getSupportedLocaleByCode,
  resolveAppLanguageCode,
  type SupportedLocale,
} from '@/gradian-ui/shared/utils/language-availables';

export type AppLanguage = {
  /** Resolved language code (e.g. en, fa, ar, de). */
  language: string;
  /** Env/default language, normalized the same way. */
  defaultLanguage: string;
  isRTL: boolean;
  localeMeta: SupportedLocale | undefined;
};

/**
 * Selected site language from the store, normalized against SUPPORTED_LOCALES.
 * Use for labels, GS1 titles, lookup options, and any locale-aware display.
 */
export function useAppLanguage(): AppLanguage {
  const storedLanguage = useLanguageStore((s) => s.language);
  const envDefault = getDefaultLanguage();

  return useMemo(() => {
    const defaultLanguage = resolveAppLanguageCode(envDefault, 'fa');
    const language = resolveAppLanguageCode(storedLanguage, defaultLanguage);
    const localeMeta = getSupportedLocaleByCode(language);
    return {
      language,
      defaultLanguage,
      isRTL: localeMeta?.isRTL ?? false,
      localeMeta,
    };
  }, [storedLanguage, envDefault]);
}
