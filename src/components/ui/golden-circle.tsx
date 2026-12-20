'use client';

import { useId, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { cn } from '@/lib/utils';

export type GoldenCircleLayerId = 'why' | 'how' | 'what';

export type GoldenCircleLayer = {
  id: GoldenCircleLayerId;
  label: string;
  title: string;
  body: string;
};

export type GoldenCircleVariant = 'auto' | 'dark' | 'light';

export type GoldenCircleProps = {
  eyebrow?: string;
  title: string;
  subtitle?: string;
  layers: GoldenCircleLayer[];
  className?: string;
  id?: string;
  /**
   * `auto` — light surface in the app, `dark:` when the app theme is dark.
   * `dark` — always ink (intro pitch).
   * `light` — always light.
   */
  variant?: GoldenCircleVariant;
  /** Override reduced-motion detection (e.g. intro pitch). */
  reduceMotion?: boolean;
};

const RING = {
  what: { r: 148, stroke: 2.25 },
  how: { r: 102, stroke: 2.5 },
  why: { r: 56, stroke: 3 },
} as const;

const LAYER_ORDER: GoldenCircleLayerId[] = ['why', 'how', 'what'];

const EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];

type Tone = {
  section: string;
  eyebrow: string;
  title: string;
  subtitle: string;
  cardBase: string;
  cardActive: string;
  cardIdle: string;
  labelActive: string;
  labelIdle: string;
  cardTitleActive: string;
  cardTitleIdle: string;
  cardBodyActive: string;
  cardBodyIdle: string;
  glow: string;
  /** Soft filled discs behind strokes (light surfaces need these to read). */
  bandWhat?: string;
  bandHow?: string;
  bandWhy?: string;
  ringWhy: string;
  ringActive: string;
  ringIdle: string;
  /** Extra stroke weight for light surfaces. */
  ringBoost: number;
  labelWhyActive: string;
  labelWhyIdle: string;
  labelOuterActive: string;
  labelOuterIdle: string;
  coreFill: string;
};

const TONE_DARK: Tone = {
  section: 'bg-pitch-ink-900 text-white',
  eyebrow: 'text-pitch-violet-200',
  title: 'text-pitch-violet-200',
  subtitle: 'text-white/80',
  cardBase:
    'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pitch-lime-300 focus-visible:ring-offset-2 focus-visible:ring-offset-pitch-ink-900',
  cardActive:
    'border-pitch-lime-300/55 bg-white/[0.07] shadow-[0_0_0_1px_rgba(196,238,135,0.12)]',
  cardIdle: 'border-white/10 bg-transparent hover:border-white/25 hover:bg-white/[0.04]',
  labelActive: 'text-pitch-lime-300',
  labelIdle: 'text-pitch-violet-200/70',
  cardTitleActive: 'text-white',
  cardTitleIdle: 'text-white/78',
  cardBodyActive: 'text-white/88',
  cardBodyIdle: 'text-white/55',
  glow: 'bg-[radial-gradient(circle_at_center,rgba(196,238,135,0.18)_0%,transparent_62%)]',
  ringWhy: 'stroke-pitch-lime-300',
  ringActive: 'stroke-pitch-violet-200',
  ringIdle: 'stroke-white/35',
  ringBoost: 0,
  labelWhyActive: 'fill-pitch-lime-300',
  labelWhyIdle: 'fill-pitch-lime-300/70',
  labelOuterActive: 'fill-white',
  labelOuterIdle: 'fill-white/55',
  coreFill: 'fill-pitch-lime-300/15',
};

/** Light: keep lime WHY + violet HOW/WHAT — same brand hierarchy as dark, readable on white. */
const TONE_LIGHT: Tone = {
  section:
    'bg-gradient-to-br from-pitch-violet-50 via-pitch-ink-0 to-pitch-lime-100/40 text-pitch-ink-900 border border-pitch-violet-100/80 shadow-pitch-card',
  eyebrow: 'text-pitch-violet-600',
  title: 'text-pitch-violet-900',
  subtitle: 'text-pitch-ink-600',
  cardBase:
    'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pitch-lime-400 focus-visible:ring-offset-2 focus-visible:ring-offset-pitch-violet-50',
  cardActive:
    'border-pitch-lime-400/80 bg-pitch-lime-100/70 shadow-[0_0_0_1px_rgba(171,224,94,0.35)]',
  cardIdle:
    'border-pitch-violet-100 bg-white/80 hover:border-pitch-violet-200 hover:bg-pitch-violet-50/80',
  labelActive: 'text-pitch-violet-800',
  labelIdle: 'text-pitch-violet-500',
  cardTitleActive: 'text-pitch-ink-900',
  cardTitleIdle: 'text-pitch-ink-800',
  cardBodyActive: 'text-pitch-ink-700',
  cardBodyIdle: 'text-pitch-ink-500',
  glow: 'bg-[radial-gradient(circle_at_center,rgba(196,238,135,0.45)_0%,rgba(198,165,255,0.18)_42%,transparent_68%)]',
  bandWhat: 'fill-pitch-violet-100/70',
  bandHow: 'fill-pitch-violet-50',
  bandWhy: 'fill-pitch-lime-200',
  ringWhy: 'stroke-pitch-lime-500',
  ringActive: 'stroke-pitch-violet-500',
  ringIdle: 'stroke-pitch-violet-300',
  ringBoost: 1.25,
  labelWhyActive: 'fill-pitch-violet-900',
  labelWhyIdle: 'fill-pitch-violet-800',
  labelOuterActive: 'fill-pitch-violet-800',
  labelOuterIdle: 'fill-pitch-violet-600',
  coreFill: 'fill-pitch-lime-300/55',
};

