'use client';

import React from 'react';
import { cn } from '@/lib/utils';
import { SlideShell } from '../SlideShell';
import { psTypography, psInsightSurfaceClass } from '../../utils/deck-theme';
import type { PresentationTableSlide } from '../../types/presentation-deck.types';
import { usePresentationSliderContext } from '../../contexts/PresentationSliderContext';

export function TableSlide({ slide, slideIndex }: { slide: PresentationTableSlide; slideIndex: number }) {
  const table = slide.table;
  const { isMaximized } = usePresentationSliderContext();
  const bodyType = isMaximized ? psTypography.focusBody : psTypography.body;

  return (
    <SlideShell slideIndex={slideIndex} textFocus>
      <h2 className={isMaximized ? psTypography.focusTitle : psTypography.title}>{slide.title}</h2>
      {slide.summary ? <p className={cn('mt-2', bodyType)}>{slide.summary}</p> : null}
      {table ? (
        <div className="mt-4 max-w-full overflow-x-auto overscroll-x-contain rounded-lg border border-white/25 bg-white/8 dark:border-white/15 dark:bg-black/20">
          <table className={cn('w-full min-w-0 text-left sm:min-w-[360px]', isMaximized ? '[font-size:var(--ps-font-focus-body)]' : psTypography.table)}>
            <thead>
              <tr className="border-b border-white/20 bg-white/10 dark:border-white/15 dark:bg-black/25">
                {table.columns.map((col) => (
                  <th key={col} className={cn('px-3 py-2', psTypography.tableHead)}>
                    {col}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {table.rows.map((row, ri) => (
                <tr key={ri} className="border-b border-white/10 dark:border-white/8">
                  {row.map((cell, ci) => (
                    <td key={ci} className={cn('px-3 py-2', psTypography.tableCell)}>
                      {cell}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
      {slide.insight ? (
        <div className={cn('mt-4', psInsightSurfaceClass)}>
          <p className={cn(psTypography.insightLabel, 'mb-1.5')}>Insight</p>
          <p className={isMaximized ? psTypography.focusBody : psTypography.insight}>{slide.insight}</p>
        </div>
      ) : null}
    </SlideShell>
  );
}
