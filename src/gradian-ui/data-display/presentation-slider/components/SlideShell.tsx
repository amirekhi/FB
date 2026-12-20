'use client';

import React from 'react';
import { motion } from 'framer-motion';
import { cn } from '@/lib/utils';
import { useReducedWebpageMotion } from '@/gradian-ui/layout/intro/hooks/useReducedWebpageMotion';
import { usePresentationSliderContext } from '../contexts/PresentationSliderContext';
import { glassCardClass, logoPositionClass, slideBackgroundClass, isSeamlessCardStyle, SEAMLESS_PRESENTATION_SURFACE_CLASS } from '../utils/deck-theme';

export interface SlideShellProps {
  slideIndex: number;
  children: React.ReactNode;
  className?: string;
  contentClassName?: string;
  /** Remove glass card border/background so diagram content shows through the deck gradient. */
  transparentChrome?: boolean;
  /** Boost typography in fullscreen for text-heavy slides without images. */
  textFocus?: boolean;
  /** Clip content to the slide frame (no inner scroll). */
  clipOverflow?: boolean;
}

export function SlideShell({
  slideIndex,
  children,
  className,
  contentClassName,
  transparentChrome = false,
  textFocus = false,
  clipOverflow = false,
}: SlideShellProps) {
  const reducedMotion = useReducedWebpageMotion();
  const { deck, fillsHeight } = usePresentationSliderContext();
  const theme = deck.deck.theme;
  const logoUrl = theme?.logoUrl?.trim() || '/logo/Gradian-logo-white.png';
  const logoPosition = theme?.logoPosition ?? 'bottom-right';
  const seamless = transparentChrome || isSeamlessCardStyle(theme);
  // Dashboard seamless decks show the brand in the toolbar instead of on-slide chrome.
  const showLogo = Boolean(logoUrl) && logoPosition !== 'none' && !seamless;

  const shellClassName = cn(
    'relative z-10 flex min-h-0 min-w-0 flex-1 flex-col text-[var(--ps-text-primary)]',
    clipOverflow
      ? 'overflow-hidden'
      : fillsHeight
        ? 'overflow-y-auto overflow-x-hidden [scrollbar-width:thin]'
        : 'overflow-auto',
    seamless
      ? 'border-0 bg-transparent shadow-none backdrop-blur-none'
      : glassCardClass(theme),
    contentClassName,
  );

  const shellStyle = seamless
    ? { margin: 0, padding: 0, borderRadius: 0 }
    : {
        margin: 'var(--ps-shell-padding, 0.75rem)',
        padding: 'var(--ps-shell-padding, 0.75rem)',
        borderRadius: 'var(--ps-inner-roundness, 12px)',
      };

  return (
    <div
      className={cn(
        'relative flex h-full w-full max-w-full flex-col overflow-hidden rounded-xl',
        fillsHeight ? 'min-h-0' : 'min-h-[280px] md:min-h-[420px]',
        seamless ? SEAMLESS_PRESENTATION_SURFACE_CLASS : slideBackgroundClass(theme, slideIndex),
        className
      )}
      style={{ borderRadius: 'var(--ps-card-roundness, 0.75rem)' }}
    >
      {showLogo ? (
        <img
          src={logoUrl}
          alt=""
          className={cn(
            'pointer-events-none absolute z-20 h-5 w-auto max-w-[72px] object-contain opacity-90 sm:h-6 sm:max-w-[96px] md:h-10 md:max-w-[160px]',
            logoPositionClass(logoPosition)
          )}
        />
      ) : null}
      {reducedMotion ? (
        <div className={shellClassName} style={shellStyle}>
          <div
            className={cn(
              fillsHeight && 'flex min-h-0 flex-1 flex-col',
              textFocus && 'text-[1.05em] leading-relaxed md:text-[1.08em]',
            )}
          >
            {children}
          </div>
        </div>
      ) : (
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35 }}
          className={shellClassName}
          style={shellStyle}
        >
          <div
            className={cn(
              fillsHeight && 'flex min-h-0 flex-1 flex-col',
              textFocus && 'text-[1.05em] leading-relaxed md:text-[1.08em]',
            )}
          >
            {children}
          </div>
        </motion.div>
      )}
      <span
        className={cn(
          'pointer-events-none absolute bottom-3 left-1/2 z-30 -translate-x-1/2 select-none',
          'inline-flex items-center rounded-full border border-white/25 bg-black/55 px-3 py-1',
          'text-[11px] font-semibold tabular-nums tracking-[0.2em] text-white',
          'backdrop-blur-sm sm:bottom-4 sm:px-3.5 sm:text-xs md:bottom-5',
          'shadow-[0_2px_12px_rgba(0,0,0,0.45),0_0_0_1px_rgba(0,0,0,0.2)]',
        )}
        aria-hidden
      >
        {slideIndex + 1}
      </span>
    </div>
  );
}
