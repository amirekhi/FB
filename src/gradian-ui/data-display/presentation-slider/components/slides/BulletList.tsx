'use client';

import React from 'react';
import { cn } from '@/lib/utils';
import { psTypography } from '../../utils/deck-theme';
import type { PresentationBulletItem } from '../../types/presentation-deck.types';

export function BulletList({
  bullets,
  className,
  textFocus = false,
}: {
  bullets: string[] | PresentationBulletItem[];
  className?: string;
  textFocus?: boolean;
}) {
  const bulletClass = textFocus ? psTypography.focusBullet : psTypography.bullet;
  const detailClass = textFocus ? psTypography.focusBulletDetail : psTypography.bulletDetail;

  return (
    <ul className={cn('space-y-[var(--ps-content-gap,0.5rem)]', bulletClass, className)}>
      {bullets.map((item, i) => {
        if (typeof item === 'string') {
          return (
            <li key={i} className="flex gap-2">
              <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--ps-accent)]" />
              <span>{item}</span>
            </li>
          );
        }
        return (
          <li key={i} className="space-y-0.5">
            <p className="font-medium flex gap-2">
              <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--ps-accent)]" />
              {item.label}
            </p>
            {item.detail ? (
              <p className={cn('ps-3.5', detailClass)}>{item.detail}</p>
            ) : null}
          </li>
        );
      })}
    </ul>
  );
}
