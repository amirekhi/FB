import { enUS } from 'date-fns/locale';
import { faIR } from 'date-fns/locale/fa-IR';
import { ar } from 'date-fns/locale/ar';
import { es } from 'date-fns/locale/es';
import { fr } from 'date-fns/locale/fr';
import { de } from 'date-fns/locale/de';
import { it } from 'date-fns/locale/it';
import { ru } from 'date-fns/locale/ru';
import type { Locale } from 'date-fns';

/** Shared date-fns locale map — single import surface for optimizePackageImports. */
export const DATE_FNS_LOCALE_MAP: Record<string, Locale> = {
  en: enUS,
  fa: faIR,
  ar,
  es,
  fr,
  de,
  it,
  ru,
};

export function resolveDateFnsLocale(language?: string | null): Locale {
  const code = String(language ?? 'en').trim().toLowerCase().split('-')[0] || 'en';
  return DATE_FNS_LOCALE_MAP[code] ?? enUS;
}