'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Image from 'next/image';
import { AnimatePresence, motion } from 'framer-motion';
import { Grid3X3, List, Maximize2 } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Badge, badgeVariants } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { getValidBadgeVariant } from '@/gradian-ui/data-display/utils/badge-variant-mapper';
import { Modal } from '@/gradian-ui/data-display/components/Modal';
import { Textarea } from '@/components/ui/textarea';
import {
  dumpQuadrantDataYaml,
  ensureQuadrantPointIds,
  parseQuadrantDataListYaml,
} from '@/components/ui/parse-quadrant-yaml.util';
import type { FieldAxisScale } from '@/gradian-ui/data-display/quadrant/quadrant-schema.util';
import {
  formatAxisValue,
  plotScoreToValue,
  snapPlotScore,
  type QuadrantAxisThresholdBand,
  findAxisThresholdBandAtPlot,
} from '@/gradian-ui/data-display/quadrant/quadrant-schema.util';
import {
  QuadrantListBoard,
  cornerCenterPlot,
  type QuadrantListCornerKey,
  type QuadrantListRow,
} from '@/gradian-ui/data-display/quadrant/QuadrantListBoard';
import { resolveThresholdColor } from '@/gradian-ui/analytics/charts/gauge/utils/threshold-colors';
import { useLanguageStore } from '@/stores/language.store';
import {
  getDefaultLanguage,
  getT,
  isRTL,
} from '@/gradian-ui/shared/utils/translation-utils';
import { TRANSLATION_KEYS } from '@/gradian-ui/shared/translations';

export type QuadrantCornerKey = 'topLeft' | 'topRight' | 'bottomLeft' | 'bottomRight';

export type QuadrantAxisConfig = {
  label: string;
  low?: string;
  high?: string;
};

export type QuadrantThresholds = {
  /** Split on X (0–100). Default 50. */
  x: number;
  /** Split on Y (0–100). Default 50. */
  y: number;
};

export type QuadrantCornerCopy = {
  label: string;
  description?: string;
  color?: string;
};

export type QuadrantPointBadge = {
  label: string;
  color?: string;
  kind: 'status' | 'entityType' | 'entityCategory';
};

export type QuadrantPoint = {
  id?: string;
  /** X score 0–100 (interest / category). */
  x: number;
  /** Y score 0–100 (power / value). */
  y: number;
  label: string;
  detail?: string;
  image?: string;
  /** Optional status / entity-type / category chips for tooltips. */
  badges?: QuadrantPointBadge[];
  /** Node accent color (typically entity type). */
  color?: string;
};

export type QuadrantMatrixProps = {
  title?: string;
  subtitle?: string;
  /** When false, hide title/subtitle above the plot (parent may show a compact toolbar title). Default true. */
  showTitle?: boolean;
  xAxis?: QuadrantAxisConfig;
  yAxis?: QuadrantAxisConfig;
  thresholds?: Partial<QuadrantThresholds>;
  quadrants?: Partial<Record<QuadrantCornerKey, QuadrantCornerCopy>>;
  points: QuadrantPoint[];
  /** Controlled selection by point id (falls back to label). */
  activeId?: string;
  onSelect?: (id: string) => void;
  /**
   * Intentional point activation (click / list tap).
   * Not fired for clear-selection, context-menu open, or edit-mode drag moves.
   */
  onPointActivate?: (id: string) => void;
  /** Fires when edit-mode drag or YAML edits change point positions. */
  onPointsChange?: (points: QuadrantPoint[]) => void;
  className?: string;
  /** Hide the secondary quadrant roster under the plot. */
  hideRoster?: boolean;
  /** Tighter plot for cards / analytics-compatible embeds. */
  compact?: boolean;
  /**
   * Fill a maximized dialog: larger plot, no outer max-width cap.
   * Used by the built-in maximize modal.
   */
  expanded?: boolean;
  /** Allow maximize dialog. Default true. */
  allowMaximize?: boolean;
  /**
   * Show the floating maximize control on the plot shell.
   * Prefer toolbar/header placement; set false when a parent owns the button.
   * Default false.
   */
  showMaximizeButton?: boolean;
  /** Controlled maximize dialog open state. */
  maximizedOpen?: boolean;
  onMaximizedOpenChange?: (open: boolean) => void;
  /**
   * `view` (default) — read-only plot.
   * `edit` — draggable nodes + live data YAML panel.
   */
  mode?: 'view' | 'edit';
  /** Hide built-in view/edit toggle (parent controls `mode`). Default true. */
  showModeToggle?: boolean;
  /** Show built-in matrix/list layout toggle. Default true. */
  showLayoutToggle?: boolean;
  /** Controlled matrix vs list layout (use with `onLayoutModeChange`). */
  layoutMode?: 'matrix' | 'list';
  onLayoutModeChange?: (mode: 'matrix' | 'list') => void;
  /** Show live Data YAML panel in edit mode. Default true. */
  showYamlPanel?: boolean;
  /** When set, drag snaps and tooltip shows field values using min/max/step. */
  xScale?: FieldAxisScale;
  yScale?: FieldAxisScale;
  /** Translated threshold bands for the X axis (from field validation.thresholds). */
  xThresholdBands?: QuadrantAxisThresholdBand[];
  /** Translated threshold bands for the Y axis. */
  yThresholdBands?: QuadrantAxisThresholdBand[];
  /** Right-click / long-press on a point (point key = id or label). */
  onPointContextMenu?: (args: {
    pointId: string;
    clientX: number;
    clientY: number;
  }) => void;
  /** Initial matrix vs list layout (maximized dialog inherits parent choice). */
  initialLayoutMode?: 'matrix' | 'list';
};

const CORNER_ORDER: QuadrantCornerKey[] = [
  'topLeft',
  'topRight',
  'bottomLeft',
  'bottomRight',
];

const DEFAULT_CORNERS: Record<QuadrantCornerKey, QuadrantCornerCopy> = {
  topLeft: { label: 'Keep satisfied', description: 'High Y · Low X' },
  topRight: { label: 'Manage closely', description: 'High Y · High X' },
  bottomLeft: { label: 'Monitor', description: 'Low Y · Low X' },
  bottomRight: { label: 'Keep informed', description: 'Low Y · High X' },
};

const CORNER_TONE: Record<QuadrantCornerKey, { border: string; label: string; chip: string }> = {
  topLeft: {
    border: 'border-slate-300 dark:border-slate-600',
    label: 'text-slate-800 dark:text-slate-100',
    chip: 'bg-slate-800/10 text-slate-800 dark:bg-slate-100/10 dark:text-slate-100',
  },
  topRight: {
    border: 'border-blue-300 dark:border-blue-500/50',
    label: 'text-blue-800 dark:text-blue-200',
    chip: 'bg-blue-600/10 text-blue-800 dark:bg-blue-400/15 dark:text-blue-200',
  },
  bottomLeft: {
    border: 'border-slate-200 dark:border-slate-700',
    label: 'text-slate-500 dark:text-slate-400',
    chip: 'bg-slate-200/70 text-slate-600 dark:bg-slate-700/70 dark:text-slate-300',
  },
  bottomRight: {
    border: 'border-sky-300 dark:border-sky-500/50',
    label: 'text-sky-800 dark:text-sky-200',
    chip: 'bg-sky-600/10 text-sky-800 dark:bg-sky-400/15 dark:text-sky-200',
  },
};

const PETAL_FILLS: Record<QuadrantCornerKey, string> = {
  topLeft: '#1e3a5f',
  topRight: '#3d6fb5',
  bottomLeft: '#94a3b8',
  bottomRight: '#4a7fc4',
};

const MATRIX_SHELL =
  'relative w-full max-w-full min-w-0 overflow-hidden rounded-[1.75rem] border border-slate-200 bg-gradient-to-br from-slate-50 via-white to-slate-100 p-3 shadow-xl dark:border-slate-700 dark:from-slate-950 dark:via-slate-900 dark:to-slate-800 @sm:p-5 @lg:p-6';

/**
 * Max size for the plot+axes frame. Sized from viewport height so the square
 * grows/shrinks with the window; leave headroom for page chrome + X-axis labels.
 * Caps stay moderate so the plot does not dominate tall screens.
 */
const PLOT_MAX_WIDTH_COMPACT =
  'max-w-[min(100%,min(28rem,calc(100dvh-18rem),calc(100dvw-5rem)))]';
