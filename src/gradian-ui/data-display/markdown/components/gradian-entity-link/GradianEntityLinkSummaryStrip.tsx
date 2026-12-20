'use client';

import React from 'react';
import { Link2 } from 'lucide-react';
import { GradianEntityLinkGroup } from './GradianEntityLinkGroup';
import type { GradianEntityLabelEntry } from '../../utils/gradian-entity-link/gradian-entity-link.util';
import { TRANSLATION_KEYS } from '@/gradian-ui/shared/translations';
import { getDefaultLanguage, getT } from '@/gradian-ui/shared/utils/translation-utils';
import { useLanguageStore } from '@/stores/language.store';

export interface GradianEntityLinkSummaryStripProps {
  bySchema: Map<string, string[]>;
  labels: Map<string, GradianEntityLabelEntry>;
  onRetry?: () => void;
}

export function GradianEntityLinkSummaryStrip({
  bySchema,
  labels,
  onRetry,
}: GradianEntityLinkSummaryStripProps) {
  const language = useLanguageStore((s) => s.language);
  const defaultLang = getDefaultLanguage();

  if (bySchema.size === 0) return null;

  return (
    <aside
      className="mb-4 rounded-2xl border border-violet-200/70 bg-linear-to-br from-violet-50/90 to-white p-3 dark:border-violet-800/50 dark:from-violet-950/40 dark:to-slate-950"
      data-gradian-entity-summary
    >
      <div className="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-violet-700 dark:text-violet-300">
        <Link2 className="h-3.5 w-3.5" />
        {getT(TRANSLATION_KEYS.MARKDOWN_LINKED_RECORDS, language, defaultLang)}
      </div>
      <div className="flex flex-col gap-2">
        {[...bySchema.entries()].map(([schemaId, entityIds]) => (
          <GradianEntityLinkGroup
            key={schemaId}
            schemaId={schemaId}
            entityIds={entityIds}
            labels={labels}
            onRetry={onRetry}
            className="my-0 border-violet-100/80 bg-white/70 dark:border-violet-900/40 dark:bg-slate-950/40"
          />
        ))}
      </div>
    </aside>
  );
}
