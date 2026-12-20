'use client';

import { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ChevronDown,
  Factory,
  Gift,
  Heart,
  Link2,
  ListChecks,
  Tags,
  Truck,
  Users,
  Wallet,
  type LucideIcon,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { useLanguageStore } from '@/stores/language.store';
import { getDefaultLanguage, getT } from '@/gradian-ui/shared/utils/translation-utils';
import { TRANSLATION_KEYS } from '@/gradian-ui/shared/translations';

export type BusinessModelCanvasBlock = {
  id: string;
  title: string;
  prompt?: string;
  icon?: string;
  tone?: 'infra' | 'value' | 'customer' | 'finance' | string;
  items?: string[];
};

export type BusinessModelCanvasProps = {
  title?: string;
  subtitle?: string;
  designedFor?: string;
  designedBy?: string;
  version?: string;
  attributionLabel?: string;
  attributionHref?: string;
  blocks: BusinessModelCanvasBlock[];
  className?: string;
};

const EASE: [number, number, number, number] = [0.16, 1, 0.3, 1];

const ICONS: Record<string, LucideIcon> = {
  Link2,
  ListChecks,
  Factory,
  Gift,
  Heart,
  Truck,
  Users,
  Tags,
  Wallet,
  partners: Link2,
  activities: ListChecks,
  resources: Factory,
  value: Gift,
  relationships: Heart,
  channels: Truck,
  segments: Users,
  costs: Tags,
  revenue: Wallet,
};

const TONE: Record<string, { shell: string; icon: string; note: string; accent: string }> = {
  infra: {
    shell: 'border-pitch-violet-100 bg-pitch-violet-50/50',
    icon: 'bg-pitch-violet-100 text-pitch-violet-600',
    note: 'bg-pitch-ink-0 border-pitch-violet-100 text-pitch-ink-700',
    accent: 'bg-pitch-violet-500',
  },
  value: {
    shell: 'border-pitch-lime-300/50 bg-gradient-to-b from-pitch-lime-300/20 to-pitch-violet-50/40',
    icon: 'bg-pitch-lime-300 text-pitch-ink-900',
    note: 'bg-pitch-ink-0 border-pitch-lime-300/35 text-pitch-ink-800',
    accent: 'bg-pitch-lime-300',
  },
  customer: {
    shell: 'border-pitch-violet-200 bg-pitch-violet-100/45',
    icon: 'bg-pitch-violet-500 text-white',
    note: 'bg-pitch-ink-0 border-pitch-violet-100 text-pitch-ink-700',
    accent: 'bg-pitch-violet-400',
  },
  finance: {
    shell: 'border-pitch-ink-200 bg-pitch-ink-50/90',
    icon: 'bg-pitch-ink-900 text-pitch-lime-300',
    note: 'bg-pitch-ink-0 border-pitch-ink-200 text-pitch-ink-700',
    accent: 'bg-pitch-ink-700',
  },
};

const GRID_AREAS: Record<string, string> = {
  partners: 'partners',
  activities: 'activities',
  resources: 'resources',
  value: 'value',
  relationships: 'relationships',
  channels: 'channels',
  segments: 'segments',
  costs: 'costs',
  revenue: 'revenue',
};

const DEFAULT_ORDER = [
  'partners',
  'activities',
  'resources',
  'value',
  'relationships',
  'channels',
  'segments',
  'costs',
  'revenue',
];

export function BusinessModelCanvasUi({
  title,
  subtitle,
  designedFor,
  designedBy,
  version,
  attributionLabel,
  attributionHref,
  blocks,
  className,
}: BusinessModelCanvasProps) {
  const language = useLanguageStore((s) => s.language) || getDefaultLanguage();
  const defaultLang = getDefaultLanguage();
  const t = (key: string) => getT(key, language, defaultLang);
  const trimmedTitle = title?.trim();
  const resolvedTitle =
    !trimmedTitle || trimmedTitle === 'Business Model Canvas'
      ? t(TRANSLATION_KEYS.BMC_TITLE_DEFAULT)
      : trimmedTitle;

  const byId = Object.fromEntries(blocks.map((b) => [b.id, b]));
  const ordered =
    DEFAULT_ORDER.map((id) => byId[id]).filter(Boolean) as BusinessModelCanvasBlock[];
  const leftover = blocks.filter((b) => !DEFAULT_ORDER.includes(b.id));
  const all = [...ordered, ...leftover];

  return (
    <div className={cn('@container w-full min-w-0 space-y-6', className)}>
      <div className="flex flex-col gap-3 rounded-2xl border border-pitch-violet-100 bg-pitch-ink-0 p-4 shadow-sm @[480px]:flex-row @[480px]:items-center @[480px]:justify-between @[480px]:px-5">
        <div>
          <p className="font-pitch-display text-lg font-bold text-pitch-ink-900 @[480px]:text-xl">{resolvedTitle}</p>
          {subtitle ? <p className="mt-0.5 text-xs text-pitch-ink-500 @[480px]:text-sm">{subtitle}</p> : null}
        </div>
        <div className="flex flex-wrap gap-2 text-[11px] font-medium text-pitch-ink-500">
          {designedFor ? (
            <MetaChip label={t(TRANSLATION_KEYS.BMC_LABEL_FOR)} value={designedFor} />
          ) : null}
          {designedBy ? (
            <MetaChip label={t(TRANSLATION_KEYS.BMC_LABEL_BY)} value={designedBy} />
          ) : null}
          {version ? (
            <MetaChip label={t(TRANSLATION_KEYS.BMC_LABEL_VERSION)} value={version} />
          ) : null}
        </div>
      </div>

      {/* Classic 5-col Osterwalder only when the pane can fit it */}
      <div
        className="hidden gap-3 @[980px]:grid"
        style={{
          gridTemplateColumns: '1.05fr 1fr 1.2fr 1fr 1.05fr',
          gridTemplateAreas: `
            "partners activities value relationships segments"
            "partners resources value channels segments"
            "costs costs revenue revenue revenue"
          `,
        }}
      >
        {DEFAULT_ORDER.map((id) => {
          const block = byId[id];
          if (!block) return null;
          return (
            <CanvasCell
              key={id}
              block={block}
              area={GRID_AREAS[id]}
              featured={id === 'value' || id === 'partners' || id === 'segments'}
            />
          );
        })}
      </div>

      <div className="hidden gap-3 @[560px]:grid @[560px]:grid-cols-2 @[980px]:hidden">
        {all.map((block) => (
          <CanvasCell key={block.id} block={block} featured={block.id === 'value'} />
        ))}
      </div>

      <div className="space-y-2.5 @[560px]:hidden">
        {all.map((block, index) => (
          <MobileCanvasCard key={block.id} block={block} index={index} defaultOpen={index < 2} />
        ))}
      </div>

      {attributionLabel ? (
        <p className="text-center text-xs text-pitch-ink-400">
          {attributionHref ? (
            <a
              href={attributionHref}
              target="_blank"
              rel="noreferrer"
              className="underline decoration-pitch-violet-200 underline-offset-4 hover:text-pitch-violet-600"
            >
              {attributionLabel}
            </a>
          ) : (
            attributionLabel
          )}
        </p>
      ) : null}
    </div>
  );
}

function MetaChip({ label, value }: { label: string; value: string }) {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-pitch-violet-50 px-2.5 py-1 text-pitch-violet-700">
      <span className="opacity-60">{label}</span>
      <span className="font-semibold">{value}</span>
    </span>
  );
}

