'use client';

import React from 'react';
import { Check, Sparkles, X } from 'lucide-react';
import { cn } from '@/gradian-ui/shared/utils';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import type { MarkdownDiffApprovalItem } from '../types/markdown-git-json-patch';
import { TRANSLATION_KEYS } from '@/gradian-ui/shared/translations';
import { getDefaultLanguage, getT } from '@/gradian-ui/shared/utils/translation-utils';
import { useLanguageStore } from '@/stores/language.store';
import { formatMarkdownAiMenuMode } from '../markdown-ai/utils/enrich-approval-items-with-ai-provenance';

export interface MarkdownDiffApprovalNavigationProps {
  items: MarkdownDiffApprovalItem[];
  activeItemId: string | null;
  onSelectItem: (item: MarkdownDiffApprovalItem) => void;
  onAcceptItem: (item: MarkdownDiffApprovalItem) => void;
  onRejectItem: (item: MarkdownDiffApprovalItem) => void;
  className?: string;
}

const KIND_STYLES: Record<MarkdownDiffApprovalItem['kind'], string> = {
  insert: 'text-green-700 dark:text-green-400',
  delete: 'text-red-700 dark:text-red-400',
  replace: 'text-amber-700 dark:text-amber-400',
};

function scrollChildIntoContainer(
  container: HTMLElement,
  child: HTMLElement,
): void {
  const containerRect = container.getBoundingClientRect();
  const childRect = child.getBoundingClientRect();
  const pad = 12;

  if (childRect.top < containerRect.top + pad) {
    container.scrollTop -= containerRect.top + pad - childRect.top;
  } else if (childRect.bottom > containerRect.bottom - pad) {
    container.scrollTop += childRect.bottom - (containerRect.bottom - pad);
  }
}

