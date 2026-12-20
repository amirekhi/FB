'use client';

import * as React from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import clsx from 'clsx';
import { Minus, Plus } from 'lucide-react';
import { Calculator } from '@/gradian-ui/formula-engine';
import { createBeep } from '@/gradian-ui/shared/utils/sound-utils';
import { triggerSelection } from '@/gradian-ui/shared/haptic-utils';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';

export type NumberInputAnimatedProps = {
  value?: number;
  min?: number;
  max?: number;
  /** Increment/decrement step for +/- buttons and calculator snap (default 1). */
  step?: number;
  onChange?: (value: number) => void;
  tooltipText?: string;
  /** When true, plays a short beep on value change (Web Audio). */
  enableBeep?: boolean;
  className?: string;
  /** Center digit column width in `ch` (defaults: min 4.5, max 8). */
  digitMinCh?: number;
  digitMaxCh?: number;
  /**
   * Vertical digit swap animation. Set `duration` to 0 for no motion.
   * Defaults: duration 0.15, y 8px.
   */
  digitMotion?: { duration: number; y: number };
  /** Control density: sm for compact spaces (e.g. calendar calc row). */
  controlSize?: 'sm' | 'md';
};

function snapToStep(value: number, step: number, min: number, max: number): number {
  const s = step > 0 ? step : 1;
  let n = Math.round(value / s) * s;
  n = Math.min(Math.max(n, min), max);
  return n;
}

