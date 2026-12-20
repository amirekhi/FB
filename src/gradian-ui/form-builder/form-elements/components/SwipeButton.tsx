'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AnimatePresence,
  animate,
  motion,
  useMotionValue,
  useMotionValueEvent,
  useReducedMotion,
  useTransform,
} from 'framer-motion';
import { Check, ChevronRight } from 'lucide-react';

import { cn } from '../../../shared/utils';
import { IconRenderer } from '@/gradian-ui/shared/utils/icon-renderer';

export type SwipeButtonVariant = 'default' | 'success' | 'warning' | 'error';

export interface SwipeButtonConfig {
  name?: string;
  label?: string;
  /**
   * Visual variant, typically mapped to intent:
   * - success: positive/confirm, e.g. save
   * - warning: cautionary, e.g. risky change
   * - error: destructive, e.g. delete
   */
  variant?: SwipeButtonVariant;
  /**
   * Lucide icon name for the main action (e.g. "Save", "Trash2").
   * Rendered next to the label text.
   */
  icon?: string;
  /**
   * Optional custom text inside the track.
   * If omitted, the field label will be used by the factory.
   */
  text?: string;
  /**
   * Milliseconds to keep the validated state before auto-reset.
   * Only affects the UI state, not the bound value.
   */
  validationDuration?: number;
}

export interface SwipeButtonProps {
  config?: SwipeButtonConfig;
  value?: boolean | null;
  onChange?: (value: boolean) => void;
  onBlur?: () => void;
  onFocus?: () => void;
  disabled?: boolean;
  required?: boolean;
  className?: string;
}

const VARIANT_COLORS: Record<
  SwipeButtonVariant,
  {
    track: string;
    trackBorder: string;
    fill: string;
    thumb: string;
    thumbShadow: string;
    validated: string;
    label: string;
    hint: string;
  }
> = {
  default: {
    track: 'bg-violet-50/90 dark:bg-violet-950/35',
    trackBorder: 'border-violet-200/80 dark:border-violet-800/70',
    fill: 'bg-violet-500/18 dark:bg-violet-400/14',
    thumb: 'bg-violet-600 text-white dark:bg-violet-500',
    thumbShadow: 'shadow-[0_8px_20px_-8px_rgba(124,58,237,0.55)]',
    validated: 'bg-violet-600 dark:bg-violet-500',
    label: 'text-violet-800/80 dark:text-violet-200/85',
    hint: 'text-violet-400/75 dark:text-violet-300/55',
  },
  success: {
    track: 'bg-emerald-50/90 dark:bg-emerald-950/35',
    trackBorder: 'border-emerald-200/80 dark:border-emerald-800/70',
    fill: 'bg-emerald-500/18 dark:bg-emerald-400/14',
    thumb: 'bg-emerald-600 text-white dark:bg-emerald-500',
    thumbShadow: 'shadow-[0_8px_20px_-8px_rgba(16,185,129,0.55)]',
    validated: 'bg-emerald-600 dark:bg-emerald-500',
    label: 'text-emerald-800/80 dark:text-emerald-200/85',
    hint: 'text-emerald-400/75 dark:text-emerald-300/55',
  },
  warning: {
    track: 'bg-amber-50/90 dark:bg-amber-950/35',
    trackBorder: 'border-amber-200/80 dark:border-amber-800/70',
    fill: 'bg-amber-500/18 dark:bg-amber-400/14',
    thumb: 'bg-amber-500 text-white dark:bg-amber-400 dark:text-amber-950',
    thumbShadow: 'shadow-[0_8px_20px_-8px_rgba(245,158,11,0.5)]',
    validated: 'bg-amber-500 dark:bg-amber-400 dark:text-amber-950',
    label: 'text-amber-900/80 dark:text-amber-200/85',
    hint: 'text-amber-400/75 dark:text-amber-300/55',
  },
  error: {
    track: 'bg-rose-50/90 dark:bg-rose-950/35',
    trackBorder: 'border-rose-200/80 dark:border-rose-800/70',
    fill: 'bg-rose-500/18 dark:bg-rose-400/14',
    thumb: 'bg-rose-600 text-white dark:bg-rose-500',
    thumbShadow: 'shadow-[0_8px_20px_-8px_rgba(225,29,72,0.55)]',
    validated: 'bg-rose-600 dark:bg-rose-500',
    label: 'text-rose-800/80 dark:text-rose-200/85',
    hint: 'text-rose-400/75 dark:text-rose-300/55',
  },
};

const THUMB_SIZE = 36;
const TRACK_PAD = 4;
const CONFIRM_THRESHOLD = 0.88;

const springSnap = { type: 'spring' as const, stiffness: 440, damping: 34, mass: 0.65 };
const springSoft = { type: 'spring' as const, stiffness: 300, damping: 26, mass: 0.75 };

