'use client';

/**
 * Apple-style concentric activity rings with current/target metrics.
 * Pass `activities` for live data; omit for the classic MOVE/EXERCISE/STAND demo.
 */

import * as React from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { cn } from '@/lib/utils';
import {
  AURORA_AMBER_RICH,
  AURORA_AMBER_SOFT,
  AURORA_VIOLET_GLOW,
  AURORA_VIOLET_RICH,
} from '@/gradian-ui/shared/constants/aurora-theme';
import { TRANSLATION_KEYS } from '@/gradian-ui/shared/translations';
import { getDefaultLanguage, getT } from '@/gradian-ui/shared/utils/translation-utils';
import { useLanguageStore } from '@/stores/language.store';

const ACTIVITY_SKY = '#0EA5E9';
const ACTIVITY_SKY_SOFT = '#7DD3FC';

export type AppleActivityRingItem = {
  id?: string;
  label: string;
  /** Progress 0–100. When omitted, derived from current/target. */
  value?: number;
  color: string;
  /** Optional second stop for the gradient (defaults from color). */
  colorEnd?: string;
  /** SVG diameter in px (auto-assigned when omitted by the card). */
  size?: number;
  current: number;
  target: number;
  unit?: string;
};

export type AppleActivityCardProps = {
  title?: string;
  className?: string;
  /** Ring metrics. Classic Apple demo used when omitted/empty. */
  activities?: AppleActivityRingItem[];
  /** Show current/target legend beside the rings. */
  showDetails?: boolean;
  /** Outer ring diameter in px (default 200). Inner rings step down. */
  outerSize?: number;
  /** Ring stroke width (default 16). */
  strokeWidth?: number;
};

/** Violet / sky / amber aurora — each ring uses two shades of the same hue. */
const DEFAULT_ACTIVITIES: AppleActivityRingItem[] = [
  {
    id: 'move',
    label: 'MOVE',
    value: 60,
    color: AURORA_VIOLET_RICH,
    colorEnd: AURORA_VIOLET_GLOW,
    size: 200,
    current: 479,
    target: 800,
    unit: 'CAL',
  },
  {
    id: 'exercise',
    label: 'EXERCISE',
    value: 80,
    color: ACTIVITY_SKY,
    colorEnd: ACTIVITY_SKY_SOFT,
    size: 160,
    current: 24,
    target: 30,
    unit: 'MIN',
  },
  {
    id: 'stand',
    label: 'STAND',
    value: 50,
    color: AURORA_AMBER_RICH,
    colorEnd: AURORA_AMBER_SOFT,
    size: 120,
    current: 6,
    target: 12,
    unit: 'HR',
  },
];

function clampPercent(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(100, value));
}

function progressOf(item: AppleActivityRingItem): number {
  if (item.value !== undefined && Number.isFinite(item.value)) {
    return clampPercent(item.value);
  }
  if (item.target > 0) return clampPercent((item.current / item.target) * 100);
  return 0;
}

/** Mid stop so rings read as a smooth sweep rather than a hard two-tone. */
function mixHex(a: string, b: string, t: number): string {
  const parse = (hex: string): [number, number, number] | null => {
    let h = hex.replace('#', '').trim();
    if (h.length === 3) h = h.split('').map((c) => c + c).join('');
    if (h.length !== 6) return null;
    return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
  };
  const ca = parse(a);
  const cb = parse(b);
  if (!ca || !cb) return a;
  const to = (n: number) => Math.round(n).toString(16).padStart(2, '0');
  return `#${to(ca[0] + (cb[0] - ca[0]) * t)}${to(ca[1] + (cb[1] - ca[1]) * t)}${to(ca[2] + (cb[2] - ca[2]) * t)}`;
}

/** Second stop = lighter tint of the same hue (never a different color family). */
function sameHueLighter(color: string, amount = 0.28): string {
  return mixHex(color, '#FFFFFF', amount);
}

