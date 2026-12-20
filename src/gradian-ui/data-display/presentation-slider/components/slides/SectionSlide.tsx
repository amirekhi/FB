'use client';

import React from 'react';
import { cn } from '@/lib/utils';
import { SlideShell } from '../SlideShell';
import { psTypography } from '../../utils/deck-theme';
import { BulletList } from './BulletList';
import type { PresentationSectionSlide } from '../../types/presentation-deck.types';
import { usePresentationSliderContext } from '../../contexts/PresentationSliderContext';

export function SectionSlide({ slide, slideIndex }: { slide: PresentationSectionSlide; slideIndex: number }) {
  const { isMaximized } = usePresentationSliderContext();

  return (
    <SlideShell slideIndex={slideIndex} textFocus>
      {slide.title ? <p className={psTypography.accentLabel}>{slide.title}</p> : null}
      {slide.headline ? (
        <h2 className={cn('mt-1', isMaximized ? psTypography.focusHeading : psTypography.heading)}>
          {slide.headline}
        </h2>
      ) : null}
      {slide.description ? (
        <p className={cn('mt-2', isMaximized ? psTypography.focusBody : psTypography.body)}>{slide.description}</p>
      ) : null}
      {slide.bullets?.length ? (
        <div className="mt-3">
          <BulletList bullets={slide.bullets} textFocus={isMaximized} />
        </div>
      ) : null}
    </SlideShell>
  );
}
