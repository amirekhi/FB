'use client';

import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { GripVertical } from 'lucide-react';

interface SortableFieldProps {
  id: string;
  children: React.ReactNode;
  isIncomplete?: boolean;
  isInactive?: boolean;
  disabled?: boolean;
  /** `tray` is the AI agent editor field row (no nested card chrome). */
  variant?: 'default' | 'tray';
  index?: number;
}

export function SortableField({
  id,
  children,
  isIncomplete = false,
  isInactive = false,
  disabled = false,
  variant = 'default',
  index,
}: SortableFieldProps) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id, disabled });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
  };

  const isTray = variant === 'tray';

  return (
    <div ref={setNodeRef} style={style} className="relative">
      <div
        className={
          isTray
            ? [
                'group w-full rounded-2xl border transition-all duration-200',
                isDragging
                  ? 'border-violet-300 bg-white shadow-md ring-2 ring-violet-200/70 dark:border-violet-500/50 dark:bg-slate-900 dark:ring-violet-500/20'
                  : isInactive
                    ? 'border-slate-200/80 bg-white/70 opacity-60 dark:border-slate-800 dark:bg-slate-900/50'
                    : isIncomplete
                      ? 'border-amber-300/80 bg-amber-50/80 ring-1 ring-amber-200/80 dark:border-amber-800/70 dark:bg-amber-950/30 dark:ring-amber-800/40'
                      : 'border-slate-200/80 bg-white/95 shadow-sm hover:border-violet-300/80 hover:shadow-md dark:border-slate-800 dark:bg-slate-900/70 dark:hover:border-violet-500/40',
              ].join(' ')
            : `group w-full rounded-xl border transition-all duration-200 ${
                isDragging
                  ? 'border-violet-400 shadow-lg ring-2 ring-violet-200 bg-white dark:bg-slate-800'
                  : isInactive
                    ? 'border-slate-300 bg-white opacity-65 dark:border-slate-700 dark:bg-slate-800/80'
                    : isIncomplete
                      ? 'border-amber-300 bg-amber-50 ring-1 ring-amber-200 shadow-sm dark:bg-amber-900/20'
                      : 'border-slate-300 bg-white hover:border-violet-300 hover:shadow-sm dark:border-slate-600 dark:bg-slate-800 dark:hover:border-violet-500/50'
              }`
        }
      >
        <div className={isTray ? 'p-3' : 'p-3.5'}>
          <div className="flex items-start gap-2.5">
            {disabled ? null : (
            <button
              {...attributes}
              {...listeners}
              className={`mt-0.5 inline-flex h-7 w-7 items-center justify-center rounded-lg border transition-colors cursor-grab active:cursor-grabbing shrink-0 ${
                isInactive
                  ? 'text-slate-300 border-slate-200 bg-slate-100 dark:text-slate-600 dark:border-slate-700 dark:bg-slate-800'
                  : 'text-slate-400 border-transparent bg-transparent group-hover:border-slate-200 group-hover:bg-slate-50 hover:text-slate-600 dark:text-slate-500 dark:group-hover:border-slate-700 dark:group-hover:bg-slate-800 dark:hover:text-slate-300'
              }`}
              aria-label="Reorder field"
            >
              <GripVertical className="h-3.5 w-3.5" />
            </button>
            )}
            {isTray && typeof index === 'number' ? (
              <span className="mt-1 inline-flex h-6 min-w-6 shrink-0 items-center justify-center rounded-full bg-slate-100 px-1.5 font-pitch-mono text-[10px] font-semibold text-slate-500 dark:bg-slate-800 dark:text-slate-400">
                {index + 1}
              </span>
            ) : null}
            <div className="flex-1 min-w-0">
              {children}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

