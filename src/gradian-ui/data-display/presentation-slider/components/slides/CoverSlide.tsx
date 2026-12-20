'use client';

import React from 'react';
import { cn } from '@/lib/utils';
import { SlideShell } from '../SlideShell';
import { psTypography } from '../../utils/deck-theme';
import type { PresentationCoverSlide } from '../../types/presentation-deck.types';

export function CoverSlide({ slide, slideIndex }: { slide: PresentationCoverSlide; slideIndex: number }) {
  const visual = slide.visual?.type === 'image' ? slide.visual : undefined;

  return (
    <SlideShell slideIndex={slideIndex} contentClassName="relative justify-center text-center">
      {visual ? (
        <div
          className="pointer-events-none absolute inset-0 -z-10 rounded-xl opacity-25 md:rounded-2xl"
          style={{
            backgroundImage: visual.url
              ? `url(${visual.url})`
              : 'linear-gradient(135deg, var(--ps-gradient-from), var(--ps-accent))',
            backgroundSize: 'cover',
            backgroundPosition: 'center',
          }}
          aria-hidden
        />
      ) : null}
      <h1 className={psTypography.display}>{slide.title}</h1>
      {slide.summary ? (
        <p className={cn('mx-auto mt-4 max-w-2xl', psTypography.body)}>{slide.summary}</p>
      ) : null}
    </SlideShell>
  );
}