export const NumberInputAnimated: React.FC<NumberInputAnimatedProps> = ({
  value = 1,
  min = 1,
  max = 999,
  step = 1,
  onChange,
  tooltipText,
  enableBeep = false,
  className,
  digitMinCh,
  digitMaxCh,
  digitMotion,
  controlSize = 'md',
}) => {
  const defaultValue = React.useRef(value);
  const [calculatorOpen, setCalculatorOpen] = React.useState(false);
  const audioContextRef = React.useRef<AudioContext | null>(null);
  const beepRef = React.useRef<(() => void) | null>(null);

  React.useEffect(() => {
    if (enableBeep) {
      beepRef.current = createBeep(audioContextRef);
    } else {
      beepRef.current = null;
    }

    return () => {
      beepRef.current = null;
      if (audioContextRef.current) {
        audioContextRef.current.close().catch(() => {});
        audioContextRef.current = null;
      }
    };
  }, [enableBeep]);

  const handlePointerDown =
    (diff: number) => (event: React.PointerEvent<HTMLButtonElement>) => {
      if (event.pointerType === 'mouse') {
        event.preventDefault();
      }
      const st = step > 0 ? step : 1;
      const raw = value + diff * st;
      const lo = min ?? -Infinity;
      const hi = max ?? Infinity;
      const next = snapToStep(raw, st, lo, hi);
      onChange?.(next);
      triggerSelection();
      if (enableBeep && beepRef.current) {
        beepRef.current();
      }
    };

  const handleCalculatorApply = React.useCallback(
    (result: number) => {
      const s = step > 0 ? step : 1;
      const lo = min ?? -Infinity;
      const hi = max ?? Infinity;
      const next = snapToStep(result, s, lo, hi);
      onChange?.(next);
      setCalculatorOpen(false);
    },
    [onChange, step, min, max]
  );

  const handleOpenCalculator = React.useCallback(() => {
    setCalculatorOpen(true);
  }, []);

  const s = step > 0 ? step : 1;
  const disableDecrement = min != null && value <= min;
  const disableIncrement = max != null && value >= max;

  const digitMinChResolved = digitMinCh ?? 4.5;
  const digitMaxChResolved = digitMaxCh ?? 8;
  const dm = digitMotion ?? { duration: 0.15, y: 8 };
  const isSmall = controlSize === 'sm';
  const buttonSizeClass = isSmall ? 'w-7 h-7' : 'w-9 h-9';
  const iconSizeClass = isSmall ? 'size-3' : 'size-3.5';

  const content = (
    <div
      className={clsx(
        'group inline-flex items-stretch rounded-full text-sm font-semibold bg-slate-100 dark:bg-slate-700 shadow-sm transition-shadow focus-within:ring-2 focus-within:ring-violet-400 dark:focus-within:ring-violet-600',
        className
      )}
    >
      <button
        type="button"
        aria-hidden="true"
        tabIndex={-1}
        className={clsx(
          'flex items-center justify-center rounded-full text-slate-500 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-600 active:scale-90 transition-all disabled:opacity-30',
          buttonSizeClass
        )}
        disabled={disableDecrement}
        onPointerDown={handlePointerDown(-1)}
      >
        <Minus className={iconSizeClass} absoluteStrokeWidth strokeWidth={3.5} />
      </button>
      <div
        className="relative grid cursor-pointer select-none items-center justify-items-center text-center [grid-template-areas:'overlap'] *:[grid-area:overlap]"
        role="button"
        tabIndex={0}
        onClick={(e) => {
          e.preventDefault();
          handleOpenCalculator();
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            handleOpenCalculator();
          }
        }}
        aria-label="Open calculator to enter number"
      >
        <input
          readOnly
          className="min-w-0 w-max bg-transparent py-1 text-center font-[inherit] text-transparent outline-none pointer-events-none select-none"
          style={{
            fontKerning: 'none',
            minWidth: `${digitMinChResolved}ch`,
            maxWidth: `${digitMaxChResolved}ch`,
          }}
          type="number"
          min={min}
          step={s}
          autoComplete="off"
          inputMode="numeric"
          max={max}
          value={value}
          aria-hidden="true"
          tabIndex={-1}
        />
        <div
          className="pointer-events-none flex items-center justify-center font-[inherit] tabular-nums text-slate-800 dark:text-slate-100"
          style={{ fontKerning: 'none' }}
          aria-hidden="true"
        >
          <AnimatePresence mode="popLayout" initial={false}>
            {dm.duration <= 0 ? (
              <span key={value} className="inline-block">
                {value}
              </span>
            ) : (
              <motion.span
                key={value}
                initial={{ y: -dm.y, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                exit={{ y: dm.y, opacity: 0 }}
                transition={{ duration: dm.duration, ease: 'easeOut' }}
                className="inline-block"
              >
                {value}
              </motion.span>
            )}
          </AnimatePresence>
        </div>
      </div>
      {calculatorOpen &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="fixed inset-0 z-9999 flex items-center justify-center bg-black/40 pointer-events-auto"
            style={{ isolation: 'isolate' }}
            onClick={() => setCalculatorOpen(false)}
            role="presentation"
            dir="ltr"
          >
            <div
              className="rounded-lg border border-slate-700 shadow-2xl overflow-hidden pointer-events-auto"
              onClick={(e) => e.stopPropagation()}
              role="dialog"
              aria-modal="true"
              aria-label="Calculator"
            >
              <Calculator
                enableCalculatorInput
                enableSign={false}
                enableParanthesis
                enableHistory={false}
                initialValue={value}
                min={min}
                max={max}
                onApply={handleCalculatorApply}
                onCancel={() => setCalculatorOpen(false)}
              />
            </div>
          </div>,
          document.body
        )}
      <button
        type="button"
        aria-hidden="true"
        tabIndex={-1}
        className={clsx(
          'flex items-center justify-center rounded-full text-slate-500 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-600 active:scale-90 transition-all disabled:opacity-30',
          buttonSizeClass
        )}
        disabled={disableIncrement}
        onPointerDown={handlePointerDown(1)}
      >
        <Plus className={iconSizeClass} absoluteStrokeWidth strokeWidth={3.5} />
      </button>
    </div>
  );

  if (!tooltipText?.trim()) return content;

  return (
    <TooltipProvider delayDuration={200}>
      <Tooltip>
        <TooltipTrigger asChild>
          <span className="inline-flex">{content}</span>
        </TooltipTrigger>
        <TooltipContent>{tooltipText}</TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
};