/** Light default + dark: counterparts for app theme (`variant="auto"`). */
const TONE_AUTO: Tone = {
  section:
    'bg-gradient-to-br from-pitch-violet-50 via-pitch-ink-0 to-pitch-lime-100/40 text-pitch-ink-900 border border-pitch-violet-100/80 shadow-pitch-card dark:border-transparent dark:bg-none dark:bg-pitch-ink-900 dark:text-white dark:shadow-none',
  eyebrow: 'text-pitch-violet-600 dark:text-pitch-violet-200',
  title: 'text-pitch-violet-900 dark:text-pitch-violet-200',
  subtitle: 'text-pitch-ink-600 dark:text-white/80',
  cardBase:
    'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pitch-lime-400 focus-visible:ring-offset-2 focus-visible:ring-offset-pitch-violet-50 dark:focus-visible:ring-pitch-lime-300 dark:focus-visible:ring-offset-pitch-ink-900',
  cardActive:
    'border-pitch-lime-400/80 bg-pitch-lime-100/70 shadow-[0_0_0_1px_rgba(171,224,94,0.35)] dark:border-pitch-lime-300/55 dark:bg-white/[0.07] dark:shadow-[0_0_0_1px_rgba(196,238,135,0.12)]',
  cardIdle:
    'border-pitch-violet-100 bg-white/80 hover:border-pitch-violet-200 hover:bg-pitch-violet-50/80 dark:border-white/10 dark:bg-transparent dark:hover:border-white/25 dark:hover:bg-white/[0.04]',
  labelActive: 'text-pitch-violet-800 dark:text-pitch-lime-300',
  labelIdle: 'text-pitch-violet-500 dark:text-pitch-violet-200/70',
  cardTitleActive: 'text-pitch-ink-900 dark:text-white',
  cardTitleIdle: 'text-pitch-ink-800 dark:text-white/78',
  cardBodyActive: 'text-pitch-ink-700 dark:text-white/88',
  cardBodyIdle: 'text-pitch-ink-500 dark:text-white/55',
  glow: 'bg-[radial-gradient(circle_at_center,rgba(196,238,135,0.45)_0%,rgba(198,165,255,0.18)_42%,transparent_68%)] dark:bg-[radial-gradient(circle_at_center,rgba(196,238,135,0.18)_0%,transparent_62%)]',
  bandWhat: 'fill-pitch-violet-100/70 dark:fill-transparent',
  bandHow: 'fill-pitch-violet-50 dark:fill-transparent',
  bandWhy: 'fill-pitch-lime-200 dark:fill-transparent',
  ringWhy: 'stroke-pitch-lime-500 dark:stroke-pitch-lime-300',
  ringActive: 'stroke-pitch-violet-500 dark:stroke-pitch-violet-200',
  ringIdle: 'stroke-pitch-violet-300 dark:stroke-white/35',
  ringBoost: 0,
  labelWhyActive: 'fill-pitch-violet-900 dark:fill-pitch-lime-300',
  labelWhyIdle: 'fill-pitch-violet-800 dark:fill-pitch-lime-300/70',
  labelOuterActive: 'fill-pitch-violet-800 dark:fill-white',
  labelOuterIdle: 'fill-pitch-violet-600 dark:fill-white/55',
  coreFill: 'fill-pitch-lime-300/55 dark:fill-pitch-lime-300/15',
};

function resolveTone(variant: GoldenCircleVariant): Tone {
  if (variant === 'dark') return TONE_DARK;
  if (variant === 'light') return TONE_LIGHT;
  return TONE_AUTO;
}

