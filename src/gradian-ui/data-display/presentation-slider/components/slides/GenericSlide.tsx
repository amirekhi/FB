'use client';

import React from 'react';
import { cn } from '@/lib/utils';
import { SlideShell } from '../SlideShell';
import { psTypography } from '../../utils/deck-theme';
import { BulletList } from './BulletList';
import type { PresentationContentSlide, PresentationSlide } from '../../types/presentation-deck.types';
import { usePresentationSliderContext } from '../../contexts/PresentationSliderContext';

export function GenericSlide({ slide, slideIndex }: { slide: PresentationSlide; slideIndex: number }) {
  const content = slide as PresentationContentSlide;
  const bullets = content.bullets;
  const { isMaximized } = usePresentationSliderContext();

  return (
    <SlideShell slideIndex={slideIndex} textFocus>
      {slide.title ? (
        <h2 className={isMaximized ? psTypography.focusTitle : psTypography.title}>{slide.title}</h2>
      ) : null}
      {content.body ? (
        <p className={cn('mt-2', isMaximized ? psTypography.focusBody : psTypography.body)}>{content.body}</p>
      ) : null}
      {bullets?.length ? (
        <div className="mt-2">
          <BulletList bullets={bullets} textFocus={isMaximized} />
        </div>
      ) : null}
      <pre className="mt-4 hidden text-xs text-slate-500">{JSON.stringify(slide, null, 2)}</pre>
    </SlideShell>
  );
}
