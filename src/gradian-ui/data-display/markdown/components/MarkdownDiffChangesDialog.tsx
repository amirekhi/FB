'use client';

import React from 'react';
import { GitCompare } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import type { MarkdownDiffChangeRecord } from '../types/markdown-git-json-patch';
import { MarkdownDiffChangeCard } from './MarkdownDiffChangeCard';
import { TRANSLATION_KEYS } from '@/gradian-ui/shared/translations';
import { getDefaultLanguage, getT } from '@/gradian-ui/shared/utils/translation-utils';
import { useLanguageStore } from '@/stores/language.store';

export interface MarkdownDiffChangesDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  records: MarkdownDiffChangeRecord[];
  baselineLabel?: string;
  currentLabel?: string;
}

export function MarkdownDiffChangesDialog({
  open,
  onOpenChange,
  records,
  baselineLabel,
  currentLabel,
}: MarkdownDiffChangesDialogProps) {
  const language = useLanguageStore((s) => s.language);
  const defaultLang = getDefaultLanguage();
  const t = (key: string) => getT(key, language, defaultLang);

  const resolvedBaseline = baselineLabel ?? t(TRANSLATION_KEYS.MARKDOWN_DIFF_BASELINE_LABEL);
  const resolvedCurrent = currentLabel ?? t(TRANSLATION_KEYS.MARKDOWN_DIFF_CURRENT_LABEL);

  const pendingCount = records.filter((r) => r.reviewStatus === 'pending').length;
  const acceptedCount = records.filter((r) => r.reviewStatus === 'accepted').length;
  const rejectedCount = records.filter((r) => r.reviewStatus === 'rejected').length;

  const comparing = t(TRANSLATION_KEYS.MARKDOWN_DIFF_DIALOG_COMPARING)
    .replace('{baseline}', resolvedBaseline)
    .replace('{current}', resolvedCurrent);
  const changesCount = t(TRANSLATION_KEYS.MARKDOWN_DIFF_DIALOG_CHANGES_COUNT).replace(
    '{count}',
    String(records.length),
  );

  const parts = [comparing, changesCount];
  if (pendingCount > 0) {
    parts.push(
      t(TRANSLATION_KEYS.MARKDOWN_DIFF_DIALOG_PENDING).replace('{count}', String(pendingCount)),
    );
  }
  if (acceptedCount > 0) {
    parts.push(
      t(TRANSLATION_KEYS.MARKDOWN_DIFF_DIALOG_ACCEPTED).replace('{count}', String(acceptedCount)),
    );
  }
  if (rejectedCount > 0) {
    parts.push(
      t(TRANSLATION_KEYS.MARKDOWN_DIFF_DIALOG_REJECTED).replace('{count}', String(rejectedCount)),
    );
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[85vh] max-w-3xl flex-col gap-3 overflow-hidden">
        <DialogHeader className="shrink-0">
          <DialogTitle className="flex items-center gap-2">
            <GitCompare className="h-5 w-5 text-violet-600 dark:text-violet-400" />
            {t(TRANSLATION_KEYS.MARKDOWN_DIFF_DIALOG_TITLE)}
          </DialogTitle>
          <DialogDescription>{parts.join(' · ')}</DialogDescription>
        </DialogHeader>

        {/* Native overflow: Radix ScrollArea + flex-1 without a fixed height does not scroll. */}
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain pe-1">
          {records.length === 0 ? (
            <p className="py-8 text-center text-sm text-slate-500 dark:text-slate-400">
              {t(TRANSLATION_KEYS.MARKDOWN_DIFF_DIALOG_EMPTY)}
            </p>
          ) : (
            <div className="space-y-3 pb-2">
              {records.map((record) => (
                <MarkdownDiffChangeCard key={record.id} record={record} />
              ))}
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}

MarkdownDiffChangesDialog.displayName = 'MarkdownDiffChangesDialog';
