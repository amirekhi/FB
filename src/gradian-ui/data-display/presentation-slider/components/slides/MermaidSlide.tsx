'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { cn } from '@/lib/utils';
import { MarkdownMermaidEmbed } from '@/gradian-ui/data-display/markdown/components/markdown-elements/MarkdownMermaidEmbed';
import { SlideShell } from '../SlideShell';
import { psTypography } from '../../utils/deck-theme';
import { PresentationZoomResetButton } from '../PresentationZoomResetButton';
import type { PresentationMermaidSlide } from '../../types/presentation-deck.types';

export function MermaidSlide({ slide, slideIndex }: { slide: PresentationMermaidSlide; slideIndex: number }) {
  const syntax = slide.textSyntax?.trim() ?? '';
  const [userZoom, setUserZoom] = useState(100);
  const [viewResetToken, setViewResetToken] = useState(0);

  useEffect(() => {
    setUserZoom(100);
    setViewResetToken((t) => t + 1);
  }, [syntax, slideIndex]);

  const handleReset = useCallback(() => {
    setUserZoom(100);
    setViewResetToken((t) => t + 1);
  }, []);

  return (
    <SlideShell
      slideIndex={slideIndex}
      transparentChrome
      contentClassName="flex min-h-0 flex-1 flex-col bg-transparent p-0 shadow-none"
    >
      {slide.title ? (
        <h2 className={cn('shrink-0 px-[var(--ps-shell-padding,0.75rem)] pt-[var(--ps-shell-padding,0.75rem)]', psTypography.title)}>
          {slide.title}
        </h2>
      ) : null}
      {syntax ? (
        <div className="relative mt-2 flex min-h-0 flex-1 flex-col overflow-hidden">
          <MarkdownMermaidEmbed
            diagram={syntax}
            contentOnly
            interactive
            userZoom={userZoom}
            onUserZoomChange={setUserZoom}
            viewResetToken={viewResetToken}
            className="min-h-0 flex-1"
          />
          <PresentationZoomResetButton onReset={handleReset} />
        </div>
      ) : (
        <p className="mt-4 px-[var(--ps-shell-padding,0.75rem)] text-sm text-slate-500 dark:text-slate-400">
          No Mermaid diagram syntax provided.
        </p>
      )}
    </SlideShell>
  );
}
