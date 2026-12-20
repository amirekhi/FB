'use client';

import { ChevronDown } from 'lucide-react';
import { cn } from '@/lib/utils';
import { IconRenderer } from '@/gradian-ui/shared/utils/icon-renderer';

export type PhaseRoadmapTone = 'blue' | 'green' | 'violet' | 'amber' | 'slate';

export type PhaseRoadmapItemLayout = 'corner' | 'stacked';

export type PhaseRoadmapItem = {
  id?: string;
  title: string;
  description?: string;
  icon?: string;
};

export type PhaseRoadmapPhase = {
  id?: string;
  title: string;
  subtitle?: string;
  icon?: string;
  tone?: PhaseRoadmapTone;
  /** Grid columns for items (1–3). Defaults from item count. */
  columns?: number;
  /** Item card layout. Defaults: stacked for ≤2 items, corner otherwise. */
  itemLayout?: PhaseRoadmapItemLayout;
  items: PhaseRoadmapItem[];
};

export type PhaseRoadmapProps = {
  eyebrow?: string;
  title?: string;
  subtitle?: string;
  phases: PhaseRoadmapPhase[];
  /** Show the trailing connector under the last phase. Default false. */
  showEndConnector?: boolean;
  className?: string;
  id?: string;
};

const TONE: Record<
  PhaseRoadmapTone,
  { header: string; icon: string; ring: string }
> = {
  blue: {
    header: 'bg-sky-50 dark:bg-sky-950/40',
    icon: 'text-sky-600 dark:text-sky-400',
    ring: 'border-sky-200/80 dark:border-sky-800/60',
  },
  green: {
    header: 'bg-emerald-50 dark:bg-emerald-950/40',
    icon: 'text-emerald-600 dark:text-emerald-400',
    ring: 'border-emerald-200/80 dark:border-emerald-800/60',
  },
  violet: {
    header: 'bg-violet-50 dark:bg-violet-950/40',
    icon: 'text-violet-600 dark:text-violet-400',
    ring: 'border-violet-200/80 dark:border-violet-800/60',
  },
  amber: {
    header: 'bg-amber-50 dark:bg-amber-950/40',
    icon: 'text-amber-600 dark:text-amber-400',
    ring: 'border-amber-200/80 dark:border-amber-800/60',
  },
  slate: {
    header: 'bg-slate-100 dark:bg-slate-900/50',
    icon: 'text-slate-600 dark:text-slate-300',
    ring: 'border-slate-200 dark:border-slate-700',
  },
};

function resolveColumns(phase: PhaseRoadmapPhase): number {
  if (phase.columns != null && phase.columns >= 1 && phase.columns <= 3) {
    return phase.columns;
  }
  const n = phase.items.length;
  if (n <= 1) return 1;
  if (n === 2) return 2;
  return 2;
}

function resolveItemLayout(phase: PhaseRoadmapPhase): PhaseRoadmapItemLayout {
  if (phase.itemLayout === 'corner' || phase.itemLayout === 'stacked') {
    return phase.itemLayout;
  }
  return phase.items.length <= 2 ? 'stacked' : 'corner';
}

function PhaseConnector() {
  return (
    <div className="flex justify-center py-2" aria-hidden>
      <span className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-500 shadow-sm dark:border-slate-600 dark:bg-slate-800 dark:text-slate-300">
        <ChevronDown className="h-3.5 w-3.5" strokeWidth={2.25} />
      </span>
    </div>
  );
}

function ItemTitleRow({
  title,
  icon,
  iconClassName,
  align = 'start',
}: {
  title: string;
  icon?: string;
  iconClassName: string;
  align?: 'start' | 'center';
}) {
  return (
    <div
      className={cn(
        'flex min-w-0 items-center gap-2',
        align === 'center' ? 'justify-center' : 'justify-start',
      )}
    >
      {/* Title first so it leads in both LTR and RTL (inline-start); icon follows. */}
      <h4
        dir="auto"
        className="min-w-0 text-sm font-semibold tracking-tight text-slate-900 dark:text-slate-50"
      >
        {title}
      </h4>
      {icon ? (
        <span className="shrink-0 text-slate-700 dark:text-slate-200" aria-hidden>
          <IconRenderer iconName={icon} className={iconClassName} />
        </span>
      ) : null}
    </div>
  );
}

