'use client';

import type { ReactNode } from 'react';
import { cn } from '@/gradian-ui/shared/utils';
import { getT, getDefaultLanguage } from '@/gradian-ui/shared/utils/translation-utils';
import { useLanguageStore } from '@/stores/language.store';
import { TRANSLATION_KEYS } from '@/gradian-ui/shared/translations';

/**
 * Visual lock for schema-builder tabs that are view-only under System Admin
 * partial edit (see SYSTEM_ADMIN_PARTIAL_EDITABLE_TABS).
 *
 * `allowInspect` keeps nested editors clickable (section/field dialogs) while
 * the child is responsible for disabling save, add, and delete.
 */
export function SchemaBuilderTabLock({
  locked,
  children,
  className,
  allowInspect = false,
}: {
  locked: boolean;
  children: ReactNode;
  className?: string;
  allowInspect?: boolean;
}) {
  const language = useLanguageStore((s) => s.language) || getDefaultLanguage();
  const defaultLang = getDefaultLanguage();
  const notice =
    getT(TRANSLATION_KEYS.SCHEMA_BUILDER_TAB_VIEW_ONLY, language, defaultLang) ||
    'View only — editing this tab requires the Schema Builder feature.';

  if (!locked) {
    return <div className={className}>{children}</div>;
  }

  return (
    <div className={cn('space-y-3', className)}>
      <p
        className="rounded-lg border border-amber-200/80 bg-amber-50 px-3 py-2 text-xs text-amber-900 dark:border-amber-800/50 dark:bg-amber-950/40 dark:text-amber-100"
        role="status"
      >
        {notice}
      </p>
      <div
        className={allowInspect ? undefined : 'pointer-events-none select-none opacity-75'}
        aria-disabled={allowInspect ? undefined : true}
      >
        {children}
      </div>
    </div>
  );
}
