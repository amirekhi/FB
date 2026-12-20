'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTheme } from 'next-themes';
import { InfographicFitViewport } from '@/gradian-ui/data-display/markdown/components/markdown-elements/InfographicFitViewport';
import { applyPresentationInfographicTheme } from '@/gradian-ui/data-display/markdown/utils/infographic/infographic-theme';
import { cn } from '@/lib/utils';
import { usePresentationSliderContext } from '../../contexts/PresentationSliderContext';
import { SlideShell } from '../SlideShell';
import { psTypography } from '../../utils/deck-theme';
import { PresentationZoomResetButton } from '../PresentationZoomResetButton';
import type { PresentationInfographicSlide } from '../../types/presentation-deck.types';

export function InfographicSlide({
  slide,
  slideIndex,
}: {
  slide: PresentationInfographicSlide;
  slideIndex: number;
}) {
  const syntax = slide.textSyntax?.trim() ?? '';
  const hostRef = useRef<HTMLDivElement>(null);
  const [userZoom, setUserZoom] = useState(100);
  const [viewResetToken, setViewResetToken] = useState(0);
  const { deck } = usePresentationSliderContext();
  const { resolvedTheme } = useTheme();
  const isDark = resolvedTheme === 'dark';
  const brandColors = deck.deck.theme?.brandColors;

  const themedSyntax = useMemo(
    () => (syntax ? applyPresentationInfographicTheme(syntax, isDark, brandColors) : ''),
    [syntax, isDark, brandColors],
  );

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
      {themedSyntax ? (
        <div className="relative mt-2 flex min-h-0 flex-1 flex-col overflow-hidden">
          <InfographicFitViewport
            syntax={themedSyntax}
            height="fill"
            hostRef={hostRef}
            userZoom={userZoom}
            onUserZoomChange={setUserZoom}
            viewResetToken={viewResetToken}
            interactive
            syntaxPreThemed
            className="px-0 py-0"
          />
          <PresentationZoomResetButton onReset={handleReset} />
        </div>
      ) : (
        <p className="mt-4 px-[var(--ps-shell-padding,0.75rem)] text-sm text-slate-500 dark:text-slate-400">
          No infographic syntax provided.
        </p>
      )}
    </SlideShell>
  );
}
