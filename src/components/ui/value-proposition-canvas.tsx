'use client';

import {
  ClipboardList,
  Frown,
  Gift,
  Package,
  Pill,
  Presentation,
  Smile,
  UserRound,
} from 'lucide-react';
import { cn } from '@/lib/utils';

export type ValuePropositionNote = {
  text: string;
  kind?: string;
};

export type ValueMapSide = {
  title?: string;
  subtitle?: string;
  productsAndServices?: ValuePropositionNote[];
  gainCreators?: ValuePropositionNote[];
  painRelievers?: ValuePropositionNote[];
};

export type CustomerSegmentSide = {
  title?: string;
  subtitle?: string;
  customerJobs?: ValuePropositionNote[];
  gains?: ValuePropositionNote[];
  pains?: ValuePropositionNote[];
};

export type ValuePropositionCanvasProps = {
  valueMap: ValueMapSide;
  customerSegment: CustomerSegmentSide;
  className?: string;
};

function StickyNote({
  text,
  tone,
}: {
  text: string;
  tone: 'products' | 'gains' | 'pains' | 'jobs';
}) {
  const toneClass =
    tone === 'products'
      ? 'border-sky-200/80 bg-sky-50 text-sky-950'
      : tone === 'gains'
        ? 'border-indigo-200/80 bg-indigo-50 text-indigo-950'
        : tone === 'pains'
          ? 'border-rose-200/80 bg-rose-50 text-rose-950'
          : 'border-emerald-200/80 bg-emerald-50 text-emerald-950';

  return (
    <li
      className={cn(
        'rounded-md border px-2.5 py-2 text-[11px] leading-snug shadow-sm @[480px]:text-xs',
        toneClass,
      )}
    >
      {text}
    </li>
  );
}

function ZoneHeader({
  icon: Icon,
  label,
  className,
}: {
  icon: typeof Smile;
  label: string;
  className?: string;
}) {
  return (
    <div className={cn('mb-2 flex items-center gap-1.5', className)}>
      <span className="inline-flex size-6 items-center justify-center rounded-full bg-white/80 text-slate-700 shadow-sm ring-1 ring-slate-200/80">
        <Icon className="size-3.5" aria-hidden />
      </span>
      <span className="font-pitch-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-700">
        {label}
      </span>
    </div>
  );
}

