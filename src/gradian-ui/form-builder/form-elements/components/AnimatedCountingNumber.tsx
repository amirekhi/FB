// AnimatedCountingNumber Component
'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { motion, AnimatePresence, useMotionValueEvent } from 'framer-motion';
import { useSpring, useTransform, SpringOptions } from 'framer-motion';
import { cn, formatCurrency, formatNumber } from '@/gradian-ui/shared/utils';

export type AnimatedCountingNumberFormat = 'number' | 'currency' | 'percentage' | 'decimal';

export type AnimatedCountingNumberProps = {
  value: number;
  className?: string;
  precision?: number;
  format?: AnimatedCountingNumberFormat;
  unit?: string;
  springOptions?: SpringOptions;
  /** When false, the displayed value snaps to `value` with no spring. Default true. */
  animate?: boolean;
  /** Target settle time in ms; forwarded as spring `duration` (seconds) when set. */
  durationMs?: number;
};

const getFormattedString = (val: number, format: AnimatedCountingNumberFormat, precision: number): string => {
  const safePrecision = Number.isFinite(precision) ? Math.max(0, Math.trunc(precision)) : 0;
  switch (format) {
    case 'currency':
      return formatCurrency(val);
    case 'percentage':
      return `${val.toFixed(safePrecision)}%`;
    case 'decimal':
      return val.toFixed(safePrecision);
    default: {
      const displayVal = safePrecision === 0 ? Math.round(val) : val;
      return formatNumber(displayVal, {
        minimumFractionDigits: safePrecision,
        maximumFractionDigits: safePrecision,
      });
    }
  }
};

/**
 * A lightweight animated number display (count-up) for dashboards/KPIs.
 * It intentionally does NOT open any calculator UI (unlike `NumberInputAnimated`).
 */
export const AnimatedCountingNumber: React.FC<AnimatedCountingNumberProps> = ({
  value,
  className,
  precision = 0,
  format = 'number',
  unit,
  springOptions,
  animate = true,
  durationMs,
}) => {
  const springConfig = useMemo<SpringOptions>(() => {
    const durationSec =
      durationMs != null && durationMs > 0
        ? Math.min(Math.max(durationMs / 1000, 0.05), 8)
        : undefined;
    const base: SpringOptions =
      durationSec != null
        ? { duration: durationSec, bounce: 0 }
        : { stiffness: 240, damping: 26, mass: 0.6 };
    return { ...base, ...springOptions };
  }, [durationMs, springOptions]);

  const spring = useSpring(value, springConfig);

  useEffect(() => {
    if (!animate) {
      spring.jump(value);
    } else {
      spring.set(value);
    }
  }, [value, animate, spring]);

  const display = useTransform(spring, (current) => {
    const next = Number.isFinite(current) ? current : 0;
    return getFormattedString(next, format, precision);
  });

  const [displayText, setDisplayText] = useState<string>(() => getFormattedString(value, format, precision));

  useMotionValueEvent(display, 'change', (latest) => {
    setDisplayText(latest);
  });

  return (
    <AnimatePresence mode="popLayout" initial={false}>
      <motion.span
        key={`${value}-${format}-${precision}`}
        className={cn('tabular-nums', className)}
        initial={{ y: -8, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        exit={{ y: 8, opacity: 0 }}
        transition={{ duration: 0.15, ease: 'easeOut' }}
      >
        {displayText}
        {unit ? <span className="ml-1 tabular-nums">{unit}</span> : null}
      </motion.span>
    </AnimatePresence>
  );
};

