'use client';

import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { cn } from '@/lib/utils';

export interface TimePickerProps {
  /** Controlled HH:mm value. */
  value?: string;
  defaultValue?: string;
  onChange?: (time: string) => void;
  className?: string;
  /**
   * Keep the weapon wheel / orbit always visible (dialog / touch).
   * When false, reveal on hover and hide while the input is focused.
   */
  alwaysOpen?: boolean;
}

/* ---------------------------------------------------------------------- */
/* Time math & formatting                                                 */
/* ---------------------------------------------------------------------- */

const adjustTime = (timeStr: string, minutesToAdd: number): string => {
  if (!timeStr || timeStr.length !== 5) return timeStr;

  const [hours, minutes] = timeStr.split(':').map(Number);
  if (isNaN(hours) || isNaN(minutes)) return timeStr;

  let totalMinutes = hours * 60 + minutes;
  totalMinutes += minutesToAdd;
  totalMinutes = Math.max(0, Math.min(1439, totalMinutes));

  const newHours = Math.floor(totalMinutes / 60)
    .toString()
    .padStart(2, '0');
  const newMinutes = (totalMinutes % 60).toString().padStart(2, '0');

  return `${newHours}:${newMinutes}`;
};

const formatInput = (val: string): string => {
  let clean = val.replace(/[^\d]/g, '');
  if (clean.length > 4) clean = clean.slice(0, 4);

  if (clean.length > 0 && parseInt(clean[0]!, 10) > 2) clean = `0${clean}`;
  if (clean.length > 1 && parseInt(clean.slice(0, 2), 10) > 23) clean = '23';
  if (clean.length > 2 && parseInt(clean[2]!, 10) > 5) {
    clean = `${clean.slice(0, 2)}5${clean.slice(3)}`;
  }

  if (clean.length >= 3) {
    return `${clean.slice(0, 2)}:${clean.slice(2)}`;
  }
  return clean;
};

const formatOnBlur = (val: string): string => {
  let clean = val.replace(/[^\d]/g, '');
  if (clean.length === 0) return '00:00';

  if (clean.length === 1) {
    clean = `0${clean}00`;
  } else if (clean.length === 2) {
    clean = `${clean}00`;
  } else if (clean.length === 3) {
    clean = `${clean}0`;
  }

  let hours = parseInt(clean.slice(0, 2), 10);
  let minutes = parseInt(clean.slice(2, 4), 10);

  if (hours > 23) hours = 23;
  if (minutes > 59) minutes = 59;

  return `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}`;
};

/* ---------------------------------------------------------------------- */
/* SVG geometry                                                           */
/* ---------------------------------------------------------------------- */

const polarToCartesian = (
  centerX: number,
  centerY: number,
  radius: number,
  angleInDegrees: number,
) => {
  const angleInRadians = ((angleInDegrees - 90) * Math.PI) / 180.0;
  return {
    x: centerX + radius * Math.cos(angleInRadians),
    y: centerY + radius * Math.sin(angleInRadians),
  };
};

const describeArc = (
  x: number,
  y: number,
  innerRadius: number,
  outerRadius: number,
  startAngle: number,
  endAngle: number,
) => {
  const startOuter = polarToCartesian(x, y, outerRadius, endAngle);
  const endOuter = polarToCartesian(x, y, outerRadius, startAngle);
  const startInner = polarToCartesian(x, y, innerRadius, endAngle);
  const endInner = polarToCartesian(x, y, innerRadius, startAngle);

  const largeArcFlag = endAngle - startAngle <= 180 ? '0' : '1';

  return [
    'M',
    startOuter.x,
    startOuter.y,
    'A',
    outerRadius,
    outerRadius,
    0,
    largeArcFlag,
    0,
    endOuter.x,
    endOuter.y,
    'L',
    endInner.x,
    endInner.y,
    'A',
    innerRadius,
    innerRadius,
    0,
    largeArcFlag,
    1,
    startInner.x,
    startInner.y,
    'Z',
  ].join(' ');
};

type WedgeSide = 'pos' | 'neg';