/** Default (non-compact): vh-aware but shorter than a full-bleed square. */
const PLOT_MAX_WIDTH =
  'max-w-[min(100%,min(40rem,calc(100dvh-16rem),calc(100dvw-4rem)))]';
const PLOT_MAX_WIDTH_EXPANDED =
  'max-w-[min(100%,min(48rem,calc(100dvh-10rem),calc(100dvw-5rem)))]';
/** Pointer movement (px²) before a press counts as a drag, not a click. */
const DRAG_ACTIVATE_SLOP_PX_SQ = 36;

const AXIS_TICK =
  'font-pitch-mono text-[10px] font-semibold uppercase tracking-[0.18em] text-slate-800 dark:text-slate-200';

const AXIS_TITLE =
  'font-pitch-display text-sm font-bold tracking-wide text-slate-800 dark:text-slate-100 @sm:text-base';

/** Indigo value scale (low → high) for quadrant axis tracks — soft high, not navy. */
const AXIS_SCALE_INDIGO = [
  '#EEF2FF', // indigo-50
  '#E0E7FF', // indigo-100
  '#A5B4FC', // indigo-300
  '#818CF8', // indigo-400
  '#6366F1', // indigo-500
] as const;

/**
 * Continuous indigo scale gradient along threshold band extents.
 * X: low → high (left → right). Y: low → high (bottom → top).
 */
function buildAxisScaleGradient(
  bands: QuadrantAxisThresholdBand[],
  axis: 'x' | 'y',
): string {
  if (!bands.length) return 'transparent';
  const sorted = [...bands].sort(
    (a, b) => Math.min(a.fromPlot, a.toPlot) - Math.min(b.fromPlot, b.toPlot),
  );
  const firstLo = Math.min(sorted[0].fromPlot, sorted[0].toPlot);
  const lastHi = Math.max(
    sorted[sorted.length - 1].fromPlot,
    sorted[sorted.length - 1].toPlot,
  );
  const span = Math.max(lastHi - firstLo, 1);
  const stops = AXIS_SCALE_INDIGO.map((color, index) => {
    const t = index / (AXIS_SCALE_INDIGO.length - 1);
    const pct = firstLo + span * t;
    return `${color} ${pct}%`;
  });
  // Y plot score 0 is at the bottom → CSS `to top`.
  const direction = axis === 'x' ? 'to right' : 'to top';
  return `linear-gradient(${direction}, ${stops.join(', ')})`;
}

function clampScore(value: number): number {
  return Math.max(4, Math.min(96, value));
}

export type QuadrantMode = 'view' | 'edit';

function pointKey(point: QuadrantPoint, index: number): string {
  return point.id?.trim() || `point-${index}-${point.label}`;
}

export function resolveQuadrantCorner(
  x: number,
  y: number,
  thresholds: QuadrantThresholds,
): QuadrantCornerKey {
  const highX = x >= thresholds.x;
  const highY = y >= thresholds.y;
  if (highY && !highX) return 'topLeft';
  if (highY && highX) return 'topRight';
  if (!highY && !highX) return 'bottomLeft';
  return 'bottomRight';
}

function PointTooltipBadges({
  badges,
  className,
  rtl = false,
}: {
  badges?: QuadrantPointBadge[];
  className?: string;
  rtl?: boolean;
}) {
  if (!badges?.length) return null;
  return (
    <span
      dir={rtl ? 'rtl' : 'ltr'}
      className={cn('mt-1 flex max-w-[14rem] flex-wrap justify-center gap-1', className)}
    >
      {badges.map((badge) => (
        <span
          key={`${badge.kind}-${badge.label}`}
          dir="auto"
          className={cn(
            badgeVariants({ variant: getValidBadgeVariant(badge.color) }),
            'max-w-full truncate px-1.5 py-0 text-[9px] font-semibold tracking-wide',
            !rtl && 'uppercase',
          )}
        >
          {badge.label}
        </span>
      ))}
    </span>
  );
}

const NODE_COLOR_STYLES: Record<
  string,
  { border: string; bg: string; text: string; ring: string; hoverBorder: string }
> = {
  red: {
    border: 'border-red-500',
    bg: 'bg-red-50',
    text: 'text-red-800',
    ring: 'ring-red-200/80',
    hoverBorder: 'group-hover:border-red-400',
  },
  orange: {
    border: 'border-orange-500',
    bg: 'bg-orange-50',
    text: 'text-orange-800',
    ring: 'ring-orange-200/80',
    hoverBorder: 'group-hover:border-orange-400',
  },
  amber: {
    border: 'border-amber-500',
    bg: 'bg-amber-50',
    text: 'text-amber-800',
    ring: 'ring-amber-200/80',
    hoverBorder: 'group-hover:border-amber-400',
  },
  yellow: {
    border: 'border-yellow-500',
    bg: 'bg-yellow-50',
    text: 'text-yellow-800',
    ring: 'ring-yellow-200/80',
    hoverBorder: 'group-hover:border-yellow-400',
  },
  lime: {
    border: 'border-lime-500',
    bg: 'bg-lime-50',
    text: 'text-lime-800',
    ring: 'ring-lime-200/80',
    hoverBorder: 'group-hover:border-lime-400',
  },
  green: {
    border: 'border-green-500',
    bg: 'bg-green-50',
    text: 'text-green-800',
    ring: 'ring-green-200/80',
    hoverBorder: 'group-hover:border-green-400',
  },
  emerald: {
    border: 'border-emerald-500',
    bg: 'bg-emerald-50',
    text: 'text-emerald-800',
    ring: 'ring-emerald-200/80',
    hoverBorder: 'group-hover:border-emerald-400',
  },
  teal: {
    border: 'border-teal-500',
    bg: 'bg-teal-50',
    text: 'text-teal-800',
    ring: 'ring-teal-200/80',
    hoverBorder: 'group-hover:border-teal-400',
  },
  cyan: {
    border: 'border-cyan-500',
    bg: 'bg-cyan-50',
    text: 'text-cyan-800',
    ring: 'ring-cyan-200/80',
    hoverBorder: 'group-hover:border-cyan-400',
  },
  sky: {
    border: 'border-sky-500',
    bg: 'bg-sky-50',
    text: 'text-sky-800',
    ring: 'ring-sky-200/80',
    hoverBorder: 'group-hover:border-sky-400',
  },
  blue: {
    border: 'border-blue-500',
    bg: 'bg-blue-50',
    text: 'text-blue-800',
    ring: 'ring-blue-200/80',
    hoverBorder: 'group-hover:border-blue-400',
  },
  indigo: {
    border: 'border-indigo-500',
    bg: 'bg-indigo-50',
    text: 'text-indigo-800',
    ring: 'ring-indigo-200/80',
    hoverBorder: 'group-hover:border-indigo-400',
  },
  violet: {
    border: 'border-violet-500',
    bg: 'bg-violet-50',
    text: 'text-violet-800',
    ring: 'ring-violet-200/80',
    hoverBorder: 'group-hover:border-violet-400',
  },
  purple: {
    border: 'border-purple-500',
    bg: 'bg-purple-50',
    text: 'text-purple-800',
    ring: 'ring-purple-200/80',
    hoverBorder: 'group-hover:border-purple-400',
  },
  fuchsia: {
    border: 'border-fuchsia-500',
    bg: 'bg-fuchsia-50',
    text: 'text-fuchsia-800',
    ring: 'ring-fuchsia-200/80',
    hoverBorder: 'group-hover:border-fuchsia-400',
  },
  pink: {
    border: 'border-pink-500',
    bg: 'bg-pink-50',
    text: 'text-pink-800',
    ring: 'ring-pink-200/80',
    hoverBorder: 'group-hover:border-pink-400',
  },
  rose: {
    border: 'border-rose-500',
    bg: 'bg-rose-50',
    text: 'text-rose-800',
    ring: 'ring-rose-200/80',
    hoverBorder: 'group-hover:border-rose-400',
  },
  slate: {
    border: 'border-slate-500',
    bg: 'bg-slate-50',
    text: 'text-slate-800',
    ring: 'ring-slate-200/80',
    hoverBorder: 'group-hover:border-slate-400',
  },
  gray: {
    border: 'border-slate-500',
    bg: 'bg-slate-50',
    text: 'text-slate-800',
    ring: 'ring-slate-200/80',
    hoverBorder: 'group-hover:border-slate-400',
  },
  success: {
    border: 'border-emerald-500',
    bg: 'bg-emerald-50',
    text: 'text-emerald-800',
    ring: 'ring-emerald-200/80',
    hoverBorder: 'group-hover:border-emerald-400',
  },
  warning: {
    border: 'border-amber-500',
    bg: 'bg-amber-50',
    text: 'text-amber-800',
    ring: 'ring-amber-200/80',
    hoverBorder: 'group-hover:border-amber-400',
  },
  info: {
    border: 'border-blue-500',
    bg: 'bg-blue-50',
    text: 'text-blue-800',
    ring: 'ring-blue-200/80',
    hoverBorder: 'group-hover:border-blue-400',
  },
  destructive: {
    border: 'border-red-500',
    bg: 'bg-red-50',
    text: 'text-red-800',
    ring: 'ring-red-200/80',
    hoverBorder: 'group-hover:border-red-400',
  },
  primary: {
    border: 'border-violet-500',
    bg: 'bg-violet-50',
    text: 'text-violet-800',
    ring: 'ring-violet-200/80',
    hoverBorder: 'group-hover:border-violet-400',
  },
};