export function GoldenCircleUi({
  eyebrow,
  title,
  subtitle,
  layers,
  className,
  id = 'golden-circle',
  variant = 'auto',
  reduceMotion,
}: GoldenCircleProps) {
  const prefersReduced = useReducedMotion();
  const reduced = reduceMotion ?? Boolean(prefersReduced);
  const [active, setActive] = useState<GoldenCircleLayerId>('why');
  const byId = Object.fromEntries(layers.map((l) => [l.id, l])) as Partial<
    Record<GoldenCircleLayerId, GoldenCircleLayer>
  >;
  const tone = resolveTone(variant);

  return (
    <section
      id={id}
      data-gradian-golden-circle=""
      className={cn('@container scroll-mt-24', className)}
    >
      <div
        className={cn(
          'rounded-2xl px-4 py-8 @sm:px-6 @sm:py-10 @lg:py-12',
          tone.section,
        )}
      >
      <div className="mx-auto grid max-w-6xl gap-6 @3xl:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)] @3xl:items-center @3xl:gap-8">
        {/* Cards second on mobile; left column from @3xl up */}
        <div className="order-2 min-w-0 @3xl:order-1">
          {eyebrow ? (
            <p
              className={cn(
                'font-pitch-mono text-start text-[10px] uppercase tracking-[0.2em]',
                tone.eyebrow,
              )}
            >
              {eyebrow}
            </p>
          ) : null}
          <h2
            dir="auto"
            className={cn(
              'font-pitch-display mt-2 text-2xl font-bold tracking-pitch-tightest text-balance @sm:mt-2.5 @sm:text-3xl',
              tone.title,
            )}
          >
            {title}
          </h2>
          {subtitle ? (
            <p
              dir="auto"
              className={cn(
                'mt-2 max-w-xl text-sm leading-snug @sm:text-base',
                tone.subtitle,
              )}
            >
              {subtitle}
            </p>
          ) : null}

          <ul className="mt-5 space-y-2">
            {LAYER_ORDER.map((layerId) => {
              const layer = byId[layerId];
              if (!layer) return null;
              const isActive = active === layerId;
              return (
                <li key={layerId}>
                  <button
                    type="button"
                    onClick={() => setActive(layerId)}
                    onMouseEnter={() => setActive(layerId)}
                    onFocus={() => setActive(layerId)}
                    aria-pressed={isActive}
                    className={cn(
                      'group w-full rounded-xl border px-3.5 py-2.5 text-start transition duration-300',
                      tone.cardBase,
                      isActive ? tone.cardActive : tone.cardIdle,
                    )}
                  >
                    <span
                      className={cn(
                        'font-pitch-mono text-[10px] uppercase tracking-[0.18em]',
                        isActive ? tone.labelActive : tone.labelIdle,
                      )}
                    >
                      {layer.label}
                    </span>
                    <span
                      dir="auto"
                      className={cn(
                        'mt-0.5 block font-pitch-display text-base font-bold tracking-pitch-tightest @sm:text-lg',
                        isActive ? tone.cardTitleActive : tone.cardTitleIdle,
                      )}
                    >
                      {layer.title}
                    </span>
                    <span
                      dir="auto"
                      className={cn(
                        'mt-1 block text-xs leading-snug @sm:text-sm',
                        isActive ? tone.cardBodyActive : tone.cardBodyIdle,
                      )}
                    >
                      {layer.body}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </div>

        {/* Diagram on top in the stacked/responsive layout */}
        <div className="order-1 flex min-w-0 justify-center @3xl:order-2 @3xl:justify-end">
          <GoldenCircleDiagram
            active={active}
            onSelect={setActive}
            labels={{
              why: byId.why?.label ?? 'WHY',
              how: byId.how?.label ?? 'HOW',
              what: byId.what?.label ?? 'WHAT',
            }}
            reduced={reduced}
            tone={tone}
          />
        </div>
      </div>
      </div>
    </section>
  );
}

function GoldenCircleDiagram({
  active,
  onSelect,
  labels,
  reduced,
  tone,
}: {
  active: GoldenCircleLayerId;
  onSelect: (id: GoldenCircleLayerId) => void;
  labels: Record<GoldenCircleLayerId, string>;
  reduced: boolean;
  tone: Tone;
}) {
  const cx = 180;
  const cy = 180;
  const reactId = useId().replace(/:/g, '');
  const softFilterId = `gc-soft-${reactId}`;

  return (
    <div
      data-gradian-golden-diagram=""
      className="relative aspect-square w-full min-w-[12rem] max-w-[15rem] shrink-0 @sm:max-w-[17rem]"
      role="img"
      aria-label="Golden Circle: Why, How, What"
    >
      <div aria-hidden className={cn('pointer-events-none absolute inset-[12%] rounded-full', tone.glow)} />
      <svg viewBox="0 0 360 360" className="h-full w-full overflow-visible" aria-hidden>
        <defs>
          <filter id={softFilterId} x="-20%" y="-20%" width="140%" height="140%">
            <feGaussianBlur stdDeviation="0.6" />
          </filter>
        </defs>

        {/* Soft discs so rings read as areas on light surfaces (no-op / transparent in dark). */}
        {tone.bandWhat ? (
          <circle cx={cx} cy={cy} r={RING.what.r} className={tone.bandWhat} />
        ) : null}
        {tone.bandHow ? (
          <circle cx={cx} cy={cy} r={RING.how.r} className={tone.bandHow} />
        ) : null}
        {tone.bandWhy ? (
          <circle cx={cx} cy={cy} r={RING.why.r} className={tone.bandWhy} />
        ) : null}

        {(
          [
            { id: 'what' as const, ...RING.what },
            { id: 'how' as const, ...RING.how },
            { id: 'why' as const, ...RING.why },
          ] as const
        ).map((ring, index) => {
          const isActive = active === ring.id;
          const circumference = 2 * Math.PI * ring.r;
          const strokeClass =
            ring.id === 'why' ? tone.ringWhy : isActive ? tone.ringActive : tone.ringIdle;
          const baseStroke = ring.stroke + tone.ringBoost;
          return (
            <g key={ring.id}>
              {/* Base ring always visible — dash animation must not leave rings blank on mobile. */}
              <circle
                cx={cx}
                cy={cy}
                r={ring.r}
                fill="none"
                strokeWidth={baseStroke}
                className={cn(strokeClass, 'opacity-45')}
              />
              <motion.circle
                cx={cx}
                cy={cy}
                r={ring.r}
                fill="none"
                strokeWidth={isActive ? baseStroke + 1.5 : baseStroke}
                strokeLinecap="round"
                className={strokeClass}
                initial={
                  reduced
                    ? false
                    : { strokeDasharray: circumference, strokeDashoffset: circumference }
                }
                animate={{ strokeDashoffset: 0 }}
                transition={{
                  duration: reduced ? 0 : 1.05,
                  delay: reduced ? 0 : index * 0.18,
                  ease: EASE,
                }}
                style={{ filter: isActive ? `url(#${softFilterId})` : undefined }}
              />
              <circle
                cx={cx}
                cy={cy}
                r={ring.r}
                fill="transparent"
                className="cursor-pointer"
                stroke="transparent"
                strokeWidth={22}
                onMouseEnter={() => onSelect(ring.id)}
                onClick={() => onSelect(ring.id)}
              />
            </g>
          );
        })}

        <motion.circle
          cx={cx}
          cy={cy}
          r={RING.why.r - 10}
          className={tone.coreFill}
          animate={
            reduced
              ? undefined
              : {
                  scale: active === 'why' ? [1, 1.04, 1] : 1,
                  opacity: active === 'why' ? [0.55, 0.9, 0.55] : 0.35,
                }
          }
          transition={{
            duration: 2.8,
            repeat: active === 'why' && !reduced ? Infinity : 0,
            ease: 'easeInOut',
          }}
          style={{ transformOrigin: `${cx}px ${cy}px` }}
        />

        {(
          [
            {
              id: 'why' as const,
              x: cx,
              y: cy,
              label: labels.why,
              className: active === 'why' ? tone.labelWhyActive : tone.labelWhyIdle,
            },
            {
              id: 'how' as const,
              x: cx,
              y: cy + (RING.why.r + RING.how.r) / 2,
              label: labels.how,
              className: active === 'how' ? tone.labelOuterActive : tone.labelOuterIdle,
            },
            {
              id: 'what' as const,
              x: cx,
              y: cy + (RING.how.r + RING.what.r) / 2,
              label: labels.what,
              className: active === 'what' ? tone.labelOuterActive : tone.labelOuterIdle,
            },
          ] as const
        ).map((item) => (
          <text
            key={item.id}
            x={item.x}
            y={item.y}
            textAnchor="middle"
            dominantBaseline="central"
            role="button"
            tabIndex={0}
            className={cn(
              'cursor-pointer font-pitch-display text-[11px] font-bold uppercase tracking-[0.14em] transition duration-300 outline-none',
              'focus-visible:underline',
              item.className,
            )}
            onMouseEnter={() => onSelect(item.id)}
            onClick={() => onSelect(item.id)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                onSelect(item.id);
              }
            }}
          >
            {item.label}
          </text>
        ))}
      </svg>
    </div>
  );
}
