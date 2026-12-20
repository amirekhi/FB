'use client';

import React from 'react';
import { cn } from '@/lib/utils';
import { SlideShell } from '../SlideShell';
import { psTypography, psCalloutSurfaceClass } from '../../utils/deck-theme';
import { BulletList } from './BulletList';
import type { PresentationRecommendationSlide } from '../../types/presentation-deck.types';
import { usePresentationSliderContext } from '../../contexts/PresentationSliderContext';

export function RecommendationSlide({
  slide,
  slideIndex,
}: {
  slide: PresentationRecommendationSlide;
  slideIndex: number;
}) {
  const { isMaximized } = usePresentationSliderContext();

  return (
    <SlideShell slideIndex={slideIndex} textFocus>
      <h2 className={isMaximized ? psTypography.focusTitle : psTypography.title}>{slide.title}</h2>
      {slide.bullets?.length ? (
        <div className="mt-6">
          <BulletList bullets={slide.bullets} textFocus={isMaximized} />
        </div>
      ) : null}
      {slide.callout ? (
        <p
          className={cn(
            'mt-6 font-semibold text-[var(--ps-text-primary)]',
            psCalloutSurfaceClass,
            isMaximized ? psTypography.focusBody : psTypography.body,
          )}
        >
          {slide.callout}
        </p>
      ) : null}
    </SlideShell>
  );
}