interface Wedge {
  label: string;
  val: number;
  start: number;
  end: number;
  side: WedgeSide;
}

interface OrbitNode {
  label: string;
  val: number;
  angle: number;
  side: WedgeSide;
}

const WEDGES: Wedge[] = [
  { label: '+15m', val: 15, start: 0, end: 45, side: 'pos' },
  { label: '+30m', val: 30, start: 45, end: 90, side: 'pos' },
  { label: '+1h', val: 60, start: 90, end: 135, side: 'pos' },
  { label: '+2h', val: 120, start: 135, end: 180, side: 'pos' },
  { label: '-2h', val: -120, start: 180, end: 225, side: 'neg' },
  { label: '-1h', val: -60, start: 225, end: 270, side: 'neg' },
  { label: '-30m', val: -30, start: 270, end: 315, side: 'neg' },
  { label: '-15m', val: -15, start: 315, end: 360, side: 'neg' },
];

const ORBIT_NODES: OrbitNode[] = [
  { label: '+15m', val: 15, angle: 25, side: 'pos' },
  { label: '+30m', val: 30, angle: 68, side: 'pos' },
  { label: '+1h', val: 60, angle: 112, side: 'pos' },
  { label: '+2h', val: 120, angle: 155, side: 'pos' },
  { label: '-2h', val: -120, angle: 205, side: 'neg' },
  { label: '-1h', val: -60, angle: 248, side: 'neg' },
  { label: '-30m', val: -30, angle: 292, side: 'neg' },
  { label: '-15m', val: -15, angle: 335, side: 'neg' },
];

const SVG_SIZE = 360;
const CENTER = SVG_SIZE / 2;
const INNER_RADIUS = 90;
const OUTER_RADIUS = 160;
const ORBIT_RADIUS = 125;

function useRadialTimeState({
  value,
  defaultValue,
  onChange,
}: Pick<TimePickerProps, 'value' | 'defaultValue' | 'onChange'>) {
  const [time, setTime] = useState(value ?? defaultValue ?? '09:00');

  useEffect(() => {
    if (value != null && value !== time) {
      setTime(value);
    }
    // Sync controlled value only.
     
  }, [value]);

  const commit = (next: string) => {
    setTime(next);
    onChange?.(next);
  };

  const handleAdjust = (mins: number) => {
    commit(adjustTime(formatOnBlur(time), mins));
  };

  return { time, setTime: commit, handleAdjust, formatInput, formatOnBlur };
}

/* ---------------------------------------------------------------------- */
/* Variant A: Weapon Wheel                                                */
/* ---------------------------------------------------------------------- */

