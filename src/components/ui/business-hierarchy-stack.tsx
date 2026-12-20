'use client';

import { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Eye, Package, Route, Target, type LucideIcon } from 'lucide-react';
import { cn } from '@/lib/utils';

export type BusinessHierarchyLayer = {
  id: string;
  title: string;
  tag?: string;
  question?: string;
  icon?: string;
  tone?: 'vision' | 'strategy' | 'roadmap' | 'backlog' | string;
  outputs?: string[];
  detailTitle?: string;
  detailBody?: string;
  practices?: Array<{ title: string; body: string }>;
};

export type BusinessHierarchyStackProps = {
  layers: BusinessHierarchyLayer[];
  className?: string;
  /** Hide the expandable detail panel under the stack. */
  hideDetail?: boolean;
};

const EASE: [number, number, number, number] = [0.16, 1, 0.3, 1];

const ICONS: Record<string, LucideIcon> = {
  Eye,
  Target,
  Route,
  Package,
  eye: Eye,
  target: Target,
  route: Route,
  package: Package,
};

const SLAB: Record<string, { fill: string; iconWrap: string; glass: string }> = {
  vision: {
    fill: 'linear-gradient(105deg, #b794ff 0%, #8b5cf6 48%, #7c3aed 100%)',
    iconWrap: 'bg-white text-pitch-violet-600 shadow-md',
    glass: 'bg-white/18 text-white ring-1 ring-white/25',
  },
  strategy: {
    fill: 'linear-gradient(105deg, #8b5cf6 0%, #6d28d9 50%, #5b21b6 100%)',
    iconWrap: 'bg-white/20 text-white ring-1 ring-white/35 backdrop-blur-sm',
    glass: 'bg-white/14 text-white ring-1 ring-white/20',
  },
  roadmap: {
    fill: 'linear-gradient(105deg, #6d28d9 0%, #4c1d95 52%, #3b0764 100%)',
    iconWrap: 'bg-pitch-lime-300/25 text-pitch-lime-300 ring-1 ring-pitch-lime-300/45',
    glass: 'bg-white/12 text-white/95 ring-1 ring-white/15',
  },
  backlog: {
    fill: 'linear-gradient(105deg, #3b0764 0%, #1e0a3c 55%, #0c041c 100%)',
    iconWrap: 'bg-pitch-lime-300 text-pitch-ink-900 shadow-md',
    glass: 'bg-white/10 text-white/95 ring-1 ring-white/12',
  },
};

const TONE_BY_INDEX = ['vision', 'strategy', 'roadmap', 'backlog'] as const;

export function BusinessHierarchyStackUi({
  layers,
  className,
  hideDetail = false,
}: BusinessHierarchyStackProps) {
  const [activeId, setActiveId] = useState(layers[0]?.id ?? '');
  const active = layers.find((l) => l.id === activeId) ?? layers[0];

  if (!layers.length) return null;

  return (
    <div
      data-gradian-business-hierarchy=""
      className={cn('@container w-full min-w-0 bg-transparent', className)}
    >
      <div className="space-y-10 @lg:space-y-12">
      {/* Padding keeps active ring from being clipped by parents. */}
      <div className="relative mx-auto w-full max-w-6xl bg-transparent px-2 py-3 @sm:px-4 @sm:py-4">
        <div className="relative flex flex-col gap-2.5 bg-transparent @sm:gap-3">
          {layers.map((layer, index) => (
            <StackSlab
              key={layer.id}
              layer={layer}
              index={index}
              active={layer.id === activeId}
              onSelect={() => setActiveId(layer.id)}
            />
          ))}
        </div>
      </div>

      {!hideDetail && active ? (
        <AnimatePresence mode="wait">
          <motion.div
            key={active.id}
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 8 }}
            transition={{ duration: 0.32, ease: EASE }}
          >
            <LayerDetail layer={active} />
          </motion.div>
        </AnimatePresence>
      ) : null}
      </div>
    </div>
  );
}

