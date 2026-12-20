'use client';

import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import {
  motion,
  AnimatePresence,
  LayoutGroup,
  useReducedMotion,
  type PanInfo,
} from 'framer-motion';
import { Grid3X3, Layers, LayoutList } from 'lucide-react';
import { cn } from '@/lib/utils';

export type MorphingCardLayoutMode = 'stack' | 'grid' | 'list';

export interface MorphingCardData {
  id: string;
  title?: string;
  description: string;
  icon?: ReactNode;
  color?: string;
}

export interface MorphingCardStackProps {
  cards?: MorphingCardData[];
  className?: string;
  defaultLayout?: MorphingCardLayoutMode;
  /** Show stack / grid / list toggle (off in chat hero). */
  showLayoutToggle?: boolean;
  autoAdvanceMs?: number;
  maxVisibleStack?: number;
  onCardClick?: (card: MorphingCardData) => void;
  disabled?: boolean;
  dir?: 'rtl' | 'ltr';
  compact?: boolean;
  /** Wider grid/list for long capability lists on pitch pages. */
  layoutVariant?: 'compact' | 'wide';
  /** Heavier type + larger cards (pitch capability pillars). */
  bolder?: boolean;
}

const LAYOUT_ICONS = {
  stack: Layers,
  grid: Grid3X3,
  list: LayoutList,
} as const;

const SWIPE_THRESHOLD = 50;
const DEAL_EASE = [0.25, 0.08, 0.25, 1] as const;

function stackMotion(stackPosition: number, cardCount: number, rtl: boolean) {
  const dir = rtl ? -1 : 1;
  const depth = stackPosition;
  return {
    y: depth * 9,
    x: depth * 6 * dir,
    scale: 1 - depth * 0.042,
    rotateZ: depth * 1.25 * dir,
    rotateX: depth === 0 ? 0 : -6,
    opacity: Math.max(0.4, 1 - depth * 0.14),
    zIndex: cardCount - depth,
  };
}

function dealMotion(
  stackPosition: number,
  cardCount: number,
  rtl: boolean,
) {
  const final = stackMotion(stackPosition, cardCount, rtl);
  const dir = rtl ? -1 : 1;
  return {
    y: [-6, -52, final.y],
    x: [0, 10 * dir, final.x],
    rotateX: [0, -82, final.rotateX],
    rotateZ: [0, 4 * dir, final.rotateZ],
    scale: [1, 0.94, final.scale],
    opacity: [1, 0.88, final.opacity],
    zIndex: final.zIndex,
  };
}

