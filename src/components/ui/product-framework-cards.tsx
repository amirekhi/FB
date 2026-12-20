'use client';

import { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ChevronDown } from 'lucide-react';
import { cn } from '@/lib/utils';

const EASE: [number, number, number, number] = [0.16, 1, 0.3, 1];

export type ProductFrameworkCardItem = {
  id?: string;
  title: string;
  badge: string;
  topics: string[];
};

export type ProductFrameworkCardsProps = {
  cards: ProductFrameworkCardItem[];
  /** When true (default), all cards start expanded. */
  defaultExpanded?: boolean;
  inspirationLabel?: string;
  inspirationHref?: string;
  className?: string;
  /** Highlight a card by id (optional ring). */
  activeId?: string;
  onCardSelect?: (id: string) => void;
};

/**
 * Expandable product-management framework cards (core title + supporting badge + topics).
 * Designed for ```ui product-framework-cards``` YAML and /intro/product-management.
 */
export function ProductFrameworkCards({
  cards,
  defaultExpanded = true,
  inspirationLabel,
  inspirationHref,
  className,
  activeId,
  onCardSelect,
}: ProductFrameworkCardsProps) {
  return (
    <div className={cn('@container w-full min-w-0', className)}>
      <div className="grid gap-3 @sm:grid-cols-2 @xl:grid-cols-3">
        {cards.map((card, index) => {
          const id = card.id ?? `card-${index}`;
          return (
            <FrameworkExpandableCard
              key={id}
              id={id}
              card={card}
              index={index}
              defaultExpanded={defaultExpanded}
              active={activeId != null && activeId === id}
              onSelect={onCardSelect}
            />
          );
        })}
      </div>
      {inspirationLabel ? (
        <p className="mt-8 text-center text-sm text-slate-500 dark:text-slate-400">
          {inspirationHref ? (
            <a
              href={inspirationHref}
              target="_blank"
              rel="noreferrer"
              className="underline decoration-violet-300 underline-offset-4 hover:text-violet-700 dark:hover:text-violet-300"
            >
              {inspirationLabel}
            </a>
          ) : (
            inspirationLabel
          )}
        </p>
      ) : null}
    </div>
  );
}

function FrameworkExpandableCard({
  id,
  card,
  index,
  defaultExpanded,
  active,
  onSelect,
}: {
  id: string;
  card: ProductFrameworkCardItem;
  index: number;
  defaultExpanded: boolean;
  active: boolean;
  onSelect?: (id: string) => void;
}) {
  const [open, setOpen] = useState(defaultExpanded);

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, delay: index * 0.04, ease: EASE }}
      className={cn(
        'overflow-hidden rounded-2xl border bg-white shadow-sm transition-shadow dark:bg-slate-900',
        active
          ? 'border-violet-500 shadow-md ring-1 ring-violet-500/20'
          : 'border-violet-100 dark:border-slate-700',
      )}
    >
      <button
        type="button"
        onClick={() => {
          onSelect?.(id);
          setOpen((v) => !v);
        }}
        className="flex w-full items-start gap-3 px-4 py-4 text-start"
        aria-expanded={open}
      >
        <span
          className={cn(
            'mt-1 size-2.5 shrink-0 rounded-full shadow-sm',
            active ? 'bg-violet-500' : 'bg-lime-400',
          )}
          aria-hidden
        />
        <span className="min-w-0 flex-1">
          <span className="block font-semibold text-slate-900 dark:text-slate-100">{card.title}</span>
          <span className="mt-1.5 inline-flex rounded-full bg-violet-100 px-2.5 py-0.5 text-[10px] font-semibold text-violet-700 dark:bg-violet-500/20 dark:text-violet-200">
            {card.badge}
          </span>
        </span>
        <ChevronDown
          className={cn(
            'size-4 shrink-0 text-slate-400 transition-transform',
            open && 'rotate-180',
          )}
        />
      </button>
      <AnimatePresence initial={false}>
        {open ? (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.28, ease: EASE }}
            className="overflow-hidden border-t border-violet-50 dark:border-slate-800"
          >
            <ul className="space-y-2.5 px-4 py-3.5">
              {card.topics.map((topic) => (
                <li
                  key={topic}
                  className="flex items-start gap-2 text-xs leading-relaxed text-slate-600 dark:text-slate-300"
                >
                  <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-lime-400" aria-hidden />
                  <span>{topic}</span>
                </li>
              ))}
            </ul>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </motion.div>
  );
}

ProductFrameworkCards.displayName = 'ProductFrameworkCards';