function PhaseItemCard({
  item,
  layout,
}: {
  item: PhaseRoadmapItem;
  layout: PhaseRoadmapItemLayout;
}) {
  const icon = item.icon?.trim() || undefined;

  if (layout === 'stacked') {
    return (
      <article className="flex min-h-[7.5rem] flex-col items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-5 text-center dark:border-slate-700 dark:bg-slate-900/40">
        <ItemTitleRow
          title={item.title}
          icon={icon}
          iconClassName="h-5 w-5 text-slate-800 dark:text-slate-100"
          align="center"
        />
        {item.description ? (
          <p
            dir="auto"
            className="text-xs leading-relaxed text-slate-500 dark:text-slate-400"
          >
            {item.description}
          </p>
        ) : null}
      </article>
    );
  }

  return (
    <article className="min-h-[6.5rem] rounded-xl border border-slate-200 bg-white px-4 py-4 text-start dark:border-slate-700 dark:bg-slate-900/40">
      <ItemTitleRow
        title={item.title}
        icon={icon}
        iconClassName="h-4 w-4"
        align="start"
      />
      {item.description ? (
        <p
          dir="auto"
          className="mt-1.5 text-xs leading-relaxed text-slate-500 dark:text-slate-400"
        >
          {item.description}
        </p>
      ) : null}
    </article>
  );
}

export function PhaseRoadmap({
  eyebrow,
  title,
  subtitle,
  phases,
  showEndConnector = false,
  className,
  id,
}: PhaseRoadmapProps) {
  if (!phases.length) return null;

  return (
    <section id={id} className={cn('@container w-full min-w-0', className)}>
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-700 dark:bg-slate-950/40 @sm:p-5">
      {(eyebrow || title || subtitle) && (
        <header className="mb-4 space-y-1 text-center @sm:mb-5">
          {eyebrow ? (
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-500 dark:text-slate-400">
              {eyebrow}
            </p>
          ) : null}
          {title ? (
            <h2 className="text-lg font-semibold tracking-tight text-slate-900 dark:text-slate-50 @sm:text-xl">
              {title}
            </h2>
          ) : null}
          {subtitle ? (
            <p dir="auto" className="text-sm text-slate-500 dark:text-slate-400">
              {subtitle}
            </p>
          ) : null}
        </header>
      )}

      <div className="flex flex-col">
        {phases.map((phase, phaseIndex) => {
          const tone = TONE[phase.tone ?? (phaseIndex === 0 ? 'blue' : 'green')];
          const columns = resolveColumns(phase);
          const itemLayout = resolveItemLayout(phase);
          const gridClass =
            columns === 1
              ? 'grid-cols-1'
              : columns === 3
                ? 'grid-cols-1 @sm:grid-cols-3'
                : 'grid-cols-1 @sm:grid-cols-2';

          return (
            <div key={phase.id ?? `phase-${phaseIndex}`} className="flex flex-col">
              {phaseIndex > 0 ? <PhaseConnector /> : null}

              <div
                className={cn(
                  'rounded-xl px-4 py-5 text-center @sm:px-6',
                  tone.header,
                  tone.ring,
                  'border',
                )}
              >
                {phase.icon ? (
                  <div className="mb-2 flex justify-center">
                    <IconRenderer
                      iconName={phase.icon}
                      className={cn('h-6 w-6', tone.icon)}
                    />
                  </div>
                ) : null}
                <h3 className="text-base font-semibold tracking-tight text-slate-900 dark:text-slate-50 @sm:text-lg">
                  {phase.title}
                </h3>
                {phase.subtitle ? (
                  <p
                    dir="auto"
                    className="mt-1.5 text-sm leading-relaxed text-slate-600 dark:text-slate-300"
                  >
                    {phase.subtitle}
                  </p>
                ) : null}
              </div>

              <PhaseConnector />

              <div className={cn('grid gap-3', gridClass)}>
                {phase.items.map((item, itemIndex) => (
                  <PhaseItemCard
                    key={item.id ?? `${phase.id ?? phaseIndex}-item-${itemIndex}`}
                    item={item}
                    layout={itemLayout}
                  />
                ))}
              </div>
            </div>
          );
        })}

        {showEndConnector ? <PhaseConnector /> : null}
      </div>
      </div>
    </section>
  );
}

PhaseRoadmap.displayName = 'PhaseRoadmap';
