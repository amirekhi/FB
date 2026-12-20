'use client';

import React from 'react';
import { BadgeCheck, ExternalLink, Loader2, RotateCcw } from 'lucide-react';
import { cn } from '@/lib/utils';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/ui/tooltip';
import type { GradianEntityLabelEntry } from '../../utils/gradian-entity-link/gradian-entity-link.util';
import { placeholderGradianLinkLabel } from '../../utils/gradian-entity-link/gradian-entity-link.util';

export interface GradianEntityLinkBadgeProps {
  schemaId: string;
  entityId: string;
  entry?: GradianEntityLabelEntry | null;
  onRetry?: () => void;
  className?: string;
  compact?: boolean;
}

export function GradianEntityLinkBadge({
  schemaId,
  entityId,
  entry,
  onRetry,
  className,
  compact = false,
}: GradianEntityLinkBadgeProps) {
  const status = entry?.status ?? 'loading';
  const label =
    entry?.label ||
    placeholderGradianLinkLabel(schemaId, entityId);

  const open = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const href = entry?.pageHref || `/page/${encodeURIComponent(schemaId)}/${encodeURIComponent(entityId)}`;
    window.open(href, '_blank', 'noopener,noreferrer');
  };

  const retry = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    onRetry?.();
  };

  return (
    <span
      className={cn(
        'group inline-flex max-w-full items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium transition-colors',
        'align-middle shadow-sm',
        'print:inline print:max-w-none print:rounded-none print:border-0 print:bg-transparent print:p-0 print:shadow-none print:text-[11pt] print:font-normal print:text-black',
        status === 'ready' &&
          'border-violet-200/80 bg-violet-50 text-violet-900 hover:bg-violet-100 dark:border-violet-700/60 dark:bg-violet-950/50 dark:text-violet-100 dark:hover:bg-violet-900/60',
        status === 'loading' &&
          'border-slate-200 bg-slate-50 text-slate-600 dark:border-slate-700 dark:bg-slate-900/60 dark:text-slate-300',
        status === 'unavailable' &&
          'border-slate-200 bg-slate-100/80 text-slate-500 dark:border-slate-700 dark:bg-slate-900/40 dark:text-slate-400',
        className,
      )}
      data-gradian-entity-link={`${schemaId}:${entityId}`}
      data-status={status}
      data-print-label={label}
    >
      <TooltipProvider delayDuration={300}>
        <Tooltip>
          <TooltipTrigger asChild>
            <button
              type="button"
              onClick={open}
              className="inline-flex min-w-0 max-w-full items-center gap-1.5 text-start print:contents"
              aria-label={label}
            >
              {status === 'loading' ? (
                <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin opacity-70 print:hidden" />
              ) : (
                <BadgeCheck className="h-3.5 w-3.5 shrink-0 opacity-80 print:hidden" />
              )}
              <span
                className={cn(
                  'truncate print:whitespace-normal',
                  compact ? 'max-w-[10rem] print:max-w-none' : 'max-w-[16rem] print:max-w-none',
                )}
              >
                {label}
              </span>
              <ExternalLink className="h-3 w-3 shrink-0 opacity-0 transition-opacity group-hover:opacity-70 print:hidden" />
            </button>
          </TooltipTrigger>
          <TooltipContent side="top" className="max-w-xs print:hidden">
            <p className="font-medium">{label}</p>
            {status === 'ready' ? (
              <p className="mt-0.5 text-slate-500 dark:text-slate-400">Open in new tab</p>
            ) : null}
          </TooltipContent>
        </Tooltip>
      </TooltipProvider>
      {status === 'unavailable' && onRetry ? (
        <TooltipProvider delayDuration={300}>
          <Tooltip>
            <TooltipTrigger asChild>
              <button
                type="button"
                onClick={retry}
                className="inline-flex shrink-0 items-center rounded-full p-0.5 hover:bg-slate-200/80 dark:hover:bg-slate-700/80 print:hidden"
                aria-label="Retry loading entity"
              >
                <RotateCcw className="h-3 w-3" />
              </button>
            </TooltipTrigger>
            <TooltipContent side="top" className="print:hidden">
              Retry
            </TooltipContent>
          </Tooltip>
        </TooltipProvider>
      ) : null}
    </span>
  );
}
