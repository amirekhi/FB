'use client';

import React, { useState } from 'react';
import { Info, LayoutGrid, Maximize2, Minimize2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { cn } from '@/lib/utils';
import { Logo } from '@/gradian-ui/layout/logo/components/Logo';
import { usePresentationSliderContext } from '../contexts/PresentationSliderContext';
import {
  isSeamlessCardStyle,
  psToolbarButtonClass,
  psToolbarButtonSeamlessClass,
  psToolbarChromeClass,
  psToolbarChromeMaximizedClass,
  psToolbarChromeSeamlessClass,
  psToolbarChromeSeamlessMaximizedClass,
  psToolbarControlsSeamlessClass,
  psToolbarMetaClass,
  psToolbarMetaSeamlessClass,
  psToolbarSubtitleClass,
  psToolbarSubtitleSeamlessClass,
  psToolbarTitleClass,
  psToolbarTitleSeamlessClass,
} from '../utils/deck-theme';

export function PresentationSliderToolbar({ allowFullscreen = true }: { allowFullscreen?: boolean }) {
  const {
    deck,
    activeIndex,
    setIsMaximized,
    requestExitMaximized,
    isMaximized,
    pageNavigationOpen,
    setPageNavigationOpen,
  } = usePresentationSliderContext();
  const [infoOpen, setInfoOpen] = useState(false);
  const slideCount = deck.slides.length;
  const meta = deck.deck;
  const seamless = isSeamlessCardStyle(meta.theme);
  const showHeaderLogo = seamless;
  const progress = slideCount > 0 ? ((activeIndex + 1) / slideCount) * 100 : 0;

  const chromeClass = seamless
    ? isMaximized
      ? psToolbarChromeSeamlessMaximizedClass
      : psToolbarChromeSeamlessClass
    : isMaximized
      ? psToolbarChromeMaximizedClass
      : psToolbarChromeClass;

  const titleClass = seamless ? psToolbarTitleSeamlessClass : psToolbarTitleClass;
  const subtitleClass = seamless ? psToolbarSubtitleSeamlessClass : psToolbarSubtitleClass;
  const metaClass = seamless ? psToolbarMetaSeamlessClass : psToolbarMetaClass;
  const buttonClass = seamless ? psToolbarButtonSeamlessClass : psToolbarButtonClass;

  return (
    <div
      className={cn(
        'relative overflow-hidden',
        chromeClass,
        isMaximized ? 'px-2.5 py-2 sm:px-3.5 sm:py-2.5' : 'px-3 py-2.5',
      )}
    >
      <div
        className={cn(
          'pointer-events-none absolute inset-x-0 top-0 h-px',
          seamless
            ? 'bg-gradient-to-r from-transparent via-slate-300/80 to-transparent dark:via-white/20'
            : 'bg-gradient-to-r from-transparent via-[var(--ps-accent)]/70 to-transparent',
        )}
        aria-hidden
      />

      <div className="flex items-center justify-between gap-3">
        <div className="flex min-w-0 flex-1 items-center gap-3">
          {showHeaderLogo ? (
            <div className="flex shrink-0 items-center px-0.5 py-0.5">
              <Logo
                variant="auto"
                width={108}
                height={32}
                className="shrink-0 opacity-95"
                alt="Gradian"
              />
            </div>
          ) : null}

          {showHeaderLogo ? (
            <span
              className={cn(
                'hidden h-7 w-px shrink-0 sm:block',
                seamless
                  ? 'bg-slate-200 dark:bg-white/12'
                  : 'bg-[var(--ps-toolbar-border)]',
              )}
              aria-hidden
            />
          ) : null}

          <div className="min-w-0 flex-1">
            <p
              className={cn(
                titleClass,
                isMaximized
                  ? 'text-base leading-tight sm:text-lg'
                  : 'text-sm leading-tight',
              )}
            >
              {meta.title}
            </p>
            {meta.subtitle ? (
              <p className={cn(subtitleClass, 'mt-0.5 line-clamp-1 text-[11px] sm:text-xs')}>
                {meta.subtitle}
              </p>
            ) : null}
          </div>
        </div>

        <div
          className={cn(
            seamless
              ? psToolbarControlsSeamlessClass
              : cn(
                  'flex shrink-0 items-center gap-0.5 rounded-xl border border-[var(--ps-toolbar-border)]',
                  'bg-[var(--ps-text-primary)]/[0.05] p-0.5 backdrop-blur-sm',
                ),
          )}
        >
          <span
            className={cn(
              'mx-1.5 hidden tabular-nums text-[11px] font-medium sm:inline',
              metaClass,
            )}
          >
            {activeIndex + 1}
            <span className="mx-0.5 opacity-45">/</span>
            {slideCount}
          </span>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className={cn(
              buttonClass,
              'h-8 w-8 rounded-full',
              pageNavigationOpen &&
                (seamless
                  ? 'bg-slate-900/8 text-slate-900 dark:bg-white/15 dark:text-white'
                  : 'bg-[var(--ps-accent)]/20 text-[var(--ps-accent)]'),
            )}
            onClick={() => setPageNavigationOpen(!pageNavigationOpen)}
            aria-label={pageNavigationOpen ? 'Hide slide navigator' : 'Show slide navigator'}
            aria-pressed={pageNavigationOpen}
          >
            <LayoutGrid className="h-4 w-4" />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className={cn(buttonClass, 'h-8 w-8 rounded-full')}
            onClick={() => setInfoOpen(true)}
            aria-label="Presentation details"
          >
            <Info className="h-4 w-4" />
          </Button>
          {allowFullscreen ? (
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className={cn(buttonClass, 'h-8 w-8 rounded-full')}
              onClick={() => setIsMaximized(true)}
              aria-label="Maximize presentation"
            >
              <Maximize2 className="h-4 w-4" />
            </Button>
          ) : (
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className={cn(buttonClass, 'h-8 w-8 rounded-full')}
              onClick={() => requestExitMaximized()}
              aria-label="Close fullscreen presentation"
            >
              <Minimize2 className="h-4 w-4" />
            </Button>
          )}
        </div>
      </div>

      <div
        className={cn(
          'mt-2 h-0.5 overflow-hidden rounded-full',
          seamless ? 'bg-slate-900/8 dark:bg-white/10' : 'bg-[var(--ps-text-primary)]/10',
        )}
        role="progressbar"
        aria-valuenow={activeIndex + 1}
        aria-valuemin={1}
        aria-valuemax={slideCount}
        aria-label="Slide progress"
      >
        <div
          className={cn(
            'h-full rounded-full transition-[width] duration-300 ease-out',
            seamless
              ? 'bg-gradient-to-r from-slate-700 to-sky-500 dark:from-sky-400 dark:to-cyan-300'
              : 'bg-gradient-to-r from-[var(--ps-accent)] to-[var(--ps-surface)]',
          )}
          style={{ width: `${progress}%` }}
        />
      </div>

      <Dialog open={infoOpen} onOpenChange={setInfoOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>{meta.title}</DialogTitle>
          </DialogHeader>
          <dl className="space-y-2 text-sm">
            {meta.subtitle ? (
              <>
                <dt className="font-medium text-slate-500 dark:text-slate-400">Subtitle</dt>
                <dd className="text-slate-800 dark:text-slate-200">{meta.subtitle}</dd>
              </>
            ) : null}
            {meta.audience ? (
              <>
                <dt className="font-medium text-slate-500 dark:text-slate-400">Audience</dt>
                <dd className="text-slate-800 dark:text-slate-200">{meta.audience}</dd>
              </>
            ) : null}
            {meta.tone ? (
              <>
                <dt className="font-medium text-slate-500 dark:text-slate-400">Tone</dt>
                <dd className="text-slate-800 dark:text-slate-200">{meta.tone}</dd>
              </>
            ) : null}
            <dt className="font-medium text-slate-500 dark:text-slate-400">Slides</dt>
            <dd className="text-slate-800 dark:text-slate-200">{slideCount}</dd>
          </dl>
        </DialogContent>
      </Dialog>
    </div>
  );
}