export const TimeWheelPicker: React.FC<TimePickerProps> = ({
  value,
  defaultValue = '09:00',
  onChange,
  className,
  alwaysOpen = false,
}) => {
  const { time, setTime, handleAdjust } = useRadialTimeState({
    value,
    defaultValue,
    onChange,
  });
  const [isHovered, setIsHovered] = useState(false);
  const [isFocused, setIsFocused] = useState(false);

  const showMenu = alwaysOpen || (isHovered && !isFocused);

  return (
    <div
      className={cn(
        'relative flex h-[360px] w-[360px] items-center justify-center transition-all duration-300',
        showMenu ? 'z-50' : 'z-10',
        className,
      )}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
    >
      <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center">
        <AnimatePresence>
          {showMenu ? (
            <motion.svg
              initial={{ opacity: 0, scale: 0.8, rotate: -15 }}
              animate={{ opacity: 1, scale: 1, rotate: 0 }}
              exit={{ opacity: 0, scale: 0.8, rotate: 15 }}
              transition={{ type: 'spring' as const, stiffness: 400, damping: 25 }}
              width={SVG_SIZE}
              height={SVG_SIZE}
              className="drop-shadow-[0_12px_28px_rgba(15,23,42,0.18)]"
            >
              {/* Outer disc so wedges don't dissolve into the dialog background */}
              <circle
                cx={CENTER}
                cy={CENTER}
                r={OUTER_RADIUS + 6}
                className="fill-white stroke-slate-200 stroke-2 dark:fill-zinc-900 dark:stroke-zinc-700"
              />
              <circle
                cx={CENTER}
                cy={CENTER}
                r={INNER_RADIUS - 4}
                className="fill-slate-50 dark:fill-zinc-950"
              />
              {WEDGES.map((wedge, index) => {
                const pathData = describeArc(
                  CENTER,
                  CENTER,
                  INNER_RADIUS,
                  OUTER_RADIUS,
                  wedge.start,
                  wedge.end,
                );
                const centerAngle = wedge.start + (wedge.end - wedge.start) / 2;
                const textPos = polarToCartesian(
                  CENTER,
                  CENTER,
                  (INNER_RADIUS + OUTER_RADIUS) / 2,
                  centerAngle,
                );
                const hoverOffset = polarToCartesian(0, 0, 4, centerAngle);
                const tapOffset = polarToCartesian(0, 0, 1, centerAngle);
                const isPos = wedge.side === 'pos';

                return (
                  <motion.g
                    key={index}
                    className="pointer-events-auto"
                    style={{ transformOrigin: `${CENTER}px ${CENTER}px` }}
                    whileHover={{ x: hoverOffset.x, y: hoverOffset.y }}
                    whileTap={{
                      x: tapOffset.x,
                      y: tapOffset.y,
                      transition: { duration: 0.05 },
                    }}
                  >
                    <motion.path
                      d={pathData}
                      style={{ transformOrigin: `${CENTER}px ${CENTER}px` }}
                      whileTap={{ scale: 0.98, transition: { duration: 0.05 } }}
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => handleAdjust(wedge.val)}
                      className={cn(
                        'cursor-pointer stroke-[2.5px] transition-colors duration-150',
                        isPos
                          ? 'fill-teal-50 stroke-teal-300 hover:fill-teal-100 active:fill-teal-200 dark:fill-teal-950/50 dark:stroke-teal-700 dark:hover:fill-teal-900/55 dark:active:fill-teal-900/75'
                          : 'fill-slate-100 stroke-slate-300 hover:fill-slate-200 active:fill-slate-300 dark:fill-zinc-800 dark:stroke-zinc-600 dark:hover:fill-zinc-700 dark:active:fill-zinc-600',
                      )}
                    />
                    <text
                      x={textPos.x}
                      y={textPos.y}
                      textAnchor="middle"
                      dominantBaseline="central"
                      className={cn(
                        'pointer-events-none select-none text-[16px] font-extrabold tracking-tight',
                        isPos
                          ? 'fill-teal-800 dark:fill-teal-200'
                          : 'fill-slate-800 dark:fill-zinc-200',
                      )}
                    >
                      {wedge.label}
                    </text>
                  </motion.g>
                );
              })}
            </motion.svg>
          ) : null}
        </AnimatePresence>
      </div>

      <div className="relative z-20 rounded-full bg-white px-5 py-3 shadow-lg ring-2 ring-slate-300/80 transition-all focus-within:shadow-xl focus-within:ring-4 focus-within:ring-teal-300/60 dark:bg-zinc-950 dark:ring-zinc-600 dark:focus-within:ring-teal-700/50">
        <input
          type="text"
          inputMode="numeric"
          value={time}
          onChange={(e) => setTime(formatInput(e.target.value))}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.currentTarget.blur();
            }
          }}
          onFocus={(e) => {
            setIsFocused(true);
            e.target.select();
          }}
          onBlur={(e) => {
            setIsFocused(false);
            setTime(formatOnBlur(e.target.value));
          }}
          placeholder="HH:MM"
          aria-label="Time"
          className="w-28 bg-transparent text-center text-2xl font-extrabold tracking-wider text-slate-900 caret-teal-600 outline-none selection:bg-teal-200 selection:text-slate-900 dark:text-zinc-50 dark:placeholder:text-zinc-600 dark:selection:bg-teal-800 dark:selection:text-teal-50"
        />
      </div>
    </div>
  );
};

/* ---------------------------------------------------------------------- */
/* Variant B: Orbit Circles                                               */
/* ---------------------------------------------------------------------- */

