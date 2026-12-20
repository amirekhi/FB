'use client';

import type { LucideIcon } from 'lucide-react';
import { ClipboardList, ListX } from 'lucide-react';
import { cn } from '@/lib/utils';
import { KEY_VALUE_REPEATING_EMPTY_STATE_CLASS } from '../utils/key-value-repeating-layout';
import { useLanguageStore } from '@/stores/language.store';
import { getT, getDefaultLanguage } from '@/gradian-ui/shared/utils/translation-utils';
import { TRANSLATION_KEYS } from '@/gradian-ui/shared/translations';

export type KeyValueChecklistEmptyStateVariant = 'empty' | 'unavailable';

const VARIANT_CONFIG: Record<
  KeyValueChecklistEmptyStateVariant,
  { icon: LucideIcon; translationKey: string }
> = {
  empty: {
    icon: ClipboardList,
    translationKey: TRANSLATION_KEYS.KEY_VALUE_CHECKLIST_EMPTY,
  },
  unavailable: {
    icon: ListX,
    translationKey: TRANSLATION_KEYS.KEY_VALUE_CHECKLIST_UNAVAILABLE,
  },
};

export function KeyValueChecklistEmptyState({
  message,
  variant = 'empty',
  className,
}: {
  message?: string;
  variant?: KeyValueChecklistEmptyStateVariant;
  className?: string;
}) {
  const language = useLanguageStore((s) => s.language);
  const defaultLang = getDefaultLanguage();
  const { icon: Icon, translationKey } = VARIANT_CONFIG[variant];
  const text = message ?? getT(translationKey, language, defaultLang);

  return (
    <div
      className={cn(
        KEY_VALUE_REPEATING_EMPTY_STATE_CLASS,
        'flex items-center justify-center gap-2',
        className,
      )}
      role="status"
    >
      <span
        className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-slate-100 text-slate-400 dark:bg-slate-800/80 dark:text-slate-500"
        aria-hidden
      >
        <Icon className="h-3.5 w-3.5 stroke-[1.5]" />
      </span>
      <p className="max-w-sm text-xs leading-relaxed text-muted-foreground">{text}</p>
    </div>
  );
}
