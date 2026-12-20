'use client';

import { AlertTriangle } from 'lucide-react';
import { getT, getDefaultLanguage } from '@/gradian-ui/shared/utils/translation-utils';
import { TRANSLATION_KEYS } from '@/gradian-ui/shared/translations';
import { useLanguageStore } from '@/stores/language.store';

interface SchemaLoadErrorProps {
  title?: string;
  description?: string;
  helperText?: string;
}

export function SchemaLoadError({
  title,
  description,
  helperText,
}: SchemaLoadErrorProps) {
  const language = useLanguageStore((s) => s.language) ?? getDefaultLanguage();
  const defaultLang = getDefaultLanguage();
  const t = (key: string) => getT(key, language, defaultLang);

  return (
    <div className="flex flex-col items-center justify-center gap-4 py-20 text-center">
      <div className="flex h-16 w-16 items-center justify-center rounded-full bg-red-100 text-red-600 dark:bg-red-500/15 dark:text-red-300">
        <AlertTriangle className="h-8 w-8" />
      </div>
      <div className="max-w-xl space-y-2">
        <h2 className="text-2xl font-semibold text-slate-800 dark:text-slate-100">
          {title ?? t(TRANSLATION_KEYS.SCHEMA_NOT_FOUND)}
        </h2>
        <p className="text-slate-600 dark:text-slate-300">
          {description ?? t(TRANSLATION_KEYS.SCHEMA_NOT_FOUND_DESCRIPTION)}
        </p>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          {helperText ??
            `${t(TRANSLATION_KEYS.SCHEMA_NOT_FOUND_NEED_PAGE)} ${t(TRANSLATION_KEYS.SCHEMA_NOT_FOUND_HELPER)}`}
        </p>
      </div>
    </div>
  );
}