function StackSlab({
  layer,
  index,
  active,
  onSelect,
}: {
  layer: BusinessHierarchyLayer;
  index: number;
  active: boolean;
  onSelect: () => void;
}) {
  const toneKey = layer.tone || TONE_BY_INDEX[Math.min(index, 3)] || 'strategy';
  const tone = SLAB[toneKey] ?? SLAB.strategy;
  const Icon = ICONS[layer.icon || ''] ?? ICONS[TONE_BY_INDEX[Math.min(index, 3)] === 'vision' ? 'Eye' : TONE_BY_INDEX[Math.min(index, 3)] === 'strategy' ? 'Target' : TONE_BY_INDEX[Math.min(index, 3)] === 'roadmap' ? 'Route' : 'Package'] ?? Eye;
  const insetPct = 1.5 + index * 2.25;
  const outputs = layer.outputs ?? [];

  return (
    <motion.button
      type="button"
      onClick={onSelect}
      data-gradian-hierarchy-slab=""
      initial={{ opacity: 0, y: 22, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ duration: 0.45, delay: index * 0.08, ease: EASE }}
      aria-pressed={active}
      className={cn(
        'group relative mx-auto block w-full bg-transparent text-start outline-none transition-transform',
        active ? 'z-10' : 'z-0 hover:-translate-y-0.5',
      )}
      style={{
        width: `${100 - insetPct * 2}%`,
      }}
    >
      <div
        data-gradian-hierarchy-slab-face=""
        className={cn(
          'relative rounded-[1.75rem] px-4 py-5 text-white @sm:rounded-[2rem] @sm:px-7 @sm:py-6 @lg:rounded-[2.25rem] @lg:px-9 @lg:py-7',
          // Avoid overflow-hidden here — it clips ring/ring-offset on the active slab.
          active
            ? 'shadow-[0_12px_28px_rgba(83,24,235,0.35)] ring-2 ring-pitch-lime-300 ring-offset-2 ring-offset-transparent'
            : 'shadow-[0_8px_20px_rgba(38,15,110,0.22)]',
        )}
        style={{ background: tone.fill }}
      >
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 overflow-hidden rounded-[inherit]"
        >
          <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-white/50 to-transparent" />
        </div>
        <div className="relative grid items-center gap-4 @lg:grid-cols-[minmax(0,1.05fr)_minmax(11rem,auto)_minmax(0,1.15fr)] @lg:gap-6">
          <div className="flex flex-wrap content-center justify-start gap-1.5">
            {outputs.map((output) => (
              <span
                key={output}
                data-gradian-hierarchy-chip=""
                className={cn(
                  'rounded-full px-3 py-1.5 text-[10px] font-semibold leading-none @sm:text-[11px]',
                  tone.glass,
                )}
              >
                {output}
              </span>
            ))}
          </div>

          <div className="flex flex-col items-center justify-center text-center">
            <span
              data-gradian-hierarchy-icon=""
              className={cn(
                'flex size-12 items-center justify-center rounded-full @sm:size-14',
                tone.iconWrap,
              )}
            >
              <Icon className="size-5 @sm:size-6" strokeWidth={2.1} aria-hidden />
            </span>
            <p className="mt-2.5 font-pitch-mono text-[10px] font-bold tracking-[0.22em] text-white/70">
              {String(index + 1).padStart(2, '0')}
            </p>
            <p className="mt-1 font-pitch-display text-lg font-bold tracking-pitch-tightest text-white @sm:text-xl @lg:text-[1.35rem]">
              {layer.title}
            </p>
          </div>

          <div data-gradian-hierarchy-glass="" className={cn('rounded-3xl px-3.5 py-3 @sm:px-4', tone.glass)}>
            {layer.tag ? (
              <p className="font-pitch-mono text-[10px] font-bold uppercase tracking-[0.2em] text-white/80 @sm:text-[11px]">
                {layer.tag}
              </p>
            ) : null}
            {layer.question ? (
              <p className="mt-1.5 text-sm font-semibold leading-snug text-white @sm:text-[15px]">
                {layer.question}
              </p>
            ) : null}
          </div>
        </div>
      </div>
    </motion.button>
  );
}

function LayerDetail({ layer }: { layer: BusinessHierarchyLayer }) {
  const Icon =
    ICONS[layer.icon || ''] ??
    (layer.tone === 'vision'
      ? Eye
      : layer.tone === 'strategy'
        ? Target
        : layer.tone === 'roadmap'
          ? Route
          : Package);
  const practices = layer.practices ?? [];
  const outputs = layer.outputs ?? [];

  return (
    <article className="overflow-hidden rounded-3xl border border-pitch-violet-100 bg-pitch-ink-0 shadow-pitch-card">
      <div className="grid gap-0 @lg:grid-cols-[minmax(0,0.95fr)_minmax(0,1.05fr)]">
        <div className="border-b border-pitch-violet-50 bg-gradient-to-br from-pitch-violet-50 to-pitch-ink-0 p-5 @sm:p-7 @lg:border-b-0 @lg:border-e">
          <div className="flex items-center gap-3">
            <span className="flex size-11 items-center justify-center rounded-full bg-pitch-violet-500 text-white shadow-md">
              <Icon className="size-5" aria-hidden />
            </span>
            <div>
              {layer.tag ? (
                <p className="font-pitch-mono text-[10px] uppercase tracking-[0.18em] text-pitch-violet-500">
                  {layer.tag}
                </p>
              ) : null}
              <h3 className="font-pitch-display text-2xl font-bold tracking-pitch-tightest text-pitch-ink-900">
                {layer.detailTitle || layer.title}
              </h3>
            </div>
          </div>
          {layer.detailBody ? (
            <p className="mt-4 text-sm leading-relaxed text-pitch-ink-600 @sm:text-base">
              {layer.detailBody}
            </p>
          ) : null}
          {outputs.length > 0 ? (
            <ul className="mt-5 space-y-2">
              {outputs.map((output) => (
                <li key={output} className="flex items-center gap-2 text-sm text-pitch-ink-700">
                  <span className="size-1.5 rounded-full bg-pitch-lime-300" aria-hidden />
                  {output}
                </li>
              ))}
            </ul>
          ) : null}
        </div>

        {practices.length > 0 ? (
          <div className="space-y-3 p-5 @sm:p-7">
            {practices.map((practice) => (
              <div
                key={practice.title}
                className="rounded-2xl border border-pitch-violet-50 bg-pitch-ink-50/80 px-4 py-3.5"
              >
                <h4 className="font-semibold text-pitch-ink-900">{practice.title}</h4>
                <p className="mt-1.5 text-sm leading-relaxed text-pitch-ink-600">{practice.body}</p>
              </div>
            ))}
          </div>
        ) : (
          <div className="p-5 text-sm text-pitch-ink-500 @sm:p-7">
            {layer.question || 'Select a layer to explore hierarchy outcomes.'}
          </div>
        )}
      </div>
    </article>
  );
}

BusinessHierarchyStackUi.displayName = 'BusinessHierarchyStackUi';