function resolveNodeColorStyles(color?: string) {
  if (!color?.trim()) return null;
  const key = color.trim().toLowerCase();
  return NODE_COLOR_STYLES[key] ?? NODE_COLOR_STYLES[getValidBadgeVariant(key)] ?? null;
}

function isCssColor(value: string): boolean {
  return /^#([0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})$/i.test(value.trim()) ||
    /^rgba?\(/i.test(value.trim()) ||
    /^hsla?\(/i.test(value.trim());
}

function PointDot({
  point,
  selected,
  compact = false,
}: {
  point: QuadrantPoint;
  selected: boolean;
  compact?: boolean;
}) {
  const [failed, setFailed] = useState(false);
  const initials = point.label
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? '')
    .join('');
  const rawColor =
    point.color?.trim() ||
    point.badges?.find((b) => b.kind === 'entityType')?.color?.trim() ||
    '';
  const tone = resolveNodeColorStyles(rawColor);
  const cssColor = !tone && rawColor && isCssColor(rawColor) ? rawColor : null;

  return (
    <span
      className={cn(
        'relative flex items-center justify-center overflow-hidden rounded-full border-2 shadow-md transition-transform',
        compact ? 'size-7 @sm:size-8' : 'size-10 @sm:size-11',
        tone
          ? cn(tone.bg, tone.border)
          : !cssColor && 'border-white bg-white dark:border-slate-600 dark:bg-slate-800',
        selected
          ? cn(
              'scale-110 ring-4',
              tone
                ? tone.ring
                : !cssColor &&
                    'border-pitch-violet-500 ring-pitch-violet-200/80 dark:ring-pitch-violet-500/40',
            )
          : cn(
              'group-hover:scale-105',
              tone
                ? tone.hoverBorder
                : !cssColor && 'group-hover:border-pitch-violet-300 dark:group-hover:border-pitch-violet-400',
            ),
      )}
      style={
        cssColor
          ? {
              borderColor: cssColor,
              backgroundColor: `${cssColor}22`,
              color: cssColor,
              boxShadow: selected ? `0 0 0 4px ${cssColor}33` : undefined,
            }
          : undefined
      }
    >
      {!failed && point.image ? (
        <Image
          src={point.image}
          alt=""
          width={compact ? 32 : 44}
          height={compact ? 32 : 44}
          className="size-full object-cover"
          onError={() => setFailed(true)}
          unoptimized
        />
      ) : (
        <span
          className={cn(
            'font-pitch-display font-bold',
            compact ? 'text-[10px]' : 'text-xs',
            tone ? tone.text : !cssColor && 'text-pitch-ink-800',
          )}
          style={cssColor ? { color: cssColor } : undefined}
        >
          {initials || '·'}
        </span>
      )}
    </span>
  );
}

export function QuadrantMatrix({
  title,
  subtitle,
  showTitle = true,
  xAxis,
  yAxis,
  thresholds: thresholdsProp,
  quadrants: quadrantsProp,
  points: pointsProp,
  activeId: controlledId,
  onSelect,
  onPointActivate,
  onPointsChange,
  className,
  hideRoster = false,
  compact = false,
  expanded = false,
  allowMaximize = true,
  showMaximizeButton = false,
  maximizedOpen: maximizedOpenProp,
  onMaximizedOpenChange,
  mode: modeProp = 'view',
  showModeToggle = true,
  showYamlPanel = true,
  xScale,
  yScale,
  xThresholdBands = [],
  yThresholdBands = [],
  onPointContextMenu,
  initialLayoutMode = 'matrix',
  showLayoutToggle = true,
  layoutMode: layoutModeProp,
  onLayoutModeChange,
}: QuadrantMatrixProps) {
  const language = useLanguageStore((s) => s.language) || getDefaultLanguage();
  const defaultLang = getDefaultLanguage();
  const rtl = isRTL(language);
  const contentDir = rtl ? 'rtl' : 'ltr';
  const highLabel =
    getT(TRANSLATION_KEYS.QUADRANT_LABEL_HIGH, language, defaultLang) || 'High';
  const lowLabel =
    getT(TRANSLATION_KEYS.QUADRANT_LABEL_LOW, language, defaultLang) || 'Low';

  const [maximizedOpenUncontrolled, setMaximizedOpenUncontrolled] = useState(false);
  const maximizedOpen = maximizedOpenProp ?? maximizedOpenUncontrolled;
  const setMaximizedOpen = useCallback(
    (open: boolean) => {
      if (maximizedOpenProp === undefined) setMaximizedOpenUncontrolled(open);
      onMaximizedOpenChange?.(open);
    },
    [maximizedOpenProp, onMaximizedOpenChange],
  );
  const [layoutModeUncontrolled, setLayoutModeUncontrolled] = useState<'matrix' | 'list'>(
    initialLayoutMode,
  );
  const layoutMode = layoutModeProp ?? layoutModeUncontrolled;
  const setLayoutMode = useCallback(
    (next: 'matrix' | 'list') => {
      if (layoutModeProp === undefined) setLayoutModeUncontrolled(next);
      onLayoutModeChange?.(next);
    },
    [layoutModeProp, onLayoutModeChange],
  );
  const [uiMode, setUiMode] = useState<'view' | 'edit'>(modeProp === 'edit' ? 'edit' : 'view');
  const isEdit = uiMode === 'edit';
  const isListLayout = layoutMode === 'list';

  const [livePoints, setLivePoints] = useState<QuadrantPoint[]>(() =>
    ensureQuadrantPointIds(pointsProp),
  );
  const [yamlText, setYamlText] = useState(() => dumpQuadrantDataYaml(pointsProp));
  const [yamlError, setYamlError] = useState<string | null>(null);
  const plotRef = useRef<HTMLDivElement>(null);
  const longPressRef = useRef<{ key: string; timer: number; x: number; y: number } | null>(
    null,
  );

  const clearLongPress = useCallback(() => {
    const pending = longPressRef.current;
    if (pending) {
      window.clearTimeout(pending.timer);
      longPressRef.current = null;
    }
  }, []);

  const openPointContextMenu = useCallback(
    (pointId: string, clientX: number, clientY: number) => {
      if (!onPointContextMenu) return;
      onPointContextMenu({ pointId, clientX, clientY });
    },
    [onPointContextMenu],
  );
  const dragKeyRef = useRef<string | null>(null);
  const dragMovedRef = useRef(false);
  const pointerDownPosRef = useRef<{ x: number; y: number } | null>(null);
  /** After a real drag, ignore activate until this timestamp (ms). */
  const suppressActivateUntilRef = useRef(0);
  const lastActivateRef = useRef<{ key: string; at: number } | null>(null);
  const activatePoint = useCallback(
    (key: string) => {
      if (!key) return;
      const now = Date.now();
      if (now < suppressActivateUntilRef.current) return;
      const last = lastActivateRef.current;
      if (last && last.key === key && now - last.at < 400) return;
      lastActivateRef.current = { key, at: now };
      onPointActivate?.(key);
    },
    [onPointActivate],
  );
  const skipYamlSyncRef = useRef(false);
  const livePointsRef = useRef(livePoints);

  useEffect(() => {
    livePointsRef.current = livePoints;
  }, [livePoints]);

  useEffect(() => {
    setUiMode(modeProp === 'edit' ? 'edit' : 'view');
  }, [modeProp]);

  useEffect(() => {
    // Don't clobber in-progress drag from parent onPointsChange echo.
    if (dragKeyRef.current) return;
    const next = ensureQuadrantPointIds(pointsProp);
    setLivePoints(next);
    if (!skipYamlSyncRef.current) {
      setYamlText(dumpQuadrantDataYaml(next));
      setYamlError(null);
    }
    skipYamlSyncRef.current = false;
  }, [pointsProp]);

  const applyYamlText = useCallback(
    (text: string) => {
      setYamlText(text);
      const parsed = parseQuadrantDataListYaml(text);
      if (parsed.errors.length > 0 || parsed.points.length === 0) {
        setYamlError(parsed.errors[0] ?? 'data must include at least one point');
        return;
      }
      setYamlError(null);
      skipYamlSyncRef.current = true;
      const next = ensureQuadrantPointIds(parsed.points);
      setLivePoints(next);
      setYamlText(dumpQuadrantDataYaml(next));
      onPointsChange?.(next);
    },
    [onPointsChange],
  );

  const clientToScores = useCallback((clientX: number, clientY: number) => {
    const el = plotRef.current;
    if (!el) return null;
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    let x = ((clientX - rect.left) / rect.width) * 100;
    let y = (1 - (clientY - rect.top) / rect.height) * 100;
    x = Math.max(0, Math.min(100, x));
    y = Math.max(0, Math.min(100, y));
    if (xScale) x = snapPlotScore(x, xScale);
    else x = Math.round(x);
    if (yScale) y = snapPlotScore(y, yScale);
    else y = Math.round(y);
    return { x, y };
  }, [xScale, yScale]);

  const moveDraggedPoint = useCallback(
    (clientX: number, clientY: number) => {
      const key = dragKeyRef.current;
      if (!key) return;
      const scores = clientToScores(clientX, clientY);
      if (!scores) return;

      const prev = livePointsRef.current;
      const next = prev.map((point, index) =>
        pointKey(point, index) === key ? { ...point, x: scores.x, y: scores.y } : point,
      );
      livePointsRef.current = next;
      setLivePoints(next);
      if (showYamlPanel) {
        setYamlText(dumpQuadrantDataYaml(next));
        setYamlError(null);
      }
      onPointsChange?.(next);
    },
    [clientToScores, onPointsChange, showYamlPanel],
  );

  /** Stop the point following the cursor (safe in capture phase — keeps moved flags for the target). */
  const stopDragTracking = useCallback(() => {
    dragKeyRef.current = null;
  }, []);

  /** Finish a press/drag gesture; optionally suppress card-open after a real move. */
  const finishPointerGesture = useCallback((didMove: boolean) => {
    if (didMove) suppressActivateUntilRef.current = Date.now() + 450;
    dragKeyRef.current = null;
    pointerDownPosRef.current = null;
    dragMovedRef.current = false;
  }, []);

  useEffect(() => {
    if (!isEdit) return;
    const onMove = (event: PointerEvent) => {
      if (!dragKeyRef.current) return;
      event.preventDefault();
      const start = pointerDownPosRef.current;
      if (start) {
        const dx = event.clientX - start.x;
        const dy = event.clientY - start.y;
        if (dx * dx + dy * dy > DRAG_ACTIVATE_SLOP_PX_SQ) {
          dragMovedRef.current = true;
        }
      }
      moveDraggedPoint(event.clientX, event.clientY);
    };
    // Capture: unstick drag even when the point button stopPropagates pointerup.
    const onUpCapture = () => {
      stopDragTracking();
    };
    // Bubble: if the point handler never ran (pointer released off-target), clear leftover gesture state.
    const onUpBubble = () => {
      if (pointerDownPosRef.current == null) return;
      finishPointerGesture(dragMovedRef.current);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUpCapture, true);
    window.addEventListener('pointercancel', onUpCapture, true);
    window.addEventListener('pointerup', onUpBubble);
    window.addEventListener('pointercancel', onUpBubble);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUpCapture, true);
      window.removeEventListener('pointercancel', onUpCapture, true);
      window.removeEventListener('pointerup', onUpBubble);
      window.removeEventListener('pointercancel', onUpBubble);
    };
  }, [finishPointerGesture, isEdit, moveDraggedPoint, stopDragTracking]);

  const points = livePoints;
  const thresholds: QuadrantThresholds = {
    x: Number.isFinite(thresholdsProp?.x) ? Number(thresholdsProp?.x) : 50,
    y: Number.isFinite(thresholdsProp?.y) ? Number(thresholdsProp?.y) : 50,
  };

  const xLabel = xAxis?.label?.trim() || 'X';
  const yLabel = yAxis?.label?.trim() || 'Y';
  const xLow = xAxis?.low?.trim() || lowLabel;
  const xHigh = xAxis?.high?.trim() || highLabel;
  const yLow = yAxis?.low?.trim() || lowLabel;
  const yHigh = yAxis?.high?.trim() || highLabel;

  const cornerBandLabel = useCallback(
    (xPlot: number, yPlot: number) => {
      const yBand = findAxisThresholdBandAtPlot(yThresholdBands, yPlot);
      const xBand = findAxisThresholdBandAtPlot(xThresholdBands, xPlot);
      if (yBand?.label && xBand?.label) return `${yBand.label} · ${xBand.label}`;
      if (yBand?.label) return yBand.label;
      if (xBand?.label) return xBand.label;
      return null;
    },
    [xThresholdBands, yThresholdBands],
  );

  const xAxisScaleGradient = useMemo(
    () => buildAxisScaleGradient(xThresholdBands, 'x'),
    [xThresholdBands],
  );
  const yAxisScaleGradient = useMemo(
    () => buildAxisScaleGradient(yThresholdBands, 'y'),
    [yThresholdBands],
  );

  const corners = useMemo(() => {
    const withAxisCopy = (
      xPlot: number,
      yPlot: number,
      fallback: QuadrantCornerCopy,
      description: string,
    ): QuadrantCornerCopy => {
      const bandTitle = cornerBandLabel(xPlot, yPlot);
      if (bandTitle) return { label: bandTitle };
      return { label: fallback.label, description };
    };

    const axisDefaults: Record<QuadrantCornerKey, QuadrantCornerCopy> = {
      topLeft: withAxisCopy(
        25,
        75,
        DEFAULT_CORNERS.topLeft,
        `${highLabel} ${yLabel} · ${lowLabel} ${xLabel}`,
      ),
      topRight: withAxisCopy(
        75,
        75,
        DEFAULT_CORNERS.topRight,
        `${highLabel} ${yLabel} · ${highLabel} ${xLabel}`,
      ),
      bottomLeft: withAxisCopy(
        25,
        25,
        DEFAULT_CORNERS.bottomLeft,
        `${lowLabel} ${yLabel} · ${lowLabel} ${xLabel}`,
      ),
      bottomRight: withAxisCopy(
        75,
        25,
        DEFAULT_CORNERS.bottomRight,
        `${lowLabel} ${yLabel} · ${highLabel} ${xLabel}`,
      ),
    };
    const merged = { ...axisDefaults };
    for (const key of CORNER_ORDER) {
      const override = quadrantsProp?.[key];
      if (override?.label || override?.description) {
        merged[key] = {
          label: override.label?.trim() || axisDefaults[key].label,
          description: override.description?.trim() || axisDefaults[key].description,
          color: override.color,
        };
      }
    }
    return merged;
  }, [cornerBandLabel, highLabel, lowLabel, quadrantsProp, xLabel, yLabel]);

  const [uncontrolledId, setUncontrolledId] = useState('');
  const [hoveredId, setHoveredId] = useState<string | null>(null);

  const activeId = controlledId ?? uncontrolledId;
  const select = (id: string) => {
    onSelect?.(id);
    if (controlledId === undefined) setUncontrolledId(id);
  };
  const clearSelection = useCallback(() => {
    setHoveredId(null);
    if (controlledId === undefined) setUncontrolledId('');
    onSelect?.('');
  }, [controlledId, onSelect]);

  useEffect(() => {
    if (!activeId && !hoveredId) return;
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target as Element | null;
      if (target?.closest?.('[data-quadrant-point]')) return;
      if (target?.closest?.('[data-quadrant-point-context-menu]')) return;
      clearSelection();
    };
    document.addEventListener('pointerdown', onPointerDown);
    return () => document.removeEventListener('pointerdown', onPointerDown);
  }, [activeId, hoveredId, clearSelection]);

  const active = useMemo(() => {
    if (!activeId) return undefined;
    const indexed = points.map((p, i) => ({ point: p, key: pointKey(p, i) }));
    return indexed.find((row) => row.key === activeId)?.point;
  }, [activeId, points]);

  const activeKey = useMemo(() => {
    if (!activeId) return '';
    const idx = points.findIndex((p, i) => pointKey(p, i) === activeId || p === active);
    return idx >= 0 ? pointKey(points[idx]!, idx) : activeId;
  }, [active, activeId, points]);

  const byCorner = useMemo(() => {
    const map: Record<QuadrantCornerKey, Array<{ point: QuadrantPoint; key: string }>> = {
      topLeft: [],
      topRight: [],
      bottomLeft: [],
      bottomRight: [],
    };
    points.forEach((point, index) => {
      const key = pointKey(point, index);
      map[resolveQuadrantCorner(point.x, point.y, thresholds)].push({ point, key });
    });
    return map;
  }, [points, thresholds]);

  const listByCorner = useMemo(() => {
    const map: Record<QuadrantListCornerKey, QuadrantListRow[]> = {
      topLeft: [],
      topRight: [],
      bottomLeft: [],
      bottomRight: [],
    };
    for (const corner of CORNER_ORDER) {
      map[corner] = byCorner[corner].map(({ point, key }) => ({ key, point }));
    }
    return map;
  }, [byCorner]);

  const listCornerMeta = useMemo(() => {
    const axisTitle = (
      yLevel: string,
      xLevel: string,
    ) => `${yLabel}: ${yLevel} · ${xLabel}: ${xLevel}`;
    const axisTitles: Record<QuadrantListCornerKey, string> = {
      topLeft: axisTitle(yHigh, xLow),
      topRight: axisTitle(yHigh, xHigh),
      bottomLeft: axisTitle(yLow, xLow),
      bottomRight: axisTitle(yLow, xHigh),
    };
    const meta: Record<QuadrantListCornerKey, { label: string; description?: string }> = {
      topLeft: {
        label: axisTitles.topLeft,
        description: corners.topLeft.description || corners.topLeft.label,
      },
      topRight: {
        label: axisTitles.topRight,
        description: corners.topRight.description || corners.topRight.label,
      },
      bottomLeft: {
        label: axisTitles.bottomLeft,
        description: corners.bottomLeft.description || corners.bottomLeft.label,
      },
      bottomRight: {
        label: axisTitles.bottomRight,
        description: corners.bottomRight.description || corners.bottomRight.label,
      },
    };
    return meta;
  }, [corners, xHigh, xLabel, xLow, yHigh, yLabel, yLow]);

  const movePointToCorner = useCallback(
    (key: string, corner: QuadrantListCornerKey, insertIndex: number) => {
      if (!onPointsChange) return;
      const current = livePointsRef.current;
      const movingIdx = current.findIndex((point, index) => pointKey(point, index) === key);
      if (movingIdx < 0) return;

      const source = current[movingIdx];
      const sourceCorner = resolveQuadrantCorner(source.x, source.y, thresholds);
      let nextPoint = source;
      if (sourceCorner !== corner) {
        let center = cornerCenterPlot(corner, thresholds);
        if (xScale) center = { ...center, x: snapPlotScore(center.x, xScale) };
        if (yScale) center = { ...center, y: snapPlotScore(center.y, yScale) };
        center = { x: clampScore(center.x), y: clampScore(center.y) };
        nextPoint = { ...source, x: center.x, y: center.y };
      }

      const others = current.filter((_, index) => index !== movingIdx);
      const cornerSlots: number[] = [];
      others.forEach((point, index) => {
        if (resolveQuadrantCorner(point.x, point.y, thresholds) === corner) {
          cornerSlots.push(index);
        }
      });

      const clamped = Math.max(0, Math.min(Math.floor(insertIndex), cornerSlots.length));
      let next: QuadrantPoint[];
      if (cornerSlots.length === 0) {
        next = [...others, nextPoint];
      } else if (clamped <= 0) {
        const at = cornerSlots[0];
        next = [...others.slice(0, at), nextPoint, ...others.slice(at)];
      } else if (clamped >= cornerSlots.length) {
        const at = cornerSlots[cornerSlots.length - 1] + 1;
        next = [...others.slice(0, at), nextPoint, ...others.slice(at)];
      } else {
        const at = cornerSlots[clamped];
        next = [...others.slice(0, at), nextPoint, ...others.slice(at)];
      }

      skipYamlSyncRef.current = true;
      setLivePoints(next);
      setYamlText(dumpQuadrantDataYaml(next));
      setYamlError(null);
      onPointsChange(next);
    },
    [onPointsChange, thresholds, xScale, yScale],
  );

  const activeCorner = active
    ? resolveQuadrantCorner(active.x, active.y, thresholds)
    : null;

  const plotMaxClass = compact
    ? PLOT_MAX_WIDTH_COMPACT
    : expanded
      ? PLOT_MAX_WIDTH_EXPANDED
      : PLOT_MAX_WIDTH;

  return (
    <>
    <div
      dir={contentDir}
      className={cn(
        '@container mx-auto w-full min-w-0',
        expanded
          ? 'flex h-full max-w-none flex-col'
          : compact && !isEdit
            ? 'max-w-lg'
            : 'max-w-4xl',
        className,
      )}
    >
      {(showTitle && (title || subtitle)) ||
      showLayoutToggle ||
      showModeToggle ||
      (allowMaximize && showMaximizeButton) ? (
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div className="min-w-0 flex-1">
            {showTitle && (title || subtitle) ? (
              <div className={cn('text-start @sm:text-center', compact ? '' : '')}>
                {title ? (
                  <h3
                    dir="auto"
                    className={cn(
                      'font-pitch-display font-bold tracking-tight text-slate-900 dark:text-slate-50',
                      compact ? 'text-base @sm:text-lg' : 'text-xl @sm:text-2xl',
                    )}
                  >
                    {title}
                  </h3>
                ) : null}
                {subtitle ? (
                  <p
                    dir="auto"
                    className={cn(
                      'text-slate-600 dark:text-slate-400',
                      compact ? 'mt-1 max-w-sm text-xs' : 'mt-2 max-w-2xl text-sm @sm:text-base',
                      '@sm:mx-auto',
                    )}
                  >
                    {subtitle}
                  </p>
                ) : null}
              </div>
            ) : null}
          </div>
          {showLayoutToggle || showModeToggle || (allowMaximize && showMaximizeButton) ? (
            <div dir="ltr" className="flex shrink-0 flex-wrap items-center gap-2">
              {showLayoutToggle ? (
                <div className="flex items-center gap-0.5 rounded-full p-0.5">
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    onClick={() => setLayoutMode('matrix')}
                    className={cn(
                      'h-8 w-8 min-h-8 min-w-8 rounded-full p-0 shadow-none @sm:h-9 @sm:w-9',
                      layoutMode === 'matrix'
                        ? 'bg-slate-800 text-white hover:bg-slate-700 hover:text-white dark:bg-white dark:text-slate-900 dark:hover:bg-slate-100 dark:hover:text-slate-900'
                        : 'text-slate-500 hover:bg-white hover:text-slate-800 dark:text-slate-400 dark:hover:bg-white/10 dark:hover:text-slate-100',
                    )}
                    aria-pressed={layoutMode === 'matrix'}
                    aria-label="Matrix layout"
                    title="Matrix"
                  >
                    <Grid3X3 className="h-4 w-4" />
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    onClick={() => setLayoutMode('list')}
                    className={cn(
                      'h-8 w-8 min-h-8 min-w-8 rounded-full p-0 shadow-none @sm:h-9 @sm:w-9',
                      layoutMode === 'list'
                        ? 'bg-slate-800 text-white hover:bg-slate-700 hover:text-white dark:bg-white dark:text-slate-900 dark:hover:bg-slate-100 dark:hover:text-slate-900'
                        : 'text-slate-500 hover:bg-white hover:text-slate-800 dark:text-slate-400 dark:hover:bg-white/10 dark:hover:text-slate-100',
                    )}
                    aria-pressed={layoutMode === 'list'}
                    aria-label="List layout"
                    title="List"
                  >
                    <List className="h-4 w-4" />
                  </Button>
                </div>
              ) : null}
              {showModeToggle ? (
                <div className="flex items-center gap-0.5 rounded-full p-0.5">
                  {(['view', 'edit'] as const).map((option) => (
                    <Button
                      key={option}
                      type="button"
                      variant="ghost"
                      onClick={() => setUiMode(option)}
                      className={cn(
                        'h-8 rounded-full px-3 text-[11px] font-semibold uppercase tracking-wide shadow-none @sm:h-9',
                        uiMode === option
                          ? 'bg-slate-800 text-white hover:bg-slate-700 hover:text-white dark:bg-white dark:text-slate-900 dark:hover:bg-slate-100 dark:hover:text-slate-900'
                          : 'text-slate-500 hover:bg-white hover:text-slate-800 dark:text-slate-400 dark:hover:bg-white/10 dark:hover:text-slate-100',
                      )}
                      aria-pressed={uiMode === option}
                    >
                      {option}
                    </Button>
                  ))}
                </div>
              ) : null}
              {allowMaximize && (showMaximizeButton || showLayoutToggle) ? (
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  onClick={() => setMaximizedOpen(true)}
                  className={cn(
                    'h-8 w-8 min-h-8 min-w-8 rounded-full p-0 shadow-none @sm:h-9 @sm:w-9',
                    'text-slate-500 hover:bg-white hover:text-slate-800 dark:text-slate-400 dark:hover:bg-white/10 dark:hover:text-slate-100',
                  )}
                  aria-label="Maximize quadrant"
                  title="Maximize"
                >
                  <Maximize2 className="h-4 w-4" />
                </Button>
              ) : null}
            </div>
          ) : null}
        </div>
      ) : null}

      <div
        className={cn(
          isEdit && showYamlPanel && 'grid gap-4',
          expanded && 'flex min-h-0 flex-1 flex-col',
        )}
      >
      <div
        className={cn(
          'group/matrix relative',
          MATRIX_SHELL,
          compact && 'rounded-2xl p-3 shadow-md @sm:p-4 @lg:p-4',
          expanded && 'flex min-h-0 flex-1 flex-col justify-center',
        )}
      >
        {isListLayout ? (
          <QuadrantListBoard
            byCorner={listByCorner}
            cornerMeta={listCornerMeta}
            axisInfo={{
              xLabel,
              yLabel,
              xHighLabel: xHigh,
              xLowLabel: xLow,
              yHighLabel: yHigh,
              yLowLabel: yLow,
              thresholds,
            }}
            isEdit={isEdit}
            activeKey={activeKey}
            onSelect={(key) => {
              select(key);
              activatePoint(key);
            }}
            onMoveToCorner={isEdit && onPointsChange ? movePointToCorner : undefined}
            className="pt-2"
          />
        ) : null}
        {/*
          Frame fits parent width; square uses remaining space after Y gutter so
          labels never paint outside the shell.
        */}
        <div
          dir="ltr"
          className={cn(
            'mx-auto grid w-full min-w-0 grid-cols-[auto_minmax(0,1fr)] grid-rows-[minmax(0,auto)_auto] items-stretch gap-x-1.5 gap-y-1.5',
            plotMaxClass,
            isListLayout && 'hidden',
          )}
        >
          {/* Y axis — labels contained in a fixed gutter; scale flush to plot. */}
          <div className="flex min-h-0 max-w-[4.5rem] flex-row items-stretch gap-1 self-stretch">
            <div className="relative flex h-full min-h-0 w-[3.25rem] shrink-0 flex-col items-end justify-between gap-1 overflow-hidden py-0.5">
              <span className={cn(AXIS_TICK, 'max-w-full truncate tabular-nums')}>{yHigh}</span>
              <span
                dir="auto"
                className={cn(AXIS_TITLE, 'max-h-[40%] rotate-180 truncate text-xs @sm:text-sm')}
                style={{ writingMode: 'vertical-rl' }}
              >
                {yLabel}
              </span>
              <span className={cn(AXIS_TICK, 'max-w-full truncate tabular-nums')}>{yLow}</span>
              {yThresholdBands.map((band) => {
                const lo = Math.min(band.fromPlot, band.toPlot);
                const hi = Math.max(band.fromPlot, band.toPlot);
                const mid = (lo + hi) / 2;
                return (
                  <span
                    key={`${band.label}-${band.fromPlot}-${band.toPlot}`}
                    dir="auto"
                    className="pointer-events-none absolute end-0 max-w-full -translate-y-1/2 truncate text-end text-[9px] font-semibold leading-none text-indigo-700 dark:text-indigo-300"
                    style={{ bottom: `${mid}%` }}
                    title={band.label}
                  >
                    {band.label}
                  </span>
                );
              })}
            </div>
            {yThresholdBands.length > 0 ? (
              <div
                className="h-full w-1.5 shrink-0 self-stretch overflow-hidden rounded-full @sm:w-2"
                style={{ backgroundImage: yAxisScaleGradient }}
                aria-hidden
              />
            ) : null}
          </div>

          <div
            ref={plotRef}
            className={cn(
              // Soft vh cap — a bit shorter than the max-w budget so tall screens stay airy.
              'relative aspect-square w-full min-w-0 max-w-full max-h-[min(100%,calc(100dvh-16rem))] touch-none',
              expanded && 'max-h-[min(100%,calc(100dvh-10rem))]',
              compact && 'max-h-[min(100%,calc(100dvh-18rem))]',
              isEdit && 'cursor-crosshair',
            )}
          >
            <div
              className={cn(
                'absolute inset-0 grid grid-cols-2 grid-rows-2',
                compact ? 'gap-1.5' : 'gap-2 @sm:gap-3',
              )}
            >
              {CORNER_ORDER.map((key) => {
                const tone = CORNER_TONE[key];
                const copy = corners[key];
                return (
                  <div
                    key={key}
                    className={cn(
                      'relative overflow-hidden border bg-white/80 dark:bg-slate-800/55',
                      compact ? 'rounded-xl' : 'rounded-2xl',
                      tone.border,
                    )}
                  >
                    <div
                      className={cn(
                        'pointer-events-none absolute inset-x-0 top-0 z-[1]',
                        compact ? 'px-2 pt-2' : 'px-2.5 pt-2.5 @sm:px-3.5 @sm:pt-3.5',
                      )}
                    >
                      <p
                        dir="auto"
                        className={cn(
                          'font-pitch-display font-bold tracking-[0.08em] underline decoration-1 underline-offset-4',
                          !rtl && 'uppercase',
                          compact ? 'text-[10px]' : 'text-[11px] @sm:text-xs',
                          'text-start',
                          tone.label,
                        )}
                      >
                        {copy.label}
                      </p>
                      {copy.description ? (
                        <p
                          dir="auto"
                          className={cn(
                            'mt-1 text-start text-slate-500 dark:text-slate-400',
                            compact
                              ? 'line-clamp-2 text-[9px] leading-tight'
                              : 'hidden text-[10px] @sm:block',
                          )}
                        >
                          {copy.description}
                        </p>
                      ) : null}
                    </div>
                  </div>
                );
              })}
            </div>

            <div
              aria-hidden
              className={cn(
                'pointer-events-none absolute left-1/2 top-1/2 z-[2] -translate-x-1/2 -translate-y-1/2',
                compact ? 'size-10 @sm:size-12' : 'size-14 @sm:size-[4.5rem]',
              )}
            >
              <svg viewBox="0 0 100 100" className="size-full drop-shadow-sm">
                <ellipse cx="50" cy="26" rx="16" ry="24" fill={PETAL_FILLS.topLeft} />
                <ellipse cx="74" cy="50" rx="24" ry="16" fill={PETAL_FILLS.topRight} />
                <ellipse cx="50" cy="74" rx="16" ry="24" fill={PETAL_FILLS.bottomLeft} />
                <ellipse cx="26" cy="50" rx="24" ry="16" fill={PETAL_FILLS.bottomRight} />
                <circle cx="50" cy="50" r="14" className="fill-white dark:fill-slate-200" />
              </svg>
            </div>

            <div className="absolute inset-0 z-[3]">
              {points.map((point, index) => {
                const key = pointKey(point, index);
                const selected = key === activeKey;
                const showTip = hoveredId === key || selected;
                return (
                  <motion.button
                    key={key}
                    type="button"
                    data-quadrant-point={key}
                    className={cn(
                      'group absolute -translate-x-1/2 translate-y-1/2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pitch-violet-400 focus-visible:ring-offset-2',
                      isEdit && 'cursor-grab active:cursor-grabbing',
                      showTip ? 'z-20' : 'z-10',
                    )}
                    style={{
                      left: `${clampScore(point.x)}%`,
                      bottom: `${clampScore(point.y)}%`,
                    }}
                    initial={{ opacity: 0, scale: 0.6 }}
                    animate={{ opacity: 1, scale: 1 }}
                    transition={{ delay: index * 0.04, duration: 0.3 }}
                    onClick={(event) => {
                      event.stopPropagation();
                      // Edit mode uses pointerup (click is suppressed by pointerdown preventDefault).
                      if (isEdit) return;
                      const suppressActivate = dragMovedRef.current;
                      dragMovedRef.current = false;
                      select(key);
                      if (!suppressActivate) activatePoint(key);
                    }}
                    onContextMenu={(event) => {
                      if (!onPointContextMenu) return;
                      event.preventDefault();
                      event.stopPropagation();
                      clearLongPress();
                      select(key);
                      openPointContextMenu(key, event.clientX, event.clientY);
                    }}
                    onPointerDown={(event) => {
                      event.stopPropagation();
                      if (isEdit) {
                        if (event.button !== 0) return;
                        event.preventDefault();
                        dragMovedRef.current = false;
                        pointerDownPosRef.current = { x: event.clientX, y: event.clientY };
                        dragKeyRef.current = key;
                        select(key);
                        try {
                          (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
                        } catch {
                          /* ignore */
                        }
                        return;
                      }
                      if (
                        onPointContextMenu &&
                        event.button === 0 &&
                        (event.pointerType === 'touch' || event.pointerType === 'pen')
                      ) {
                        clearLongPress();
                        const startX = event.clientX;
                        const startY = event.clientY;
                        const timer = window.setTimeout(() => {
                          longPressRef.current = null;
                          select(key);
                          openPointContextMenu(key, startX, startY);
                        }, 500);
                        longPressRef.current = { key, timer, x: startX, y: startY };
                      }
                    }}
                    onPointerMove={(event) => {
                      if (isEdit && dragKeyRef.current === key) {
                        const start = pointerDownPosRef.current;
                        if (start) {
                          const dx = event.clientX - start.x;
                          const dy = event.clientY - start.y;
                          if (dx * dx + dy * dy > DRAG_ACTIVATE_SLOP_PX_SQ) {
                            dragMovedRef.current = true;
                          }
                        }
                        return;
                      }
                      const pending = longPressRef.current;
                      if (!pending || pending.key !== key) return;
                      const dx = event.clientX - pending.x;
                      const dy = event.clientY - pending.y;
                      if (dx * dx + dy * dy > 36) clearLongPress();
                    }}
                    onPointerUp={(event) => {
                      clearLongPress();
                      if (!isEdit) return;
                      event.stopPropagation();
                      const start = pointerDownPosRef.current;
                      let moved = dragMovedRef.current;
                      if (!moved && start) {
                        const dx = event.clientX - start.x;
                        const dy = event.clientY - start.y;
                        moved = dx * dx + dy * dy > DRAG_ACTIVATE_SLOP_PX_SQ;
                      }
                      try {
                        (event.currentTarget as HTMLElement).releasePointerCapture(event.pointerId);
                      } catch {
                        /* ignore */
                      }
                      finishPointerGesture(moved);
                      // Open card only on a true tap (not after drag / drop).
                      if (!moved) activatePoint(key);
                    }}
                    onPointerCancel={(event) => {
                      clearLongPress();
                      if (!isEdit) return;
                      try {
                        (event.currentTarget as HTMLElement).releasePointerCapture(event.pointerId);
                      } catch {
                        /* ignore */
                      }
                      finishPointerGesture(dragMovedRef.current);
                    }}
                    onMouseEnter={() => setHoveredId(key)}
                    onMouseLeave={() => setHoveredId(null)}
                    onFocus={() => setHoveredId(key)}
                    onBlur={() => setHoveredId(null)}
                    aria-pressed={selected}
                    aria-label={`${point.label}: ${xLabel} ${point.x}, ${yLabel} ${point.y}${isEdit ? ' (draggable)' : ''}`}
                  >
                    <PointDot point={point} selected={selected} compact={compact} />
                    <AnimatePresence>
                      {showTip ? (
                        <motion.span
                          initial={{ opacity: 0, y: 6 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, y: 4 }}
                          className={cn(
                            'pointer-events-none absolute bottom-[calc(100%+0.4rem)] left-1/2 z-30 w-max -translate-x-1/2 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-center shadow-lg dark:border-slate-600 dark:bg-slate-900',
                            compact ? 'max-w-[12rem]' : 'max-w-[16rem]',
                          )}
                        >
                          <span className="block text-[11px] font-bold text-pitch-ink-900 dark:text-slate-50">
                            {point.label}
                          </span>
                          {point.detail ? (
                            <span className="block truncate text-[10px] text-pitch-ink-500 dark:text-slate-400">
                              {point.detail}
                            </span>
                          ) : null}
                          <PointTooltipBadges badges={point.badges} rtl={rtl} />
                          {(() => {
                            const xBand = findAxisThresholdBandAtPlot(xThresholdBands, point.x);
                            const yBand = findAxisThresholdBandAtPlot(yThresholdBands, point.y);
                            if (!xBand && !yBand) return null;
                            return (
                              <span className="mt-1 flex flex-wrap justify-center gap-1">
                                {yBand ? (
                                  <span
                                    className="rounded-full border px-1.5 py-0 text-[9px] font-semibold"
                                    style={{
                                      color: resolveThresholdColor(yBand.color),
                                      borderColor: resolveThresholdColor(yBand.color),
                                    }}
                                  >
                                    {yBand.label}
                                  </span>
                                ) : null}
                                {xBand ? (
                                  <span
                                    className="rounded-full border px-1.5 py-0 text-[9px] font-semibold"
                                    style={{
                                      color: resolveThresholdColor(xBand.color),
                                      borderColor: resolveThresholdColor(xBand.color),
                                    }}
                                  >
                                    {xBand.label}
                                  </span>
                                ) : null}
                              </span>
                            );
                          })()}
                          <span
                            className={cn(
                              'mt-0.5 block font-pitch-mono text-[10px] tabular-nums',
                              isEdit ? 'text-pitch-violet-600' : 'text-pitch-ink-500',
                            )}
                          >
                            {xLabel}{' '}
                            {xScale
                              ? formatAxisValue(plotScoreToValue(point.x, xScale), xScale)
                              : point.x}
                            {' · '}
                            {yLabel}{' '}
                            {yScale
                              ? formatAxisValue(plotScoreToValue(point.y, yScale), yScale)
                              : point.y}
                          </span>
                        </motion.span>
                      ) : null}
                    </AnimatePresence>
                  </motion.button>
                );
              })}
            </div>
          </div>

          {/* Spacer under Y axis column */}
          <div aria-hidden className="min-h-0" />

          {/* X axis — stays inside plot column; labels under the scale, truncated. */}
          <div className="flex w-full min-w-0 flex-col gap-0.5 overflow-hidden pt-0.5">
            {xThresholdBands.length > 0 ? (
              <div
                className="h-1.5 w-full overflow-hidden rounded-full @sm:h-2"
                style={{ backgroundImage: xAxisScaleGradient }}
                aria-hidden
              />
            ) : null}
            <div className="relative h-4 w-full min-w-0">
              {xThresholdBands.map((band) => {
                const lo = Math.min(band.fromPlot, band.toPlot);
                const hi = Math.max(band.fromPlot, band.toPlot);
                const mid = (lo + hi) / 2;
                return (
                  <span
                    key={`${band.label}-${band.fromPlot}-${band.toPlot}`}
                    dir="auto"
                    className="absolute top-0 max-w-[36%] -translate-x-1/2 truncate text-center text-[9px] font-semibold leading-4 text-indigo-700 dark:text-indigo-300 @sm:text-[10px]"
                    style={{ left: `${mid}%` }}
                    title={band.label}
                  >
                    {band.label}
                  </span>
                );
              })}
            </div>
            <div className="flex min-w-0 items-center justify-between gap-1 px-0.5">
              <span className={cn(AXIS_TICK, 'shrink-0 truncate tabular-nums')}>{xLow}</span>
              <span
                dir="auto"
                className={cn(AXIS_TITLE, 'min-w-0 truncate text-center text-xs @sm:text-sm')}
              >
                {xLabel}
              </span>
              <span className={cn(AXIS_TICK, 'shrink-0 truncate tabular-nums')}>{xHigh}</span>
            </div>
          </div>
        </div>

        {active && activeCorner && !isListLayout ? (
          <div
            className={cn(
              'flex flex-wrap items-center gap-3 rounded-2xl border border-slate-200 bg-white/90 dark:border-slate-700 dark:bg-slate-900/90',
              compact ? 'mt-3 px-3 py-2' : 'mt-5 px-4 py-3',
            )}
          >
            <span
              dir="auto"
              className={cn(
                'rounded-full px-2.5 py-1 text-[10px] font-bold tracking-wide',
                !rtl && 'uppercase',
                CORNER_TONE[activeCorner].chip,
              )}
            >
              {corners[activeCorner].label}
            </span>
            <div
              className={cn(
                'min-w-0 flex-1 text-start text-pitch-ink-700 dark:text-slate-300',
                compact ? 'text-xs' : 'text-sm',
              )}
            >
              <span dir="auto" className="font-semibold text-pitch-ink-900 dark:text-slate-50">
                {active.label}
              </span>
              {active.detail ? (
                <>
                  <span className="text-pitch-ink-400 dark:text-slate-500"> · </span>
                  <span dir="auto">{active.detail}</span>
                </>
              ) : null}
              <span className="ms-2 font-pitch-mono text-[11px] tabular-nums text-pitch-ink-500 dark:text-slate-400">
                {yLabel}{' '}
                {yScale ? formatAxisValue(plotScoreToValue(active.y, yScale), yScale) : active.y}
                {' · '}
                {xLabel}{' '}
                {xScale ? formatAxisValue(plotScoreToValue(active.x, xScale), xScale) : active.x}
              </span>
              {(() => {
                const xBand = findAxisThresholdBandAtPlot(xThresholdBands, active.x);
                const yBand = findAxisThresholdBandAtPlot(yThresholdBands, active.y);
                if (!xBand && !yBand) return null;
                return (
                  <div className="mt-1.5 flex flex-wrap gap-1">
                    {yBand ? (
                      <span
                        className="rounded-full border px-1.5 py-0 text-[9px] font-semibold"
                        style={{
                          color: resolveThresholdColor(yBand.color),
                          borderColor: resolveThresholdColor(yBand.color),
                        }}
                      >
                        {yBand.label}
                      </span>
                    ) : null}
                    {xBand ? (
                      <span
                        className="rounded-full border px-1.5 py-0 text-[9px] font-semibold"
                        style={{
                          color: resolveThresholdColor(xBand.color),
                          borderColor: resolveThresholdColor(xBand.color),
                        }}
                      >
                        {xBand.label}
                      </span>
                    ) : null}
                  </div>
                );
              })()}
              {active.badges?.length ? (
                <div dir={contentDir} className="mt-1.5 flex flex-wrap gap-1">
                  {active.badges.map((badge) => (
                    <Badge
                      key={`${badge.kind}-${badge.label}`}
                      variant={getValidBadgeVariant(badge.color)}
                      className={cn(
                        'px-1.5 py-0 text-[9px] font-semibold tracking-wide',
                        !rtl && 'uppercase',
                      )}
                    >
                      <span dir="auto">{badge.label}</span>
                    </Badge>
                  ))}
                </div>
              ) : null}
            </div>
          </div>
        ) : null}
      </div>

      {isEdit && showYamlPanel ? (
        <div
          dir="ltr"
          className="flex min-h-0 flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white text-left shadow-sm dark:border-slate-700 dark:bg-slate-900"
        >
          <div className="flex items-center justify-between gap-2 border-b border-slate-200 px-3 py-2 dark:border-slate-700">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-700 dark:text-slate-200">
                Data YAML
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Drag nodes or edit scores — list stays in sync.
              </p>
            </div>
            <span className="rounded-full bg-pitch-violet-50 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-pitch-violet-700 dark:bg-pitch-violet-500/20 dark:text-pitch-violet-200">
              edit
            </span>
          </div>
          <Textarea
            value={yamlText}
            onChange={(event) => applyYamlText(event.target.value)}
            spellCheck={false}
            dir="ltr"
            className={cn(
              'min-h-[16rem] flex-1 resize-y rounded-none border-0 bg-slate-50 font-mono text-xs leading-relaxed dark:bg-slate-950 dark:text-slate-200',
              'focus-visible:ring-0 focus-visible:ring-offset-0',
              yamlError && 'bg-rose-50/80 dark:bg-rose-950/40',
            )}
            aria-label="Quadrant data YAML"
          />
          {yamlError ? (
            <p className="border-t border-rose-200 bg-rose-50 px-3 py-2 text-[11px] text-rose-700 dark:border-rose-900 dark:bg-rose-950/50 dark:text-rose-300">
              {yamlError}
            </p>
          ) : (
            <p className="border-t border-slate-200 px-3 py-1.5 text-[11px] text-slate-500 dark:border-slate-700 dark:text-slate-400">
              {points.length} point{points.length === 1 ? '' : 's'} · x/y are 0–100
            </p>
          )}
        </div>
      ) : null}
      </div>

      {!hideRoster && !isListLayout ? (
        <div className="mt-6 grid gap-3 @sm:grid-cols-2">
          {CORNER_ORDER.map((key) => {
            const people = byCorner[key];
            const tone = CORNER_TONE[key];
            const copy = corners[key];
            return (
              <div
                key={key}
                className={cn('rounded-2xl border bg-white/70 p-3.5 dark:bg-slate-900/70', tone.border)}
              >
                <p
                  dir="auto"
                  className={cn(
                    'font-pitch-display text-xs font-bold tracking-wide text-start',
                    !rtl && 'uppercase',
                    tone.label,
                  )}
                >
                  {copy.label}
                </p>
                {copy.description ? (
                  <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">{copy.description}</p>
                ) : null}
                <ul className="mt-3 flex flex-wrap gap-1.5">
                  {people.length === 0 ? (
                    <li className="text-[11px] italic text-slate-400 dark:text-slate-500">
                      No points in this quadrant
                    </li>
                  ) : (
                    people.map(({ point, key: rowKey }) => {
                      const selected = rowKey === activeKey;
                      return (
                        <li key={rowKey}>
                          <button
                            type="button"
                            data-quadrant-point={rowKey}
                            onClick={() => {
                              select(rowKey);
                              activatePoint(rowKey);
                            }}
                            className={cn(
                              'rounded-full px-2.5 py-1 text-[11px] font-semibold transition-colors',
                              selected
                                ? 'bg-pitch-violet-600 text-white'
                                : 'bg-slate-100 text-pitch-ink-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700',
                            )}
                          >
                            {point.label}
                          </button>
                        </li>
                      );
                    })
                  )}
                </ul>
              </div>
            );
          })}
        </div>
      ) : null}
    </div>

    {allowMaximize ? (
      <Modal
        isOpen={maximizedOpen}
        onClose={() => setMaximizedOpen(false)}
        title={title?.trim() || 'Quadrant'}
        description={subtitle}
        enableMaximize
        defaultMaximized
        fillBodyHeight
        showCloseButton={false}
        closeOnOutsideClick
        elevated
        elevatedStack={4}
      >
        <div className="flex h-full min-h-0 w-full flex-1 flex-col items-center justify-center overflow-auto px-2 py-2 @sm:px-4 @sm:py-3">
          {maximizedOpen ? (
            <QuadrantMatrix
              // Modal already shows title/subtitle — avoid duplicating header space.
              xAxis={xAxis}
              yAxis={yAxis}
              thresholds={thresholdsProp}
              quadrants={quadrantsProp}
              points={livePoints}
              activeId={activeId}
              onSelect={select}
              onPointActivate={onPointActivate}
              onPointsChange={(next) => {
                skipYamlSyncRef.current = true;
                setLivePoints(next);
                setYamlText(dumpQuadrantDataYaml(next));
                setYamlError(null);
                onPointsChange?.(next);
              }}
              // Focus the matrix in maximize — roster was dominating the dialog.
              hideRoster
              compact={false}
              expanded
              allowMaximize={false}
              mode={uiMode}
              showModeToggle={false}
              showYamlPanel={false}
              xScale={xScale}
              yScale={yScale}
              xThresholdBands={xThresholdBands}
              yThresholdBands={yThresholdBands}
              onPointContextMenu={onPointContextMenu}
              className="h-full w-full max-w-none"
              layoutMode={layoutMode}
              onLayoutModeChange={setLayoutMode}
              showLayoutToggle
            />
          ) : null}
        </div>
      </Modal>
    ) : null}
    </>
  );
}

QuadrantMatrix.displayName = 'QuadrantMatrix';