export const TimeCirclePicker: React.FC<TimePickerProps> = ({
  value,
  defaultValue = '14:30',
  onChange,
  className,
  alwaysOpen = false,
}) => {
  const { time, setTime, handleAdjust } = useRadialTimeState({
    value,
    defaultValue,
    onChange,
  });
  const [isHovered, setIsHovered] = useState(false);
  const [isFocused, setIsFocused] = useState(false);

  const showMenu = alwaysOpen || (isHovered && !isFocused);

  const nodeVariants = {
    hidden: { opacity: 0, x: 0, y: 0, scale: 0.2 },
    visible: (custom: OrbitNode) => {
      const pos = polarToCartesian(0, 0, ORBIT_RADIUS, custom.angle);
      return {
        opacity: 1,
        x: pos.x,
        y: pos.y,
        scale: 1,
        transition: { type: 'spring' as const, stiffness: 350, damping: 22 },
      };
    },
    exit: { opacity: 0, x: 0, y: 0, scale: 0.2, transition: { duration: 0.15 } },
  };

  return (
    <div
      className={cn(
        'relative flex h-[360px] w-[360px] items-center justify-center transition-all duration-300',
        showMenu ? 'z-50' : 'z-10',
        className,
      )}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
    >
      <div className="absolute inset-0 z-10 flex items-center justify-center">
        <AnimatePresence>
          {showMenu
            ? ORBIT_NODES.map((node, i) => {
                const isPos = node.side === 'pos';
                return (
                  <motion.button
                    key={i}
                    type="button"
                    custom={node}
                    variants={nodeVariants}
                    initial="hidden"
                    animate="visible"
                    exit="exit"
                    whileHover={{
                      scale: 1.08,
                      boxShadow: '0px 8px 12px -3px rgba(0,0,0,0.12)',
                    }}
                    whileTap={{
                      scale: 0.95,
                      boxShadow: '0px 1px 2px 0px rgba(0,0,0,0.05)',
                      transition: { duration: 0.05 },
                    }}
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => handleAdjust(node.val)}
                    className={cn(
                      'absolute z-20 flex h-14 w-14 items-center justify-center whitespace-nowrap rounded-full border-2 text-[12px] font-bold leading-none tracking-tight shadow-md transition-colors',
                      isPos
                        ? 'border-teal-100 bg-white text-teal-700 hover:border-teal-300 hover:bg-teal-50 active:border-teal-400 active:bg-teal-100 dark:border-teal-900 dark:bg-zinc-900 dark:text-teal-300 dark:hover:border-teal-700 dark:hover:bg-teal-900/40 dark:active:border-teal-600 dark:active:bg-teal-900/60'
                        : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50 active:border-slate-400 active:bg-slate-100 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-400 dark:hover:border-zinc-600 dark:hover:bg-zinc-800 dark:active:border-zinc-500 dark:active:bg-zinc-700',
                    )}
                  >
                    {node.label}
                  </motion.button>
                );
              })
            : null}
        </AnimatePresence>
      </div>

      <div className="relative z-30 rounded-full bg-white px-5 py-3 shadow-md ring-1 ring-gray-200 transition-all focus-within:shadow-xl focus-within:ring-4 focus-within:ring-teal-100 dark:bg-zinc-950 dark:ring-zinc-800 dark:focus-within:ring-zinc-800">
        <input
          type="text"
          inputMode="numeric"
          value={time}
          onChange={(e) => setTime(formatInput(e.target.value))}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.currentTarget.blur();
            }
          }}
          onFocus={(e) => {
            setIsFocused(true);
            e.target.select();
          }}
          onBlur={(e) => {
            setIsFocused(false);
            setTime(formatOnBlur(e.target.value));
          }}
          placeholder="HH:MM"
          aria-label="Time"
          className="w-28 bg-transparent text-center text-2xl font-bold tracking-wider text-gray-800 outline-none dark:text-zinc-100 dark:placeholder:text-zinc-700"
        />
      </div>
    </div>
  );
};