function gradientEnd(color: string, colorEnd?: string): string {
  if (colorEnd && colorEnd.toLowerCase() !== color.toLowerCase()) return colorEnd;
  return sameHueLighter(color);
}

function fillTemplate(template: string, vars: Record<string, string | number>): string {
  return Object.entries(vars).reduce(
    (result, [key, value]) => result.replaceAll(`{${key}}`, String(value)),
    template,
  );
}

function withSizes(
  items: AppleActivityRingItem[],
  outerSize: number,
): Array<AppleActivityRingItem & { size: number; value: number }> {
  const n = items.length;
  const step = n > 1 ? Math.max(28, Math.floor((outerSize * 0.4) / (n - 1))) : 0;
  return items.map((item, index) => {
    const size = item.size ?? Math.max(72, outerSize - index * step);
    return {
      ...item,
      size,
      value: progressOf(item),
    };
  });
}

type RingInsight = {
  progressLine: string;
  remainingLine: string | null;
  insight: string;
  pct: number;
};

function buildRingInsight(
  data: AppleActivityRingItem & { value: number },
  language: string,
  defaultLang: string,
): RingInsight {
  const t = (key: string) => getT(key, language, defaultLang);
  const pct = Math.round(data.value);
  const unit = data.unit?.trim() || '';
  const progressLine = fillTemplate(t(TRANSLATION_KEYS.ACTIVITY_RING_PROGRESS), {
    current: data.current,
    target: data.target,
    unit,
  }).replace(/\s+/g, ' ').trim();

  const remaining = Math.max(0, data.target - data.current);
  const remainingLine =
    remaining > 0
      ? fillTemplate(t(TRANSLATION_KEYS.ACTIVITY_RING_REMAINING), { remaining, unit }).replace(/\s+/g, ' ').trim()
      : null;

  let insightKey:
    | typeof TRANSLATION_KEYS.ACTIVITY_RING_GOAL_MET
    | typeof TRANSLATION_KEYS.ACTIVITY_RING_ALMOST
    | typeof TRANSLATION_KEYS.ACTIVITY_RING_ON_TRACK
    | typeof TRANSLATION_KEYS.ACTIVITY_RING_BEHIND = TRANSLATION_KEYS.ACTIVITY_RING_BEHIND;
  if (data.value >= 100) insightKey = TRANSLATION_KEYS.ACTIVITY_RING_GOAL_MET;
  else if (data.value >= 80) insightKey = TRANSLATION_KEYS.ACTIVITY_RING_ALMOST;
  else if (data.value >= 50) insightKey = TRANSLATION_KEYS.ACTIVITY_RING_ON_TRACK;

  const insight = fillTemplate(t(insightKey), { pct });

  return { progressLine, remainingLine, insight, pct };
}

function RingInsightTooltipBody({
  label,
  color,
  insight,
}: {
  label: string;
  color: string;
  insight: RingInsight;
}) {
  return (
    <div className="min-w-[11rem] max-w-[16rem] p-2.5" dir="auto">
      <div className="flex items-center gap-2">
        <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: color }} aria-hidden />
        <span className="truncate text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
          {label}
        </span>
        <span className="ms-auto shrink-0 text-[11px] font-semibold tabular-nums text-slate-900 dark:text-white">
          {insight.pct}%
        </span>
      </div>
      <p className="mt-1.5 text-sm font-semibold tabular-nums leading-snug text-slate-900 dark:text-white">
        {insight.progressLine}
      </p>
      {insight.remainingLine ? (
        <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">{insight.remainingLine}</p>
      ) : null}
      <p className="mt-2 border-t border-slate-200/80 pt-2 text-[11px] leading-snug text-slate-600 dark:border-slate-700/80 dark:text-slate-300">
        {insight.insight}
      </p>
    </div>
  );
}

