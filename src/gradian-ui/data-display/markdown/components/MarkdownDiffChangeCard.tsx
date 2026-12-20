'use client';

import React from 'react';
import {
  ArrowRight,
  Calendar,
  CheckCircle2,
  GitCompare,
  Minus,
  Plus,
  RefreshCw,
  Sparkles,
  User,
  XCircle,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import type { MarkdownDiffChangeRecord } from '../types/markdown-git-json-patch';
import { formatDiffChangeTimestamp } from '../utils/markdown-diff-change-records';
import { formatMarkdownAiMenuMode } from '../markdown-ai/utils/enrich-approval-items-with-ai-provenance';
import { TRANSLATION_KEYS } from '@/gradian-ui/shared/translations';
import { getDefaultLanguage, getT } from '@/gradian-ui/shared/utils/translation-utils';
import { useLanguageStore } from '@/stores/language.store';

function TextSnippet({
  label,
  text,
  tone,
}: {
  label: string;
  text: string;
  tone: 'removed' | 'added' | 'neutral';
}) {
  if (!text.trim()) return null;

  const toneClass =
    tone === 'removed'
      ? 'border-red-200/80 bg-red-50/70 text-red-900 dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-100'
      : tone === 'added'
        ? 'border-emerald-200/80 bg-emerald-50/70 text-emerald-900 dark:border-emerald-900/50 dark:bg-emerald-950/30 dark:text-emerald-100'
        : 'border-slate-200 bg-slate-50 text-slate-800 dark:border-slate-700 dark:bg-slate-900/60 dark:text-slate-100';

  return (
    <div className="space-y-1">
      <p className="text-[0.65rem] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
        {label}
      </p>
      <pre
        className={cn(
          'max-h-28 overflow-auto rounded-md border px-2.5 py-2 text-xs font-mono whitespace-pre-wrap wrap-break-word',
          toneClass,
        )}
      >
        {text}
      </pre>
    </div>
  );
}

export interface MarkdownDiffChangeCardProps {
  record: MarkdownDiffChangeRecord;
  className?: string;
}

export function MarkdownDiffChangeCard({ record, className }: MarkdownDiffChangeCardProps) {
  const language = useLanguageStore((s) => s.language);
  const defaultLang = getDefaultLanguage();
  const t = (key: string) => getT(key, language, defaultLang);

  const kindConfig = {
    insert: {
      label: t(TRANSLATION_KEYS.MARKDOWN_DIFF_INSERTION),
      badge: 'success' as const,
      icon: <Plus className="h-3.5 w-3.5" />,
    },
    delete: {
      label: t(TRANSLATION_KEYS.MARKDOWN_DIFF_DELETION),
      badge: 'destructive' as const,
      icon: <Minus className="h-3.5 w-3.5" />,
    },
    replace: {
      label: t(TRANSLATION_KEYS.MARKDOWN_DIFF_REPLACEMENT),
      badge: 'warning' as const,
      icon: <RefreshCw className="h-3.5 w-3.5" />,
    },
  };

  const statusConfig = {
    pending: {
      label: t(TRANSLATION_KEYS.MARKDOWN_DIFF_PENDING),
      badge: 'muted' as const,
      icon: <GitCompare className="h-3 w-3" />,
    },
    accepted: {
      label: t(TRANSLATION_KEYS.MARKDOWN_DIFF_ACCEPTED),
      badge: 'success' as const,
      icon: <CheckCircle2 className="h-3 w-3" />,
    },
    rejected: {
      label: t(TRANSLATION_KEYS.MARKDOWN_DIFF_REJECTED),
      badge: 'destructive' as const,
      icon: <XCircle className="h-3 w-3" />,
    },
  };

  const kind = kindConfig[record.kind];
  const status = statusConfig[record.reviewStatus];

  return (
    <article
      className={cn(
        'rounded-xl border border-slate-200/90 bg-white p-4 shadow-sm dark:border-slate-700/80 dark:bg-slate-900/70',
        className,
      )}
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant={kind.badge} className="gap-1">
            {kind.icon}
            {kind.label}
          </Badge>
          <Badge variant={status.badge} className="gap-1">
            {status.icon}
            {status.label}
          </Badge>
          {record.source === 'ai' ? (
            <Badge
              variant="secondary"
              className="gap-1"
              title={
                record.aiMode
                  ? formatMarkdownAiMenuMode(record.aiMode)
                  : 'AI'
              }
            >
              <Sparkles className="h-3 w-3" />
              AI
              {record.aiMode ? (
                <span className="font-normal text-slate-500 dark:text-slate-400">
                  · {formatMarkdownAiMenuMode(record.aiMode)}
                </span>
              ) : null}
            </Badge>
          ) : null}
          {record.oldLine != null || record.newLine != null ? (
            <Badge variant="secondary" className="font-mono">
              {record.oldLine != null ? `L${record.oldLine}` : '—'}
              <ArrowRight className="mx-1 h-3 w-3" />
              {record.newLine != null ? `L${record.newLine}` : '—'}
            </Badge>
          ) : null}
        </div>
      </div>

      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        {record.kind !== 'insert' ? (
          <TextSnippet
            label={t(TRANSLATION_KEYS.MARKDOWN_DIFF_FROM_BASELINE)}
            text={record.oldText}
            tone="removed"
          />
        ) : null}
        {record.kind !== 'delete' ? (
          <TextSnippet
            label={t(TRANSLATION_KEYS.MARKDOWN_DIFF_TO_CURRENT)}
            text={record.newText}
            tone="added"
          />
        ) : null}
      </div>

      <dl className="mt-4 grid gap-2 border-t border-slate-100 pt-3 text-xs dark:border-slate-800 sm:grid-cols-2">
        <div className="flex items-start gap-2 text-slate-600 dark:text-slate-400">
          <User className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          <div>
            <dt className="font-medium text-slate-700 dark:text-slate-300">
              {t(TRANSLATION_KEYS.MARKDOWN_DIFF_CHANGED_BY)}
            </dt>
            <dd>{record.changedBy}</dd>
          </div>
        </div>
        <div className="flex items-start gap-2 text-slate-600 dark:text-slate-400">
          <Calendar className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          <div>
            <dt className="font-medium text-slate-700 dark:text-slate-300">
              {t(TRANSLATION_KEYS.MARKDOWN_DIFF_CHANGED_AT)}
            </dt>
            <dd>{formatDiffChangeTimestamp(record.changedAt)}</dd>
          </div>
        </div>
        {record.reviewedBy ? (
          <div className="flex items-start gap-2 text-slate-600 dark:text-slate-400">
            <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            <div>
              <dt className="font-medium text-slate-700 dark:text-slate-300">
                {record.reviewStatus === 'rejected'
                  ? t(TRANSLATION_KEYS.MARKDOWN_DIFF_REJECTED_BY)
                  : t(TRANSLATION_KEYS.MARKDOWN_DIFF_ACCEPTED_BY)}
              </dt>
              <dd>{record.reviewedBy}</dd>
            </div>
          </div>
        ) : null}
        {record.reviewedAt ? (
          <div className="flex items-start gap-2 text-slate-600 dark:text-slate-400">
            <Calendar className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            <div>
              <dt className="font-medium text-slate-700 dark:text-slate-300">
                {t(TRANSLATION_KEYS.MARKDOWN_DIFF_REVIEWED_AT)}
              </dt>
              <dd>{formatDiffChangeTimestamp(record.reviewedAt)}</dd>
            </div>
          </div>
        ) : null}
      </dl>
    </article>
  );
}

MarkdownDiffChangeCard.displayName = 'MarkdownDiffChangeCard';
