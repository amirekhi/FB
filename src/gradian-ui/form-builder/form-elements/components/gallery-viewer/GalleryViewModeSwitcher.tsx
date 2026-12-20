'use client';

import React from 'react';
import { LayoutGroup, motion } from 'framer-motion';
import { Columns2, LayoutGrid } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { GalleryViewMode } from './gallery-view-mode.types';

export type GalleryViewModeSwitcherProps = {
  mode: GalleryViewMode;
  onChange: (mode: GalleryViewMode) => void;
  className?: string;
};

const OPTIONS: Array<{
  mode: GalleryViewMode;
  label: string;
  icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
}> = [
  { mode: 'expandable', label: 'Strip', icon: Columns2 },
  { mode: 'flat', label: 'Flat', icon: LayoutGrid },
];

/**
 * Icon-only animated switcher: expandable strip vs flat mosaic.
 */
export const GalleryViewModeSwitcher: React.FC<GalleryViewModeSwitcherProps> = ({
  mode,
  onChange,
  className,
}) => {
  return (
    <LayoutGroup id="gallery-view-mode">
      <div
        className={cn(
          'inline-flex items-center gap-0.5 rounded-2xl bg-muted/60 p-1',
          'dark:bg-white/10',
          className,
        )}
        role="group"
        aria-label="Gallery view mode"
      >
        {OPTIONS.map(({ mode: optionMode, label, icon: Icon }) => {
          const active = mode === optionMode;
          return (
            <button
              key={optionMode}
              type="button"
              onClick={() => onChange(optionMode)}
              className={cn(
                'relative inline-flex h-8 w-8 items-center justify-center rounded-xl transition-colors',
                active
                  ? 'text-foreground'
                  : 'text-muted-foreground hover:text-foreground',
              )}
              aria-pressed={active}
              aria-label={`${label} gallery`}
              title={label}
            >
              {active ? (
                <motion.span
                  layoutId="gallery-view-mode-pill"
                  className="absolute inset-0 rounded-xl bg-background shadow-sm dark:bg-white/20"
                  transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                />
              ) : null}
              <Icon className="relative h-3.5 w-3.5" strokeWidth={2} />
            </button>
          );
        })}
      </div>
    </LayoutGroup>
  );
};

GalleryViewModeSwitcher.displayName = 'GalleryViewModeSwitcher';