export function ValuePropositionCanvas({
  valueMap,
  customerSegment,
  className,
}: ValuePropositionCanvasProps) {
  const products = valueMap.productsAndServices ?? [];
  const gainCreators = valueMap.gainCreators ?? [];
  const painRelievers = valueMap.painRelievers ?? [];
  const jobs = customerSegment.customerJobs ?? [];
  const gains = customerSegment.gains ?? [];
  const pains = customerSegment.pains ?? [];

  return (
    <div
      data-gradian-vpc=""
      className={cn('@container mx-auto w-full min-w-0 max-w-6xl', className)}
    >
      {/* Side-by-side only when the preview pane is wide enough for both maps */}
      <div className="grid items-stretch gap-5 @[780px]:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)] @[780px]:gap-8">
        {/* Value Map — square */}
        <section className="relative overflow-clip rounded-[1.5rem] border border-slate-200 bg-white shadow-xl">
          <header className="border-b border-slate-100 px-4 py-3 @[480px]:px-5">
            <p className="font-pitch-display text-base font-bold text-slate-900 @[480px]:text-lg">
              {valueMap.title?.trim() || 'Value Map'}
            </p>
            {valueMap.subtitle ? (
              <p className="mt-0.5 text-sm text-slate-500">{valueMap.subtitle}</p>
            ) : null}
          </header>

          <div className="relative grid min-h-[18rem] grid-cols-1 gap-px bg-slate-200/70 @[420px]:min-h-[22rem] @[420px]:grid-cols-[1.05fr_1fr] @[420px]:grid-rows-2">
            <div className="relative bg-gradient-to-br from-sky-50 to-white p-3 @[420px]:row-span-2 @[480px]:p-4">
              <ZoneHeader icon={Package} label="Products & services" />
              <ul className="space-y-2">
                {products.map((item) => (
                  <StickyNote key={item.text} text={item.text} tone="products" />
                ))}
              </ul>
            </div>

            <div className="relative bg-gradient-to-br from-violet-50 to-white p-3 @[480px]:p-4">
              <ZoneHeader icon={Presentation} label="Gain creators" />
              <ul className="space-y-2">
                {gainCreators.map((item) => (
                  <StickyNote key={item.text} text={item.text} tone="gains" />
                ))}
              </ul>
            </div>

            <div className="relative bg-gradient-to-br from-rose-50 to-white p-3 @[480px]:p-4">
              <ZoneHeader icon={Pill} label="Pain relievers" />
              <ul className="space-y-2">
                {painRelievers.map((item) => (
                  <StickyNote key={item.text} text={item.text} tone="pains" />
                ))}
              </ul>
            </div>

            <div
              aria-hidden
              className="pointer-events-none absolute right-[calc(50%-1.1rem)] top-1/2 z-[1] hidden size-10 -translate-y-1/2 items-center justify-center rounded-full bg-white text-pitch-violet-600 shadow-md ring-1 ring-slate-200 @[420px]:flex @[480px]:size-12"
            >
              <Gift className="size-5 @[480px]:size-6" />
            </div>
          </div>
        </section>

        {/* Customer Segment — circle-inspired */}
        <section className="relative overflow-clip rounded-[1.5rem] border border-slate-200 bg-white shadow-xl @[780px]:rounded-[2.75rem]">
          <header className="border-b border-slate-100 px-4 py-3 text-center @[480px]:px-5 @[780px]:pt-6">
            <p className="font-pitch-display text-base font-bold text-slate-900 @[480px]:text-lg">
              {customerSegment.title?.trim() || 'Customer Segment'}
            </p>
            {customerSegment.subtitle ? (
              <p className="mt-0.5 text-sm text-slate-500">{customerSegment.subtitle}</p>
            ) : null}
          </header>

          <div className="relative grid min-h-[18rem] grid-cols-1 gap-px bg-slate-200/70 @[420px]:min-h-[22rem] @[420px]:grid-cols-2 @[420px]:grid-rows-2">
            <div className="relative bg-gradient-to-br from-indigo-50 to-white p-3 @[480px]:p-4">
              <ZoneHeader icon={Smile} label="Gains" />
              <ul className="space-y-2">
                {gains.map((item) => (
                  <StickyNote key={item.text} text={item.text} tone="gains" />
                ))}
              </ul>
            </div>

            <div className="relative bg-gradient-to-br from-emerald-50 to-white p-3 @[420px]:row-span-2 @[480px]:p-4">
              <ZoneHeader icon={ClipboardList} label="Customer jobs" />
              <ul className="space-y-2">
                {jobs.map((item) => (
                  <StickyNote key={item.text} text={item.text} tone="jobs" />
                ))}
              </ul>
            </div>

            <div className="relative bg-gradient-to-br from-rose-50 to-white p-3 @[480px]:p-4">
              <ZoneHeader icon={Frown} label="Pains" />
              <ul className="space-y-2">
                {pains.map((item) => (
                  <StickyNote key={item.text} text={item.text} tone="pains" />
                ))}
              </ul>
            </div>

            <div
              aria-hidden
              className="pointer-events-none absolute left-1/2 top-1/2 z-[1] hidden size-10 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-white text-pitch-violet-600 shadow-md ring-1 ring-slate-200 @[420px]:flex @[480px]:size-12"
            >
              <UserRound className="size-5 @[480px]:size-6" />
            </div>
          </div>
        </section>
      </div>

      <p className="mt-4 text-center font-pitch-mono text-[10px] uppercase tracking-[0.18em] text-slate-400">
        Product–market fit · Value map ↔ Customer segment
      </p>
    </div>
  );
}

ValuePropositionCanvas.displayName = 'ValuePropositionCanvas';
