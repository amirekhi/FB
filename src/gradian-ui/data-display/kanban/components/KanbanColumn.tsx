import React from 'react';
import { useDroppable } from '@dnd-kit/core';
import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { cn } from '@/lib/utils';
import { IconRenderer } from '@/gradian-ui/shared/utils/icon-renderer';
import { GripVertical } from 'lucide-react';
import { resolveDisplayLabel, getDefaultLanguage } from '@/gradian-ui/shared/utils/translation-utils';
import { useLanguageStore } from '@/stores/language.store';
import { getNodeBorderColor } from '@/domains/graph-designer/utils/color-mapper';

/** Label may be a string or a localized value (e.g. { en: "To Do", fa: "انجام شود" } or array of same). */
export interface KanbanColumnMeta {
  id: string;
  label: string | Record<string, string> | Array<Record<string, string>>;
  color?: string;
  icon?: string;
}

interface KanbanColumnProps {
  column: KanbanColumnMeta;
  count: number;
  emptyLabel: string;
  handleLabel: string;
  allowReorder?: boolean;
  isDropHovered?: boolean;
  children: React.ReactNode;
}

function getDotColor(color?: string): string {
  if (!color) return getNodeBorderColor('violet');
  return getNodeBorderColor(color);
}

/** Flat column trays — color via border only (no wash gradients). */
const COLUMN_SHELL =
  'bg-slate-100/90 dark:bg-[#1a1a1d]';

function getColumnSurfaceClasses(color?: string): string {
  const c = (color ?? 'slate').toLowerCase().trim();
  const map: Record<string, string> = {
    black: cn('border-slate-400/70 dark:border-slate-500/40', COLUMN_SHELL),
    slate: cn('border-slate-300/80 dark:border-white/[0.1]', COLUMN_SHELL),
    gray: cn('border-slate-300/80 dark:border-white/[0.1]', COLUMN_SHELL),
    zinc: cn('border-zinc-300/80 dark:border-white/[0.1]', COLUMN_SHELL),
    orange: cn('border-orange-400/55 dark:border-orange-400/25', COLUMN_SHELL),
    amber: cn('border-amber-400/55 dark:border-amber-400/25', COLUMN_SHELL),
    yellow: cn('border-amber-400/55 dark:border-amber-400/25', COLUMN_SHELL),
    red: cn('border-rose-400/55 dark:border-rose-400/28', COLUMN_SHELL),
    rose: cn('border-rose-400/55 dark:border-rose-400/28', COLUMN_SHELL),
    violet: cn('border-violet-400/45 dark:border-violet-400/22', COLUMN_SHELL),
    purple: cn('border-violet-400/45 dark:border-violet-400/22', COLUMN_SHELL),
    blue: cn('border-sky-400/50 dark:border-sky-400/22', COLUMN_SHELL),
    sky: cn('border-sky-400/50 dark:border-sky-400/22', COLUMN_SHELL),
    cyan: cn('border-cyan-400/50 dark:border-cyan-400/22', COLUMN_SHELL),
    teal: cn('border-teal-400/50 dark:border-teal-400/22', COLUMN_SHELL),
    emerald: cn('border-emerald-400/50 dark:border-emerald-400/22', COLUMN_SHELL),
    green: cn('border-emerald-400/50 dark:border-emerald-400/22', COLUMN_SHELL),
  };
  return map[c] ?? map.slate;
}