export function MorphingCardStack({
  cards = [],
  className,
  defaultLayout = 'stack',
  showLayoutToggle = false,
  autoAdvanceMs = 4200,
  maxVisibleStack = 3,
  onCardClick,
  disabled = false,
  dir = 'ltr',
  compact = false,
  layoutVariant = 'compact',
  bolder = false,
}: MorphingCardStackProps) {
  const reduceMotion = useReducedMotion();
  const [layout, setLayout] = useState<MorphingCardLayoutMode>(defaultLayout);
  const [activeIndex, setActiveIndex] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const [exitingCardId, setExitingCardId] = useState<string | null>(null);

  const rtl = dir === 'rtl';
  const safeCards = useMemo(() => cards.filter((c) => c.description?.trim()), [cards]);

  const advance = useCallback(() => {
    if (safeCards.length <= 1 || exitingCardId) return;
    const outgoing = safeCards[activeIndex];
    if (outgoing) setExitingCardId(outgoing.id);
    setActiveIndex((prev) => (prev + 1) % safeCards.length);
    window.setTimeout(() => setExitingCardId(null), reduceMotion ? 80 : 540);
  }, [activeIndex, exitingCardId, reduceMotion, safeCards]);

  useEffect(() => {
    if (!autoAdvanceMs || safeCards.length <= 1 || reduceMotion || layout !== 'stack') {
      return undefined;
    }
    const id = window.setInterval(advance, autoAdvanceMs);
    return () => window.clearInterval(id);
  }, [advance, autoAdvanceMs, layout, reduceMotion, safeCards.length]);

  const handleDragEnd = (_event: MouseEvent | TouchEvent | PointerEvent, info: PanInfo) => {
    const { offset, velocity } = info;
    const swipe = Math.abs(offset.x) * velocity.x;

    if (offset.x < -SWIPE_THRESHOLD || swipe < -1000) {
      advance();
    } else if (offset.x > SWIPE_THRESHOLD || swipe > 1000) {
      setActiveIndex((prev) => (prev - 1 + safeCards.length) % safeCards.length);
    }
    setIsDragging(false);
  };

  if (!safeCards.length) return null;

  const getStackOrder = () => {
    const reordered: Array<MorphingCardData & { stackPosition: number }> = [];
    for (let i = 0; i < safeCards.length; i += 1) {
      const index = (activeIndex + i) % safeCards.length;
      reordered.push({ ...safeCards[index], stackPosition: i });
    }
    return reordered.reverse();
  };

  const containerStyles = {
    stack: cn(
      'relative mx-auto [perspective:1200px]',
      compact
        ? 'h-36 w-[min(100%,13.5rem)] @[420px]:h-40 @[420px]:w-[15rem]'
        : bolder
          ? 'h-56 w-[min(100%,22rem)] @[480px]:h-60 @[640px]:w-[min(100%,28rem)] @[780px]:w-[min(100%,32rem)]'
          : 'h-52 w-[min(100%,15rem)] @[420px]:h-56 @[420px]:w-64',
    ),
    grid: cn(
      'mx-auto grid w-full max-w-full grid-cols-1',
      bolder ? 'gap-4 @[480px]:gap-5' : 'gap-3',
      layoutVariant === 'wide'
        ? bolder
          ? '@[480px]:grid-cols-2 @[780px]:max-w-6xl @[780px]:grid-cols-3'
          : '@[480px]:grid-cols-2 @[720px]:max-w-5xl @[720px]:grid-cols-3'
        : '@[420px]:grid-cols-2 @[420px]:max-w-lg',
    ),
    list: cn(
      'mx-auto flex w-full max-w-full flex-col',
      bolder ? 'gap-4' : 'gap-3',
      layoutVariant === 'wide'
        ? bolder
          ? '@[640px]:max-w-4xl'
          : '@[640px]:max-w-3xl'
        : '@[420px]:max-w-lg',
    ),
  };

  const displayCards =
    layout === 'stack'
      ? getStackOrder().filter((card) => card.stackPosition < maxVisibleStack)
      : safeCards.map((card, i) => ({ ...card, stackPosition: i }));

  return (
    <div className={cn('@container w-full min-w-0 max-w-full space-y-3 overflow-hidden', className)} dir={dir}>
      {showLayoutToggle ? (
        <div className="mx-auto flex w-fit items-center justify-center gap-1 rounded-lg bg-secondary/50 p-1">
          {(Object.keys(LAYOUT_ICONS) as MorphingCardLayoutMode[]).map((mode) => {
            const Icon = LAYOUT_ICONS[mode];
            return (
              <button
                key={mode}
                type="button"
                onClick={() => setLayout(mode)}
                className={cn(
                  'rounded-md p-2 transition-all',
                  layout === mode
                    ? 'bg-primary text-primary-foreground'
                    : 'text-muted-foreground hover:bg-secondary hover:text-foreground',
                )}
                aria-label={`Switch to ${mode} layout`}
              >
                <Icon className="h-4 w-4" />
              </button>
            );
          })}
        </div>
      ) : null}

      <LayoutGroup>
        <motion.div layout className={containerStyles[layout]}>
          <AnimatePresence mode="popLayout">
            {displayCards.map((card) => {
              const isTopCard = layout === 'stack' && card.stackPosition === 0;
              const isExiting = layout === 'stack' && exitingCardId === card.id;
              const motionTarget =
                layout === 'stack'
                  ? isExiting
                    ? dealMotion(card.stackPosition, safeCards.length, rtl)
                    : stackMotion(card.stackPosition, safeCards.length, rtl)
                  : { opacity: 1, y: 0, x: 0, scale: 1, rotateZ: 0, rotateX: 0, zIndex: 1 };

              return (
                <motion.button
                  key={card.id}
                  type="button"
                  layoutId={layout === 'stack' ? undefined : card.id}
                  disabled={disabled || (!isTopCard && layout === 'stack')}
                  initial={reduceMotion ? false : { opacity: 0, scale: 0.92, y: 12 }}
                  animate={motionTarget}
                  exit={
                    reduceMotion
                      ? { opacity: 0 }
                      : { opacity: 0, y: -40, rotateX: -70, scale: 0.9 }
                  }
                  transition={
                    isExiting
                      ? { duration: 0.54, ease: DEAL_EASE, times: [0, 0.4, 1] }
                      : { type: 'spring', stiffness: 340, damping: 28, mass: 0.85 }
                  }
                  drag={isTopCard && !disabled && layout === 'stack' ? 'x' : false}
                  dragConstraints={{ left: 0, right: 0 }}
                  dragElastic={0.65}
                  onDragStart={() => setIsDragging(true)}
                  onDragEnd={handleDragEnd}
                  whileDrag={reduceMotion ? undefined : { scale: 1.015, cursor: 'grabbing' }}
                  onClick={() => {
                    if (isDragging || disabled) return;
                    if (layout === 'stack' && !isTopCard) return;
                    onCardClick?.(card);
                  }}
                  className={cn(
                    'text-start',
                    'rounded-xl border border-slate-200/90 bg-white/95',
                    bolder ? 'rounded-2xl p-5 @[480px]:p-6' : 'p-3.5',
                    'shadow-[0_4px_18px_-10px_rgba(15,23,42,0.28)]',
                    'transition-colors hover:border-violet-300/70',
                    'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500/50 focus-visible:ring-offset-2',
                    'disabled:pointer-events-none disabled:opacity-50',
                    'dark:border-slate-700/80 dark:bg-slate-900/95 dark:hover:border-violet-500/35',
                    layout === 'stack' && [
                      'absolute inset-x-0 top-0 mx-auto origin-bottom',
                      compact
                        ? 'h-[5.75rem] w-[min(100%,13.5rem)] @[420px]:h-[6.5rem] @[420px]:w-[15rem]'
                        : bolder
                          ? 'h-48 w-[min(100%,22rem)] @[480px]:h-52 @[640px]:w-[min(100%,28rem)] @[780px]:w-[min(100%,32rem)]'
                          : 'h-44 w-[min(100%,14rem)]',
                      isTopCard && 'cursor-grab active:cursor-grabbing',
                    ],
                    layout === 'grid' &&
                      (bolder ? 'min-h-[10rem] w-full @[480px]:min-h-[11rem]' : 'aspect-square w-full'),
                    layout === 'list' && (bolder ? 'w-full min-h-[6rem]' : 'w-full'),
                    !isTopCard && layout === 'stack' && 'pointer-events-none',
                  )}
                  style={{
                    backgroundColor: card.color || undefined,
                    transformStyle: 'preserve-3d',
                  }}
                >
                  <div className={cn('flex items-start', bolder ? 'gap-3.5' : 'gap-2.5')}>
                    {card.icon ? (
                      <div
                        className={cn(
                          'flex shrink-0 items-center justify-center rounded-lg bg-violet-50 text-violet-700 dark:bg-violet-950/50 dark:text-violet-200',
                          bolder ? 'h-11 w-11 rounded-xl' : 'h-8 w-8',
                        )}
                      >
                        {card.icon}
                      </div>
                    ) : null}
                    <div className="min-w-0 flex-1">
                      {card.title ? (
                        <h3
                          className={cn(
                            'uppercase tracking-wide text-violet-700/90 dark:text-violet-300/85',
                            bolder
                              ? 'line-clamp-2 text-sm font-bold tracking-wider @[480px]:text-base'
                              : 'truncate text-[11px] font-semibold',
                          )}
                        >
                          {card.title}
                        </h3>
                      ) : null}
                      <p
                        className={cn(
                          'text-pretty text-slate-700 dark:text-slate-200',
                          bolder
                            ? 'mt-1.5 text-sm font-medium leading-relaxed @[480px]:text-[0.9375rem]'
                            : 'mt-0.5 text-xs leading-snug',
                          layout === 'stack' && (bolder ? 'line-clamp-4' : 'line-clamp-3'),
                          layout === 'grid' && (bolder ? 'line-clamp-3' : 'line-clamp-2'),
                          layout === 'list' && (bolder ? 'line-clamp-3' : 'line-clamp-2'),
                          compact && 'line-clamp-2 @[420px]:line-clamp-3',
                        )}
                      >
                        {card.description}
                      </p>
                    </div>
                  </div>
                </motion.button>
              );
            })}
          </AnimatePresence>
        </motion.div>
      </LayoutGroup>

      {layout === 'stack' && safeCards.length > 1 ? (
        <div className="flex justify-center gap-1.5">
          {safeCards.map((card, index) => (
            <button
              key={card.id}
              type="button"
              onClick={() => setActiveIndex(index)}
              className={cn(
                'h-1.5 rounded-full transition-all',
                index === activeIndex
                  ? 'w-4 bg-violet-500/80'
                  : 'w-1.5 bg-slate-300/80 hover:bg-slate-400/80 dark:bg-slate-600/80',
              )}
              aria-label={`Card ${index + 1}`}
            />
          ))}
        </div>
      ) : null}
    </div>
  );
}

/** Alias for shadcn-style demos */
export { MorphingCardStack as Component };

MorphingCardStack.displayName = 'MorphingCardStack';