function CanvasCell({
  block,
  featured,
  area,
}: {
  block: BusinessModelCanvasBlock;
  featured?: boolean;
  area?: string;
}) {
  const tone = TONE[block.tone || ''] ?? (block.id === 'value' ? TONE.value : TONE.infra);
  const Icon = ICONS[block.icon || ''] ?? ICONS[block.id] ?? Gift;
  const items = block.items ?? [];

  return (
    <article
      style={area ? { gridArea: area } : undefined}
      className={cn(
        'flex min-h-0 flex-col overflow-hidden rounded-2xl border p-3.5 shadow-sm transition-shadow hover:shadow-md @[980px]:min-h-[10.5rem] @[980px]:p-4',
        tone.shell,
        featured && '@[980px]:min-h-[13.5rem]',
      )}
    >
      <header className="mb-2.5 flex items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 className="font-pitch-display text-sm font-bold tracking-tight text-pitch-ink-900 @[980px]:text-base">
            {block.title}
          </h3>
          {block.prompt ? (
            <p className="mt-0.5 text-[11px] leading-snug text-pitch-ink-500 @[980px]:text-xs">{block.prompt}</p>
          ) : null}
        </div>
        <span className={cn('flex size-8 shrink-0 items-center justify-center rounded-xl @[980px]:size-9', tone.icon)}>
          <Icon className="size-4 @[980px]:size-[1.125rem]" aria-hidden />
        </span>
      </header>
      <ul className="mt-auto flex flex-col gap-1.5">
        {items.map((item) => (
          <li
            key={item}
            className={cn(
              'rounded-xl border px-2.5 py-1.5 text-[11px] font-medium leading-snug shadow-[0_1px_0_rgba(15,8,40,0.04)] @[980px]:text-xs',
              tone.note,
            )}
          >
            <span className={cn('me-1.5 inline-block size-1.5 rounded-full align-middle', tone.accent)} />
            {item}
          </li>
        ))}
      </ul>
    </article>
  );
}

function MobileCanvasCard({
  block,
  index,
  defaultOpen,
}: {
  block: BusinessModelCanvasBlock;
  index: number;
  defaultOpen: boolean;
}) {
  const [open, setOpen] = useState(defaultOpen);
  const tone = TONE[block.tone || ''] ?? (block.id === 'value' ? TONE.value : TONE.infra);
  const Icon = ICONS[block.icon || ''] ?? ICONS[block.id] ?? Gift;
  const items = block.items ?? [];

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3, delay: index * 0.04, ease: EASE }}
      className={cn('overflow-hidden rounded-2xl border', tone.shell)}
    >
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="flex w-full items-center gap-3 px-4 py-3.5 text-start"
        aria-expanded={open}
      >
        <span className={cn('flex size-9 shrink-0 items-center justify-center rounded-xl', tone.icon)}>
          <Icon className="size-4" aria-hidden />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block font-semibold text-pitch-ink-900">{block.title}</span>
          {block.prompt ? <span className="mt-0.5 block text-xs text-pitch-ink-500">{block.prompt}</span> : null}
        </span>
        <ChevronDown
          className={cn('size-4 shrink-0 text-pitch-ink-400 transition-transform', open && 'rotate-180')}
        />
      </button>
      <AnimatePresence initial={false}>
        {open ? (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.28, ease: EASE }}
            className="overflow-hidden border-t border-pitch-violet-100/60"
          >
            <ul className="space-y-1.5 px-4 py-3">
              {items.map((item) => (
                <li
                  key={item}
                  className={cn('rounded-xl border px-3 py-2 text-xs font-medium leading-relaxed', tone.note)}
                >
                  {item}
                </li>
              ))}
            </ul>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </motion.div>
  );
}

BusinessModelCanvasUi.displayName = 'BusinessModelCanvasUi';
