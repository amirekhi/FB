'use client';

import { useCallback } from 'react';
import { useLanguageStore } from '@/stores/language.store';
import { getDefaultLanguage, getT, isRTL } from '@/gradian-ui/shared/utils/translation-utils';

/** Replace `{{name}}` placeholders in a translated template. */
export function formatTemplateDesignerMessage(
  template: string,
  replacements: Record<string, string | number> = {},
): string {
  return Object.entries(replacements).reduce(
    (message, [key, value]) => message.replaceAll(`{{${key}}}`, String(value)),
    template,
  );
}

/** Resolves template-designer translation keys for the active UI language. */
export function useTemplateDesignerT() {
  const language = useLanguageStore((s) => s.language) ?? getDefaultLanguage();
  const defaultLang = getDefaultLanguage();
  const rtl = isRTL(language);

  const t = useCallback(
    (key: string, replacements?: Record<string, string | number>) => {
      const raw = getT(key, language, defaultLang);
      if (!replacements) return raw;
      return formatTemplateDesignerMessage(raw, replacements);
    },
    [language, defaultLang],
  );

  return { t, language, defaultLang, rtl };
}