export const SwipeButton: React.FC<SwipeButtonProps> = ({
  config,
  value,
  onChange,
  onBlur,
  onFocus,
  disabled = false,
  required,
  className,
}) => {
  const variant: SwipeButtonVariant = config?.variant ?? 'default';
  const validationDuration = config?.validationDuration ?? 1600;
  const reduceMotion = useReducedMotion();

  const [isValidated, setIsValidated] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [maxSwipe, setMaxSwipe] = useState(0);
  const [progressPct, setProgressPct] = useState(0);

  const containerRef = useRef<HTMLDivElement>(null);
  const dragStartX = useRef(0);
  const dragOrigin = useRef(0);
  const activePointerId = useRef<number | null>(null);
  const confirmedRef = useRef(false);

  const x = useMotionValue(0);
  const progress = useTransform(x, (v) => (maxSwipe > 0 ? Math.min(1, Math.max(0, v / maxSwipe)) : 0));
  const fillWidth = useTransform(progress, (p) => `${p * 100}%`);
  const labelOpacity = useTransform(progress, [0, 0.3, 0.7], [1, 0.5, 0]);
  const labelX = useTransform(progress, [0, 1], [0, 14]);
  const hintOpacity = useTransform(progress, [0, 0.18], [0.9, 0]);

  useMotionValueEvent(progress, 'change', (p) => {
    setProgressPct(Math.round(p * 100));
  });

  const measureMax = useCallback(() => {
    const width = containerRef.current?.offsetWidth ?? 0;
    setMaxSwipe(Math.max(0, width - THUMB_SIZE - TRACK_PAD * 2));
  }, []);

  useEffect(() => {
    measureMax();
    const el = containerRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(() => measureMax());
    ro.observe(el);
    return () => ro.disconnect();
  }, [measureMax, className]);

  useEffect(() => {
    if (!isValidated) return;
    const timer = window.setTimeout(() => {
      setIsValidated(false);
      confirmedRef.current = false;
      x.set(0);
      setProgressPct(0);
      setIsDragging(false);
    }, validationDuration);
    return () => window.clearTimeout(timer);
  }, [isValidated, validationDuration, x]);

  // Keep prop in sync for controlled consumers that set value externally.
  useEffect(() => {
    if (value === true && !isValidated) {
      setIsValidated(true);
      confirmedRef.current = true;
    }
  }, [value, isValidated]);

  const isInteractive = !disabled && !isValidated;

  const completeSwipe = useCallback(() => {
    if (confirmedRef.current) return;
    confirmedRef.current = true;
    setIsValidated(true);
    setIsDragging(false);
    setProgressPct(100);
    if (reduceMotion) {
      x.set(maxSwipe);
    } else {
      animate(x, maxSwipe, springSoft);
    }
    onChange?.(true);
    onBlur?.();
  }, [maxSwipe, onBlur, onChange, reduceMotion, x]);

  const handlePointerDown = (e: React.PointerEvent) => {
    if (!isInteractive) return;
    e.preventDefault();
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    activePointerId.current = e.pointerId;
    dragStartX.current = e.clientX;
    dragOrigin.current = x.get();
    setIsDragging(true);
    onFocus?.();
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (!isInteractive || !isDragging) return;
    if (activePointerId.current != null && e.pointerId !== activePointerId.current) return;
    const delta = e.clientX - dragStartX.current;
    const next = Math.max(0, Math.min(maxSwipe, dragOrigin.current + delta));
    x.set(next);
  };

  const finishPointer = (e: React.PointerEvent) => {
    if (activePointerId.current != null && e.pointerId !== activePointerId.current) return;
    try {
      (e.currentTarget as HTMLElement).releasePointerCapture(e.pointerId);
    } catch {
      // ignore
    }
    activePointerId.current = null;

    if (!isInteractive) return;
    const ratio = maxSwipe > 0 ? x.get() / maxSwipe : 0;
    if (ratio >= CONFIRM_THRESHOLD) {
      completeSwipe();
      return;
    }
    setIsDragging(false);
    if (reduceMotion) {
      x.set(0);
    } else {
      animate(x, 0, springSnap);
    }
  };

  const colors = VARIANT_COLORS[variant];
  const labelText = config?.text ?? config?.label ?? 'Swipe to confirm';
  const ariaLabel = `${labelText}${required ? ' (required)' : ''}`;

  return (
    <div
      ref={containerRef}
      className={cn(
        'relative mx-auto h-12 select-none overflow-hidden rounded-full',
        'w-[min(280px,100%)]',
        'border shadow-[inset_0_1px_0_rgba(255,255,255,0.65)] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.04)]',
        colors.trackBorder,
        colors.track,
        disabled && 'cursor-not-allowed opacity-55',
        className,
      )}
      role="slider"
      aria-label={ariaLabel}
      aria-disabled={disabled}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={isValidated ? 100 : progressPct}
      aria-valuetext={isValidated ? 'Confirmed' : labelText}
      tabIndex={disabled ? -1 : 0}
      onFocus={onFocus}
      onKeyDown={(e) => {
        if (!isInteractive) return;
        if (e.key === 'Enter' || e.key === ' ' || e.key === 'ArrowRight') {
          e.preventDefault();
          completeSwipe();
        }
      }}
    >
      <motion.div
        aria-hidden
        className={cn('absolute inset-y-0 start-0 rounded-full', colors.fill)}
        style={{ width: isValidated ? '100%' : fillWidth }}
      />

      <motion.div
        aria-hidden
        className="pointer-events-none absolute inset-0 rounded-full bg-[radial-gradient(120%_90%_at_0%_50%,rgba(255,255,255,0.4),transparent_58%)]"
        animate={{ opacity: isDragging ? 1 : 0 }}
        transition={{ duration: reduceMotion ? 0 : 0.18 }}
      />

      <motion.div
        className="pointer-events-none absolute inset-0 z-[1] flex items-center justify-center px-12"
        style={
          reduceMotion || isValidated
            ? { opacity: isValidated ? 0 : 1 }
            : { opacity: labelOpacity, x: labelX }
        }
      >
        <span className={cn('inline-flex items-center gap-1.5 text-[13px] font-medium tracking-tight', colors.label)}>
          {config?.icon ? (
            <IconRenderer
              iconName={config.icon}
              className={cn('h-3.5 w-3.5 shrink-0 opacity-80', config.icon === 'Loader2' && 'animate-spin')}
              aria-hidden
            />
          ) : null}
          <span>{labelText}</span>
        </span>
      </motion.div>

      {!isValidated ? (
        <motion.div
          aria-hidden
          className={cn(
            'pointer-events-none absolute end-3 top-1/2 z-[1] flex -translate-y-1/2 items-center',
            colors.hint,
          )}
          style={reduceMotion ? undefined : { opacity: hintOpacity }}
        >
          <motion.span
            className="flex items-center -space-x-1.5"
            animate={reduceMotion || isDragging ? { x: 0 } : { x: [0, 5, 0] }}
            transition={{ duration: 1.55, repeat: Infinity, ease: 'easeInOut' }}
          >
            <ChevronRight className="h-3.5 w-3.5 opacity-35" />
            <ChevronRight className="h-3.5 w-3.5 opacity-65" />
            <ChevronRight className="h-3.5 w-3.5" />
          </motion.span>
        </motion.div>
      ) : null}

      <motion.button
        type="button"
        className={cn(
          'absolute top-1/2 z-[2] flex items-center justify-center rounded-full',
          'touch-none cursor-grab active:cursor-grabbing',
          'focus:outline-none focus-visible:ring-2 focus-visible:ring-white/80 focus-visible:ring-offset-2 focus-visible:ring-offset-transparent',
          colors.thumb,
          colors.thumbShadow,
          isValidated && cn('cursor-default', colors.validated),
        )}
        style={{
          left: TRACK_PAD,
          height: THUMB_SIZE,
          y: '-50%',
          x: isValidated ? 0 : x,
        }}
        animate={
          isValidated
            ? { width: `calc(100% - ${TRACK_PAD * 2}px)`, scale: 1 }
            : isDragging
              ? { width: THUMB_SIZE, scale: 1.07 }
              : { width: THUMB_SIZE, scale: 1 }
        }
        transition={reduceMotion ? { duration: 0 } : springSoft}
        disabled={disabled || isValidated}
        aria-label={isValidated ? 'Confirmed' : ariaLabel}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={finishPointer}
        onPointerCancel={finishPointer}
      >
        <AnimatePresence mode="wait" initial={false}>
          {isValidated ? (
            <motion.span
              key="check"
              initial={reduceMotion ? false : { scale: 0.45, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.85, opacity: 0 }}
              transition={{ type: 'spring', stiffness: 520, damping: 22 }}
              className="flex items-center justify-center gap-1.5"
            >
              <Check className="h-4 w-4" strokeWidth={2.5} aria-hidden />
              <span className="text-xs font-semibold tracking-wide">OK</span>
            </motion.span>
          ) : (
            <motion.span
              key="chevron"
              initial={false}
              animate={reduceMotion || isDragging ? { x: 0 } : { x: [0, 3, 0] }}
              transition={{ duration: 1.35, repeat: Infinity, ease: 'easeInOut' }}
              className="flex items-center justify-center"
            >
              <ChevronRight className="h-4 w-4" strokeWidth={2.5} aria-hidden />
            </motion.span>
          )}
        </AnimatePresence>
      </motion.button>
    </div>
  );
};

SwipeButton.displayName = 'SwipeButton';
