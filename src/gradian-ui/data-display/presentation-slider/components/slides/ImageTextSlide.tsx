'use client';

import React from 'react';
import { cn } from '@/lib/utils';
import { SlideShell } from '../SlideShell';
import { usePresentationSliderContext } from '../../contexts/PresentationSliderContext';
import { psTypography } from '../../utils/deck-theme';
import { BulletList } from './BulletList';
import type { PresentationImageTextSlide } from '../../types/presentation-deck.types';

export function ImageTextSlide({ slide, slideIndex }: { slide: PresentationImageTextSlide; slideIndex: number }) {
  const { fillsHeight } = usePresentationSliderContext();
  const url = slide.visual?.url;

  return (
    <SlideShell slideIndex={slideIndex}>
      <div
        className={cn(
          'grid min-h-0 flex-1 grid-cols-1 gap-[var(--ps-content-gap,0.5rem)] md:grid-cols-2 md:items-stretch',
          fillsHeight && 'overflow-hidden'
        )}
      >
        <div
          className={cn(
            'flex min-h-0 flex-col',
            fillsHeight && 'overflow-y-auto overflow-x-hidden [scrollbar-width:thin]'
          )}
        >
          <h2 className={psTypography.heading}>{slide.title}</h2>
          {slide.description ? (
            <p className={cn('mt-1', psTypography.body)}>{slide.description}</p>
          ) : null}
          {slide.bullets?.length ? (
            <div className="mt-2 min-h-0">
              <BulletList bullets={slide.bullets} />
            </div>
          ) : null}
        </div>
        <div
          className={cn(
            'flex min-h-0 flex-1 items-center justify-center bg-gradient-to-br from-[var(--ps-gradient-from)]/20 to-[var(--ps-accent)]/30 p-2 md:p-3',
            fillsHeight ? 'min-h-0 max-h-full' : 'min-h-[var(--ps-image-min-h)]'
          )}
          style={{ borderRadius: 'var(--ps-inner-roundness, 12px)' }}
        >
          {url ? (
            <img
              src={url}
              alt={slide.visual?.alt ?? ''}
              className="h-auto max-h-[var(--ps-image-max-h)] w-full max-w-full rounded-lg object-contain"
            />
          ) : (
            <p className={cn('text-center', psTypography.muted)}>Visual placeholder</p>
          )}
        </div>
      </div>
    </SlideShell>
  );
}
