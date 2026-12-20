'use client';

import { useDraggable, type DraggableAttributes } from '@dnd-kit/core';
import type { SyntheticListenerMap } from '@dnd-kit/core/dist/hooks/utilities';
import { CSS } from '@dnd-kit/utilities';
import { GripVertical, MoreHorizontal, X, AlertCircle } from 'lucide-react';
import { cn } from '@/gradian-ui/shared/utils';
import { Button } from '@/components/ui/button';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/ui/tooltip';

export type FormulaChipVariant =
  | 'operator'
  | 'number'
  | 'formData'
  | 'keyValue'
  | 'reference'
  | 'relation'
  | 'context'
  | 'palette';

const variantClasses: Record<FormulaChipVariant, string> = {
  palette:
    'border-violet-200 bg-violet-50 text-violet-800 dark:border-violet-800/50 dark:bg-violet-950/40 dark:text-violet-200',
  operator:
    'border-slate-200 bg-slate-50 text-slate-800 dark:border-slate-700 dark:bg-slate-900/60 dark:text-slate-100',
  number:
    'border-zinc-200 bg-zinc-50 text-zinc-800 dark:border-zinc-700 dark:bg-zinc-900/60 dark:text-zinc-100',
  formData:
    'border-sky-200 bg-sky-50 text-sky-900 dark:border-sky-800/50 dark:bg-sky-950/40 dark:text-sky-100',
  keyValue:
    'border-sky-200 bg-sky-50 text-sky-900 dark:border-sky-800/50 dark:bg-sky-950/40 dark:text-sky-100 ring-1 ring-amber-300/60',
  reference:
    'border-violet-200 bg-violet-50 text-violet-900 dark:border-violet-800/50 dark:bg-violet-950/40 dark:text-violet-100',
  relation:
    'border-emerald-200 bg-emerald-50 text-emerald-900 dark:border-emerald-800/50 dark:bg-emerald-950/40 dark:text-emerald-100',
  context:
    'border-slate-200 bg-slate-50 text-slate-700 dark:border-slate-700 dark:bg-slate-900/60 dark:text-slate-200',
};

export function FormulaTokenChipView({
  label,
  variant = 'palette',
  showGrip = false,
  incomplete = false,
  technicalHint,
  className,
}: {
  label: string;
  variant?: FormulaChipVariant;
  showGrip?: boolean;
  incomplete?: boolean;
  technicalHint?: string;
  className?: string;
}) {
  const chip = (
    <div
      className={cn(
        'inline-flex max-w-[220px] shrink-0 items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium min-h-10',
        variantClasses[variant],
        incomplete && 'border-dashed border-amber-400 dark:border-amber-500',
        className,
      )}
      dir="ltr"
    >
      {showGrip && <GripVertical className="h-3.5 w-3.5 shrink-0 text-slate-400" aria-hidden />}
      {incomplete && <AlertCircle className="h-3.5 w-3.5 shrink-0 text-amber-600" aria-hidden />}
      <span className="truncate">{label}</span>
    </div>
  );

  if (technicalHint) {
    return (
      <TooltipProvider delayDuration={300}>
        <Tooltip>
          <TooltipTrigger asChild>{chip}</TooltipTrigger>
          <TooltipContent side="top" className="max-w-xs font-mono text-xs">
            {technicalHint}
          </TooltipContent>
        </Tooltip>
      </TooltipProvider>
    );
  }

  return chip;
}

export function FormulaTokenChip({
  id,
  label,
  variant = 'palette',
  draggable = false,
  sortable = false,
  sortableListeners,
  sortableAttributes,
  isDragging = false,
  incomplete = false,
  technicalHint,
  onRemove,
  onConfigure,
  className,
}: {
  id: string;
  label: string;
  variant?: FormulaChipVariant;
  draggable?: boolean;
  sortable?: boolean;
  sortableListeners?: SyntheticListenerMap;
  sortableAttributes?: DraggableAttributes;
  isDragging?: boolean;
  incomplete?: boolean;
  technicalHint?: string;
  onRemove?: () => void;
  onConfigure?: () => void;
  className?: string;
}) {
  const { attributes, listeners, setNodeRef, transform, isDragging: isDragActive } = useDraggable({
    id,
    disabled: !draggable || sortable,
  });

  const style =
    draggable && isDragActive
      ? undefined
      : transform
        ? { transform: CSS.Translate.toString(transform) }
        : undefined;

  const showGrip = draggable || sortable;
  const gripProps = sortable
    ? { ...sortableAttributes, ...sortableListeners }
    : { ...attributes, ...listeners };

  return (
    <div
      ref={sortable ? undefined : draggable ? setNodeRef : undefined}
      style={style}
      className={cn(
        'inline-flex items-center gap-0.5',
        draggable && isDragActive && 'opacity-0',
        sortable && isDragging && 'opacity-40',
        className,
      )}
    >
      <div
        className={cn(
          'inline-flex max-w-[220px] shrink-0 items-center gap-1 rounded-lg border px-1.5 py-1 text-xs font-medium min-h-10',
          variantClasses[variant],
          incomplete && 'border-dashed border-amber-400',
        )}
        dir="ltr"
      >
        {showGrip && (
          <button
            type="button"
            className="cursor-grab active:cursor-grabbing touch-none p-0.5 text-slate-400 hover:text-slate-600"
            {...gripProps}
            aria-label={`Drag ${label}`}
          >
            <GripVertical className="h-3.5 w-3.5" />
          </button>
        )}
        {incomplete && <AlertCircle className="h-3.5 w-3.5 shrink-0 text-amber-600" />}
        <span className="truncate max-w-[140px]" title={label}>
          {label}
        </span>
        {onConfigure && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="h-6 w-6 p-0 shrink-0"
            onClick={onConfigure}
            aria-label={`Configure ${label}`}
          >
            <MoreHorizontal className="h-3.5 w-3.5" />
          </Button>
        )}
        {onRemove && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="h-6 w-6 p-0 shrink-0 text-slate-400 hover:text-red-600"
            onClick={onRemove}
            aria-label={`Remove ${label}`}
          >
            <X className="h-3.5 w-3.5" />
          </Button>
        )}
      </div>
    </div>
  );
}