function getColumnBadgeClasses(color?: string): string {
  const c = (color ?? 'slate').toLowerCase().trim();
  const map: Record<string, string> = {
    black: 'bg-slate-900 text-white ring-slate-700/40 dark:bg-white/15 dark:text-slate-50 dark:ring-white/15',
    slate: 'bg-slate-800 text-white ring-slate-600/40 dark:bg-white/15 dark:text-slate-50 dark:ring-white/15',
    gray: 'bg-slate-800 text-white ring-slate-600/40 dark:bg-white/15 dark:text-slate-50 dark:ring-white/15',
    zinc: 'bg-zinc-800 text-white ring-zinc-600/40 dark:bg-white/15 dark:text-slate-50 dark:ring-white/15',
    orange: 'bg-orange-600 text-white ring-orange-500/40 dark:bg-orange-500/25 dark:text-orange-50 dark:ring-orange-300/25',
    amber: 'bg-amber-600 text-white ring-amber-500/40 dark:bg-amber-500/25 dark:text-amber-50 dark:ring-amber-300/25',
    yellow: 'bg-amber-600 text-white ring-amber-500/40 dark:bg-amber-500/25 dark:text-amber-50 dark:ring-amber-300/25',
    red: 'bg-rose-600 text-white ring-rose-500/40 dark:bg-rose-500/25 dark:text-rose-50 dark:ring-rose-300/25',
    rose: 'bg-rose-600 text-white ring-rose-500/40 dark:bg-rose-500/25 dark:text-rose-50 dark:ring-rose-300/25',
    violet: 'bg-violet-600 text-white ring-violet-500/40 dark:bg-violet-500/25 dark:text-violet-50 dark:ring-violet-300/25',
    purple: 'bg-violet-600 text-white ring-violet-500/40 dark:bg-violet-500/25 dark:text-violet-50 dark:ring-violet-300/25',
    blue: 'bg-sky-600 text-white ring-sky-500/40 dark:bg-sky-500/25 dark:text-sky-50 dark:ring-sky-300/25',
    sky: 'bg-sky-600 text-white ring-sky-500/40 dark:bg-sky-500/25 dark:text-sky-50 dark:ring-sky-300/25',
    cyan: 'bg-cyan-600 text-white ring-cyan-500/40 dark:bg-cyan-500/25 dark:text-cyan-50 dark:ring-cyan-300/25',
    teal: 'bg-teal-600 text-white ring-teal-500/40 dark:bg-teal-500/25 dark:text-teal-50 dark:ring-teal-300/25',
    emerald: 'bg-emerald-600 text-white ring-emerald-500/40 dark:bg-emerald-500/25 dark:text-emerald-50 dark:ring-emerald-300/25',
    green: 'bg-emerald-600 text-white ring-emerald-500/40 dark:bg-emerald-500/25 dark:text-emerald-50 dark:ring-emerald-300/25',
  };
  return map[c] ?? map.slate;
}

export function KanbanColumn({ column, count, emptyLabel, handleLabel, allowReorder = false, isDropHovered = false, children }: KanbanColumnProps) {
  const language = useLanguageStore((s) => s.getLanguage?.()) ?? getDefaultLanguage();
  const defaultLang = getDefaultLanguage();
  const columnLabel = resolveDisplayLabel(column.label, language, defaultLang);

  const {
    setNodeRef: setSortableNodeRef,
    attributes,
    listeners,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: `col:${column.id}`, disabled: !allowReorder });
  const { setNodeRef: setDroppableNodeRef, isOver } = useDroppable({ id: `col:${column.id}` });

  const style: React.CSSProperties = {
    transform: CSS.Transform.toString(transform),
    transition: isDragging ? undefined : transition,
  };

  return (
    <div
      ref={setSortableNodeRef}
      style={style}
      className={cn(
        'flex h-full min-w-[260px] flex-1 basis-0 flex-col rounded-[1.75rem] border p-3 shadow-none',
        getColumnSurfaceClasses(column.color),
        isDragging && 'opacity-70',
      )}
    >
      <div className="mb-3 flex items-center justify-between rounded-xl px-1 py-1">
        <div className="flex min-w-0 items-center gap-2">
          {allowReorder ? (
            <button
              type="button"
              {...attributes}
              {...listeners}
              className="inline-flex h-7 w-7 shrink-0 cursor-grab items-center justify-center rounded-md bg-white/90 text-slate-500 shadow-none ring-1 ring-black/5 transition hover:text-slate-800 active:cursor-grabbing dark:bg-white/10 dark:ring-white/10 dark:hover:text-slate-200"
              aria-label={handleLabel}
            >
              <GripVertical className="h-3.5 w-3.5" />
            </button>
          ) : null}
          <span
            className="h-2.5 w-2.5 shrink-0 rounded-full ring-2 ring-white/80 dark:ring-black/20"
            style={{ backgroundColor: getDotColor(column.color) }}
          />
          {column.icon ? (
            <IconRenderer iconName={column.icon} className="h-4 w-4 text-slate-700 dark:text-slate-200" />
          ) : null}
          <span className="truncate text-sm font-semibold text-slate-900 dark:text-slate-50">
            {columnLabel}
          </span>
        </div>
        <span
          className={cn(
            'rounded-full px-2 py-0.5 text-xs font-semibold tabular-nums ring-1',
            getColumnBadgeClasses(column.color),
          )}
        >
          {count}
        </span>
      </div>

      <div
        ref={setDroppableNodeRef}
        className={cn(
          'flex-1 space-y-2 overflow-y-auto rounded-xl border border-transparent p-1 transition-colors',
          (isOver || isDropHovered) &&
            'border border-dashed border-slate-400/55 bg-white/70 dark:border-white/25 dark:bg-black/20',
        )}
      >
        {count === 0 ? (
          <div className="rounded-xl border border-dashed border-black/10 bg-white/50 p-4 text-center text-xs text-slate-500 dark:border-white/15 dark:bg-black/20 dark:text-slate-400">
            {emptyLabel}
          </div>
        ) : (
          children
        )}
      </div>
    </div>
  );
}