/** Arc length so a round linecap tip lands on the true progress angle. */
function progressArcLength(percent: number, circumference: number, strokeWidth: number): number {
  const pct = clampPercent(percent) / 100;
  if (pct <= 0) return 0;
  if (pct >= 1) return circumference;
  // Round caps extend the visible tip by ~half the stroke width past the geometric end.
  return Math.max(0, pct * circumference - strokeWidth / 2);
}

type RingSized = AppleActivityRingItem & { size: number; value: number; id: string };

/** One SVG + shared cx/cy so rings stay concentric; hit targets are separate overlays. */
function ActivityRingsStage({
  rings,
  stage,
  strokeWidth,
  reduceMotion,
  activeId,
  tooltipOpen,
  onRingOpenChange,
  language,
  defaultLang,
}: {
  rings: RingSized[];
  stage: number;
  strokeWidth: number;
  reduceMotion: boolean;
  activeId: string | null;
  /** When true, the ring (not the legend) owns the open tooltip. */
  tooltipOpen: boolean;
  onRingOpenChange: (id: string | null) => void;
  language: string;
  defaultLang: string;
}) {
  const cx = stage / 2;
  const cy = stage / 2;

  return (
    <div className="relative shrink-0" style={{ width: stage, height: stage }}>
      <motion.svg
        width={stage}
        height={stage}
        viewBox={`0 0 ${stage} ${stage}`}
        className="pointer-events-none absolute inset-0 -rotate-90 text-slate-200/90 dark:text-white/10"
        aria-hidden
        initial={reduceMotion ? false : { opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={reduceMotion ? { duration: 0 } : { duration: 0.45 }}
      >
        <defs>
          {rings.map((data, index) => {
            const gradientId = `activity-ring-${data.id}-${index}`;
            const end = gradientEnd(data.color, data.colorEnd);
            const mid = mixHex(data.color, end, 0.45);
            return (
              <linearGradient key={gradientId} id={gradientId} x1="0%" y1="100%" x2="100%" y2="0%">
                <stop offset="0%" stopColor={data.color} />
                <stop offset="48%" stopColor={mid} />
                <stop offset="100%" stopColor={end} />
              </linearGradient>
            );
          })}
        </defs>
        {rings.map((data, index) => {
          const radius = (data.size - strokeWidth) / 2;
          const circumference = radius * 2 * Math.PI;
          const arcLength = progressArcLength(data.value, circumference, strokeWidth);
          const dashOffset = circumference - arcLength;
          const gradientId = `activity-ring-${data.id}-${index}`;
          const glow = `${data.color}55`;
          return (
            <g key={`paint-${data.id}`}>
              <circle
                cx={cx}
                cy={cy}
                r={radius}
                fill="none"
                stroke="currentColor"
                strokeWidth={strokeWidth}
              />
              <motion.circle
                cx={cx}
                cy={cy}
                r={radius}
                fill="none"
                stroke={`url(#${gradientId})`}
                strokeWidth={strokeWidth}
                strokeDasharray={`${circumference} ${circumference}`}
                initial={reduceMotion ? false : { strokeDashoffset: circumference }}
                animate={{ strokeDashoffset: dashOffset }}
                transition={
                  reduceMotion
                    ? { duration: 0 }
                    : { duration: 1.55, delay: index * 0.14, ease: [0.16, 1, 0.3, 1] }
                }
                strokeLinecap="round"
                style={{ filter: `drop-shadow(0 2px 8px ${glow})` }}
              />
            </g>
          );
        })}
      </motion.svg>

      {rings.length > 0 ? (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
          <div className="text-center">
            <div className="text-[1.65rem] font-semibold leading-none tracking-tight tabular-nums text-slate-900 dark:text-slate-50">
              {Math.round(rings.reduce((sum, r) => sum + r.value, 0) / rings.length)}%
            </div>
            <div className="mt-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-400 dark:text-slate-500">
              avg
            </div>
          </div>
        </div>
      ) : null}

      {rings.map((data) => {
        const radius = (data.size - strokeWidth) / 2;
        const insight = buildRingInsight(data, language, defaultLang);
        const open = tooltipOpen && activeId === data.id;
        return (
          <RingHitTarget
            key={`hit-${data.id}`}
            data={data}
            stage={stage}
            cx={cx}
            cy={cy}
            radius={radius}
            strokeWidth={strokeWidth}
            insight={insight}
            open={open}
            onOpenChange={(next) => onRingOpenChange(next ? data.id : null)}
          />
        );
      })}
    </div>
  );
}

function RingHitTarget({
  data,
  stage,
  cx,
  cy,
  radius,
  strokeWidth,
  insight,
  open,
  onOpenChange,
}: {
  data: RingSized;
  stage: number;
  cx: number;
  cy: number;
  radius: number;
  strokeWidth: number;
  insight: RingInsight;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const touchRef = React.useRef(false);
  return (
    <Tooltip open={open} onOpenChange={onOpenChange} delayDuration={120}>
      <TooltipTrigger asChild>
        <svg
          width={stage}
          height={stage}
          viewBox={`0 0 ${stage} ${stage}`}
          className="absolute inset-0 -rotate-90 overflow-visible outline-none focus-visible:ring-2 focus-visible:ring-slate-400/60"
          style={{ pointerEvents: 'none' }}
          tabIndex={0}
          role="button"
          aria-label={`${data.label}: ${insight.progressLine}. ${insight.insight}`}
          aria-expanded={open}
          onPointerEnter={(e) => {
            if (e.pointerType === 'mouse') onOpenChange(true);
          }}
          onPointerLeave={(e) => {
            if (e.pointerType === 'mouse') onOpenChange(false);
          }}
          onPointerDown={(e) => {
            if (e.pointerType !== 'mouse') {
              e.preventDefault();
              touchRef.current = true;
              onOpenChange(!open);
            }
          }}
          onClick={(e) => {
            if (touchRef.current) {
              e.preventDefault();
              touchRef.current = false;
            }
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              onOpenChange(!open);
            }
          }}
        >
          <circle
            cx={cx}
            cy={cy}
            r={radius}
            fill="none"
            stroke="transparent"
            strokeWidth={strokeWidth + 14}
            style={{ pointerEvents: 'stroke', cursor: 'pointer' }}
          />
        </svg>
      </TooltipTrigger>
      <TooltipContent
        side="top"
        sideOffset={8}
        className="max-w-none rounded-xl border border-slate-200/80 bg-white/95 p-0 font-sans text-slate-800 shadow-lg backdrop-blur-sm dark:border-slate-700/80 dark:bg-slate-900/95 dark:text-slate-100"
        onPointerDownOutside={() => onOpenChange(false)}
      >
        <RingInsightTooltipBody label={data.label} color={data.color} insight={insight} />
      </TooltipContent>
    </Tooltip>
  );
}

function DetailTile({
  activity,
  highlighted,
  tooltipOpen,
  onOpenChange,
  language,
  defaultLang,
}: {
  activity: AppleActivityRingItem & { value: number };
  /** Visual focus (synced with ring hover) — not the same as tooltip ownership. */
  highlighted: boolean;
  tooltipOpen: boolean;
  onOpenChange: (open: boolean) => void;
  language: string;
  defaultLang: string;
}) {
  const end = gradientEnd(activity.color, activity.colorEnd);
  const insight = buildRingInsight(activity, language, defaultLang);
  const touchRef = React.useRef(false);
  const pct = Math.round(activity.value);

  return (
    <Tooltip open={tooltipOpen} onOpenChange={onOpenChange} delayDuration={120}>
      <TooltipTrigger asChild>
        <button
          type="button"
          className={cn(
            'relative min-w-0 overflow-hidden rounded-2xl border border-slate-200/80 bg-white/90 px-3 py-2.5 text-start',
            'shadow-[0_8px_20px_-16px_rgba(15,23,42,0.35)]',
            'dark:border-white/[0.08] dark:bg-[#1a1a1d] dark:shadow-none',
            'transition-[border-color,box-shadow,background-color] hover:border-violet-300/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400/35',
            highlighted && 'border-violet-300/50 ring-2 ring-violet-400/25 dark:border-violet-400/30',
          )}
          onPointerEnter={(e) => {
            if (e.pointerType === 'mouse') onOpenChange(true);
          }}
          onPointerLeave={(e) => {
            if (e.pointerType === 'mouse') onOpenChange(false);
          }}
          onPointerDown={(e) => {
            if (e.pointerType !== 'mouse') {
              touchRef.current = true;
              onOpenChange(!tooltipOpen);
            }
          }}
          onClick={(e) => {
            if (touchRef.current) {
              e.preventDefault();
              touchRef.current = false;
            }
          }}
        >
          <span
            aria-hidden
            className="absolute inset-y-2 start-0 w-1 rounded-full"
            style={{
              background: `linear-gradient(180deg, ${activity.color}, ${end})`,
            }}
          />
          <div className="ps-2.5">
            <div className="flex items-baseline justify-between gap-2">
              <span className="truncate text-[10px] font-semibold uppercase tracking-[0.12em] text-slate-500 dark:text-slate-400">
                {activity.label}
              </span>
              <span className="shrink-0 text-[11px] font-semibold tabular-nums text-slate-500 dark:text-slate-400">
                {pct}%
              </span>
            </div>
            <div className="mt-1 flex items-baseline gap-1.5">
              <span className="text-lg font-semibold tabular-nums leading-tight" style={{ color: activity.color }}>
                {activity.current}
                <span className="text-slate-400 dark:text-slate-500">/{activity.target}</span>
              </span>
              {activity.unit ? (
                <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-400 dark:text-slate-500">
                  {activity.unit}
                </span>
              ) : null}
            </div>
            <div className="mt-2 h-1 overflow-hidden rounded-full bg-slate-100 dark:bg-white/[0.06]">
              <div
                className="h-full rounded-full transition-[width] duration-500"
                style={{
                  width: `${pct}%`,
                  background: `linear-gradient(90deg, ${activity.color}, ${end})`,
                }}
              />
            </div>
          </div>
        </button>
      </TooltipTrigger>
      <TooltipContent
        side="right"
        sideOffset={8}
        className="max-w-none rounded-xl border border-slate-200/80 bg-white/95 p-0 font-sans text-slate-800 shadow-lg backdrop-blur-sm dark:border-slate-700/80 dark:bg-slate-900/95 dark:text-slate-100"
      >
        <RingInsightTooltipBody label={activity.label} color={activity.color} insight={insight} />
      </TooltipContent>
    </Tooltip>
  );
}

function DetailedActivityInfo({
  activities,
  reduceMotion,
  activeId,
  legendTooltipOpen,
  onLegendOpenChange,
  language,
  defaultLang,
}: {
  activities: RingSized[];
  reduceMotion: boolean;
  activeId: string | null;
  legendTooltipOpen: boolean;
  onLegendOpenChange: (id: string | null) => void;
  language: string;
  defaultLang: string;
}) {
  return (
    <motion.div
      className="flex w-full max-w-xs flex-col gap-2 sm:max-w-[13.5rem] sm:flex-1 sm:justify-center"
      initial={reduceMotion ? false : { opacity: 0, x: -12 }}
      animate={{ opacity: 1, x: 0 }}
      transition={reduceMotion ? { duration: 0 } : { duration: 0.45, delay: 0.25 }}
    >
      {activities.map((activity) => {
        const id = activity.id;
        return (
          <DetailTile
            key={id}
            activity={activity}
            highlighted={activeId === id}
            tooltipOpen={legendTooltipOpen && activeId === id}
            onOpenChange={(next) => onLegendOpenChange(next ? id : null)}
            language={language}
            defaultLang={defaultLang}
          />
        );
      })}
    </motion.div>
  );
}

type TooltipSource = 'ring' | 'legend';

export function AppleActivityCard({
  title = 'Activity Rings',
  className,
  activities,
  showDetails = true,
  outerSize = 200,
  strokeWidth = 16,
}: AppleActivityCardProps) {
  const reduceMotion = useReducedMotion() ?? false;
  const language = useLanguageStore((s) => s.getLanguage?.()) ?? getDefaultLanguage();
  const defaultLang = getDefaultLanguage();
  const source = activities && activities.length > 0 ? activities : DEFAULT_ACTIVITIES;
  const rings = React.useMemo((): RingSized[] => {
    const sized = withSizes(source.slice(0, 6), outerSize);
    const used = new Set<string>();
    return sized.map((activity, index) => {
      const preferred = (activity.id ?? activity.label ?? `ring-${index}`).trim() || `ring-${index}`;
      let id = preferred;
      let n = 1;
      while (used.has(id)) {
        id = `${preferred}-${n++}`;
      }
      used.add(id);
      return { ...activity, id };
    });
  }, [source, outerSize]);
  const stage = Math.max(...rings.map((r) => r.size), outerSize);
  const [activeId, setActiveId] = React.useState<string | null>(null);
  const [tooltipSource, setTooltipSource] = React.useState<TooltipSource | null>(null);
  const hint = getT(TRANSLATION_KEYS.ACTIVITY_RING_HINT, language, defaultLang);

  const openFrom = React.useCallback((id: string | null, source: TooltipSource) => {
    setActiveId(id);
    setTooltipSource(id ? source : null);
  }, []);

  return (
    <TooltipProvider delayDuration={120} skipDelayDuration={0}>
      <div
        className={cn(
          'relative mx-auto w-full max-w-3xl overflow-hidden rounded-[1.75rem] p-4 sm:p-6',
          'text-slate-900 dark:text-white',
          className,
        )}
      >
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 opacity-90"
          style={{
            background:
              'radial-gradient(60% 50% at 18% 0%, rgba(139,92,246,0.10) 0%, transparent 55%), radial-gradient(40% 35% at 92% 8%, rgba(251,146,60,0.07) 0%, transparent 50%)',
          }}
        />
        <div className="relative z-10 flex flex-col items-center gap-5 sm:gap-6">
          {title ? (
            <motion.h2
              className="text-lg font-semibold tracking-tight text-slate-900 dark:text-slate-50 sm:text-xl"
              initial={reduceMotion ? false : { opacity: 0, y: -12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={reduceMotion ? { duration: 0 } : { duration: 0.4 }}
            >
              {title}
            </motion.h2>
          ) : null}

          <div className="flex w-full flex-col items-center gap-5 sm:flex-row-reverse sm:items-center sm:justify-center sm:gap-6 lg:gap-8">
            <ActivityRingsStage
              rings={rings}
              stage={stage}
              strokeWidth={strokeWidth}
              reduceMotion={reduceMotion}
              activeId={activeId}
              tooltipOpen={tooltipSource === 'ring'}
              onRingOpenChange={(id) => openFrom(id, 'ring')}
              language={language}
              defaultLang={defaultLang}
            />
            {showDetails ? (
              <DetailedActivityInfo
                activities={rings}
                reduceMotion={reduceMotion}
                activeId={activeId}
                legendTooltipOpen={tooltipSource === 'legend'}
                onLegendOpenChange={(id) => openFrom(id, 'legend')}
                language={language}
                defaultLang={defaultLang}
              />
            ) : null}
          </div>

          <p className="text-center text-[11px] text-slate-500 dark:text-slate-400">{hint}</p>
        </div>
      </div>
    </TooltipProvider>
  );
}

export default AppleActivityCard;
