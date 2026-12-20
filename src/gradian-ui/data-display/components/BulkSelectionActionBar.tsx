'use client';

import type { ReactNode } from 'react';
import { X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { useLanguageStore } from '@/stores/language.store';
import { getDefaultLanguage, getT, isRTL } from '@/gradian-ui/shared/utils/translation-utils';

export type BulkSelectionActionBarProps = {
  selectedCount: number;
  onClear: () => void;
  children?: ReactNode;
  className?: string;
  /** Optional label override; defaults to "{n} selected" */
  label?: string;
};

/**
 * Sticky bulk-action chrome for entity multiselect (table / card / list).
 * Reusable across DynamicPageRenderer and custom planner lists.
 */
export function BulkSelectionActionBar({
  selectedCount,
  onClear,
  children,
  className,
  label,
}: BulkSelectionActionBarProps) {
  const language = useLanguageStore((s) => s.language) ?? getDefaultLanguage();
  const defaultLang = getDefaultLanguage();
  const rtl = isRTL(language);
  const persian = language.toLowerCase().startsWith('fa');

  if (selectedCount <= 0) return null;

  const countLabel =
    label ??
    (persian
      ? `${selectedCount} مورد انتخاب شد`
      : getT('BULK_SELECTION_COUNT', language, defaultLang) || `${selectedCount} selected`);

  return (
    <div
      className={cn(
        'sticky bottom-3 z-30 mx-auto flex w-[min(100%,42rem)] items-center gap-3 rounded-2xl border border-slate-200/80 bg-white/95 px-4 py-2.5 shadow-lg backdrop-blur dark:border-slate-700 dark:bg-slate-900/95',
        className,
      )}
      dir={rtl ? 'rtl' : 'ltr'}
      role="status"
      aria-live="polite"
    >
      <span className="min-w-0 flex-1 truncate text-sm font-medium text-slate-700 dark:text-slate-200">
        {countLabel}
      </span>
      <div className="flex shrink-0 items-center gap-2">{children}</div>
      <Button type="button" variant="ghost" size="sm" onClick={onClear} className="gap-1">
        <X className="h-4 w-4" />
        {persian ? 'پاک کردن' : 'Clear'}
      </Button>
    </div>
  );
}
