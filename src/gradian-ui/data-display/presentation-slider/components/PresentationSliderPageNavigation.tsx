'use client';

import React, { useEffect, useRef } from 'react';
import { cn } from '@/lib/utils';
import { usePresentationSliderContext } from '../contexts/PresentationSliderContext';
import { SlideThumbnailPreview } from './SlideThumbnailPreview';

export function PresentationSliderPageNavigation() {
  const { deck, activeIndex, goToSlide, isMaximized } = usePresentationSliderContext();
  const activeThumbRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    const el = activeThumbRef.current;
    if (!el) return;
    el.scrollIntoView({
      behavior: 'smooth',
      inline: 'center',
      block: 'nearest',
    });
  }, [activeIndex]);

  return (
    <nav
      className={cn(
        'flex max-w-full gap-2.5 overflow-x-auto overscroll-x-contain px-0.5 py-1.5 snap-x snap-mandatory',
        '[-ms-overflow-style:none] [scrollbar-width:thin]',
        isMaximized && 'gap-3 py-2',
      )}
      aria-label="Slide thumbnails"
    >
      {deck.slides.map((slide, index) => {
        const isActive = index === activeIndex;
        const label = slide.caption || slide.title || `Slide ${index + 1}`;
        const iconName = typeof slide.icon === 'string' ? slide.icon.trim() : '';
        return (
          <button
            key={slide.id}
            ref={isActive ? activeThumbRef : undefined}
            type="button"
            onClick={() => goToSlide(index)}
            aria-current={isActive ? 'true' : undefined}
            aria-label={`${index + 1}. ${label}`}
            className={cn(
              'group relative w-[112px] shrink-0 snap-start overflow-hidden rounded-xl border text-start transition-all duration-200 sm:w-[128px]',
              'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ps-accent)] focus-visible:ring-offset-2 focus-visible:ring-offset-transparent',
              isActive
                ? 'z-[1] -translate-y-0.5 border-[var(--ps-accent)] bg-[var(--ps-accent)]/12 shadow-md'
                : cn(
                    'border-slate-300/60 bg-white/70 opacity-80 hover:-translate-y-0.5 hover:border-[var(--ps-accent)]/45 hover:bg-white hover:opacity-100',
                    'dark:border-white/10 dark:bg-black/25 dark:hover:bg-black/40',
                    isMaximized && 'border-slate-300/70 bg-slate-100/70 dark:border-white/12 dark:bg-black/20',
                  ),
            )}
          >
            <div className="p-1.5 pb-0">
              <SlideThumbnailPreview
                slide={slide}
                index={index}
                isActive={isActive}
                iconName={iconName || undefined}
              />
            </div>
            <span
              className={cn(
                'mt-1 block truncate px-2 pb-2 text-[11px] font-semibold leading-tight',
                isActive ? 'text-slate-950 dark:text-white' : 'text-slate-700 dark:text-white/80',
              )}
            >
              {label}
            </span>
            {isActive ? (
              <span
                className="absolute inset-x-3 bottom-0 h-0.5 rounded-full bg-[var(--ps-accent)]"
                aria-hidden
              />
            ) : null}
          </button>
        );
      })}
    </nav>
  );
}