export function MarkdownDiffApprovalNavigation({
  items,
  activeItemId,
  onSelectItem,
  onAcceptItem,
  onRejectItem,
  className,
}: MarkdownDiffApprovalNavigationProps) {
  const language = useLanguageStore((s) => s.language);
  const defaultLang = getDefaultLanguage();
  const t = (key: string) => getT(key, language, defaultLang);
  const listRef = React.useRef<HTMLUListElement>(null);
  const scrollRef = React.useRef<HTMLDivElement>(null);

  const scrollActiveIntoView = React.useCallback(() => {
    if (!activeItemId || !listRef.current || !scrollRef.current) return;
    const active = listRef.current.querySelector<HTMLElement>(
      `[data-item-id="${activeItemId}"]`,
    );
    if (!active) return;
    scrollChildIntoContainer(scrollRef.current, active);
  }, [activeItemId]);

  React.useEffect(() => {
    scrollActiveIntoView();
  }, [activeItemId, scrollActiveIntoView]);

  const ariaLabel = t(TRANSLATION_KEYS.MARKDOWN_DIFF_ARIA_CHANGES);
  const changesLabel = t(TRANSLATION_KEYS.MARKDOWN_DIFF_CHANGES);
  const acceptLabel = t(TRANSLATION_KEYS.MARKDOWN_DIFF_ACCEPT);
  const rejectLabel = t(TRANSLATION_KEYS.MARKDOWN_DIFF_REJECT);

  if (items.length === 0) {
    return (
      <nav
        className={cn(
          'no-print sticky top-2 self-start flex max-h-[calc(100vh-1rem)] w-72 flex-col',
          'rounded-lg border border-slate-200/80 dark:border-slate-700/80',
          'bg-white/90 dark:bg-slate-950/80 backdrop-blur-sm',
          className,
        )}
        aria-label={ariaLabel}
      >
        <div className="px-4 pt-4 pb-3">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100 font-sans">
            {changesLabel}
          </h3>
          <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
            {t(TRANSLATION_KEYS.MARKDOWN_DIFF_NO_PENDING)}
          </p>
        </div>
      </nav>
    );
  }

  return (
    <nav
      className={cn(
        'no-print sticky top-2 self-start flex max-h-[calc(100vh-1rem)] w-72 flex-col',
        'rounded-lg border border-slate-200/80 dark:border-slate-700/80',
        'bg-white/90 dark:bg-slate-950/80 backdrop-blur-sm shadow-sm',
        className,
      )}
      aria-label={ariaLabel}
    >
      <h3 className="shrink-0 text-sm font-semibold text-slate-900 dark:text-slate-100 px-4 pt-4 pb-2 font-sans border-b border-slate-200/70 dark:border-slate-700/70">
        {changesLabel}
        <span className="ms-2 font-normal text-slate-500 dark:text-slate-400">
          ({items.length})
        </span>
      </h3>
      <div
        ref={scrollRef}
        className="min-h-0 flex-1 overflow-y-auto overflow-x-hidden overscroll-contain px-3 py-3 scrollbar-thin"
      >
        <ul
          ref={listRef}
          className="relative space-y-2 ps-3 min-w-0 w-full"
          dir="auto"
        >
          <div className="absolute start-0 top-1 bottom-1 w-px bg-slate-200 dark:bg-slate-700 pointer-events-none" />
          {items.map((item) => {
            const isActive = item.id === activeItemId;
            const title = t(TRANSLATION_KEYS.MARKDOWN_DIFF_CHANGE_N).replace(
              '{n}',
              String(item.index + 1),
            );
            return (
              <li
                key={item.id}
                data-item-id={item.id}
                className={cn(
                  'relative rounded-md border transition-colors',
                  isActive
                    ? 'border-violet-300/70 dark:border-violet-600/50 bg-violet-50/90 dark:bg-violet-950/40 shadow-sm'
                    : 'border-transparent bg-transparent',
                )}
              >
                <button
                  type="button"
                  className={cn(
                    'w-full text-start px-2.5 py-2 text-xs leading-snug rounded-t-md',
                    'hover:bg-slate-100/80 dark:hover:bg-slate-800/60',
                  )}
                  onClick={() => onSelectItem(item)}
                >
                  <span
                    className={cn(
                      'flex flex-wrap items-center gap-1.5 font-medium font-sans',
                      KIND_STYLES[item.kind],
                    )}
                  >
                    <span>{title}</span>
                    {item.source === 'ai' ? (
                      <Badge
                        variant="secondary"
                        className="gap-0.5 px-1.5 py-0 text-[0.65rem] font-semibold tracking-wide"
                        title={
                          item.aiMode
                            ? formatMarkdownAiMenuMode(item.aiMode)
                            : 'AI'
                        }
                      >
                        <Sparkles className="h-2.5 w-2.5" />
                        AI
                        {item.aiMode ? (
                          <span className="ms-0.5 font-normal text-slate-500 dark:text-slate-400">
                            · {formatMarkdownAiMenuMode(item.aiMode)}
                          </span>
                        ) : null}
                      </Badge>
                    ) : null}
                  </span>
                  <span className="mt-0.5 block text-slate-600 dark:text-slate-400 font-mono break-all line-clamp-3">
                    {item.summary}
                  </span>
                </button>
                <div className="flex items-center gap-1.5 px-2.5 pb-2.5">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="h-7 flex-1 gap-1 text-green-700 dark:text-green-400 border-green-200 dark:border-green-800"
                    onClick={(e) => {
                      e.stopPropagation();
                      onAcceptItem(item);
                    }}
                  >
                    <Check className="h-3.5 w-3.5" />
                    {acceptLabel}
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="h-7 flex-1 gap-1 text-red-700 dark:text-red-400 border-red-200 dark:border-red-800"
                    onClick={(e) => {
                      e.stopPropagation();
                      onRejectItem(item);
                    }}
                  >
                    <X className="h-3.5 w-3.5" />
                    {rejectLabel}
                  </Button>
                </div>
              </li>
            );
          })}
        </ul>
      </div>
    </nav>
  );
}

MarkdownDiffApprovalNavigation.displayName = 'MarkdownDiffApprovalNavigation';
