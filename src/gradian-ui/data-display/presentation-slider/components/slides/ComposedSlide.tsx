'use client';

import React from 'react';
import { cn } from '@/lib/utils';
import { SlideShell } from '../SlideShell';
import { psTypography, psInsightSurfaceClass, psCalloutSurfaceClass } from '../../utils/deck-theme';
import { BulletList } from './BulletList';
import type { PresentationComposedSlide } from '../../types/presentation-deck.types';
import type { PresentationComposedBlock } from '../../types/presentation-deck.types';

function ComposedBlockView({ block }: { block: PresentationComposedBlock }) {
  switch (block.type) {
    case 'heading':
      return block.title ? <h3 className={psTypography.heading}>{block.title}</h3> : null;
    case 'text':
      return block.body ? <p className={cn('mt-2', psTypography.body)}>{block.body}</p> : null;
    case 'bullets':
      return block.bullets?.length ? (
        <div className="mt-2">
          <BulletList bullets={block.bullets} />
        </div>
      ) : null;
    case 'image':
      return block.url ? (
        <div className="mt-3">
          <img
            src={block.url}
            alt={block.alt ?? ''}
            className="max-h-48 w-auto rounded-lg object-contain"
          />
        </div>
      ) : null;
    case 'insight':
      return block.title || block.body ? (
        <div className={cn('mt-3', psInsightSurfaceClass)}>
          {block.title ? <p className={psTypography.insightLabel}>{block.title}</p> : null}
          {block.body ? <p className={cn('mt-1', psTypography.insight)}>{block.body}</p> : null}
        </div>
      ) : null;
    case 'callout':
      return block.callout ? (
        <p className={cn('mt-3 font-semibold', psCalloutSurfaceClass, psTypography.body)}>{block.callout}</p>
      ) : null;
    default:
      return null;
  }
}

export function ComposedSlide({
  slide,
  slideIndex,
}: {
  slide: PresentationComposedSlide;
  slideIndex: number;
}) {
  const blocks = slide.blocks ?? [];

  return (
    <SlideShell slideIndex={slideIndex}>
      {slide.title ? <h2 className={psTypography.title}>{slide.title}</h2> : null}
      <div className="mt-2 space-y-2">
        {blocks.map((block) => (
          <ComposedBlockView key={block.id} block={block} />
        ))}
      </div>
    </SlideShell>
  );
}
