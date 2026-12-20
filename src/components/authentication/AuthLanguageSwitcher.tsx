'use client';

import { useMemo } from 'react';
import { Languages } from 'lucide-react';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { cn } from '@/lib/utils';
import { useLanguageStore } from '@/stores/language.store';
import { SUPPORTED_LOCALES } from '@/gradian-ui/shared/utils/language-availables';
import { AUTH_PAGE_KEYS, getAuthPageT } from '@/gradian-ui/shared/utils/auth-page-i18n';
import { getDefaultLanguage } from '@/gradian-ui/shared/utils/language-utils';

export interface AuthLanguageSwitcherProps {
  className?: string;
  /** Fires after the language store is updated (e.g. close a parent menu). */
  onLanguageChange?: (value: string) => void;
}

/**
 * Compact app language Select (labels only, no flags).
 * Uses Radix UI select directly — not the form-builder Select — so auth pages
 * do not pull framer-motion / schema option hooks into the login chunk.
 */
export function AuthLanguageSwitcher({ className, onLanguageChange }: AuthLanguageSwitcherProps) {
  const language = useLanguageStore((s) => s.language);
  const setLanguage = useLanguageStore((s) => s.setLanguage);
  const defaultLang = getDefaultLanguage();
  const value = language || defaultLang;

  const options = useMemo(
    () =>
      SUPPORTED_LOCALES.map(({ code, label }) => ({
        id: code,
        value: code,
        label,
      })),
    [],
  );
  // Explicit label so the trigger is not blank until Radix wires SelectItem text after hydrate.
  const selectedLabel =
    options.find((opt) => opt.value === value)?.label ?? value;

  if (options.length <= 1) {
    return null;
  }

  const handleValueChange = (next: string) => {
    if (!next) return;
    setLanguage(next);
    onLanguageChange?.(next);
  };

  return (
    <div className={cn('relative w-full', className)}>
      <Languages
        className="pointer-events-none absolute start-3 top-1/2 z-10 h-4 w-4 -translate-y-1/2 text-slate-500 dark:text-slate-300"
        aria-hidden
      />
      <Select value={value} onValueChange={handleValueChange}>
        <SelectTrigger
          aria-label={getAuthPageT(AUTH_PAGE_KEYS.PLACEHOLDER_SELECT_LANGUAGE, value, defaultLang)}
          className={cn(
            'h-10 min-h-10 w-full rounded-full border-slate-200/70 bg-white ps-9 pe-3 shadow-[0_1px_2px_rgba(15,23,42,0.03)]',
            'dark:border-white/10 dark:bg-white/[0.05] dark:shadow-none',
          )}
        >
          <SelectValue
            placeholder={getAuthPageT(AUTH_PAGE_KEYS.PLACEHOLDER_SELECT_LANGUAGE, value, defaultLang)}
          >
            {selectedLabel}
          </SelectValue>
        </SelectTrigger>
        <SelectContent className="w-(--radix-select-trigger-width) min-w-(--radix-select-trigger-width) max-w-(--radix-select-trigger-width)">
          {options.map((opt) => (
            <SelectItem key={opt.id} value={opt.value}>
              {opt.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}
