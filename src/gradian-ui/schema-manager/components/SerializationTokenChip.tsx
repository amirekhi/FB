'use client';

import { useDraggable, type DraggableAttributes } from '@dnd-kit/core';
import type { SyntheticListenerMap } from '@dnd-kit/core/dist/hooks/utilities';
import { CSS } from '@dnd-kit/utilities';
import { GripVertical, X } from 'lucide-react';
import { cn } from '@/gradian-ui/shared/utils';
import { Button } from '@/components/ui/button';

export type SerializationChipVariant = 'palette' | 'pattern' | 'reset';

const chipVariantClasses: Record<SerializationChipVariant, string> = {
  palette:
    'border-violet-200 bg-violet-50 text-violet-800 dark:border-violet-800/50 dark:bg-violet-950/40 dark:text-violet-200',
  pattern:
    'border-sky-200 bg-sky-50 text-sky-900 dark:border-sky-800/50 dark:bg-sky-950/40 dark:text-sky-100',
  reset:
    'border-amber-200 bg-amber-50 text-amber-900 dark:border-amber-800/50 dark:bg-amber-950/40 dark:text-amber-100',
};

interface SerializationTokenChipViewProps {
  label: string;
  variant?: SerializationChipVariant;
  showGrip?: boolean;
  className?: string;
  children?: React.ReactNode;
}

/** Presentational chip — use in DragOverlay (no dnd hooks). */
export function SerializationTokenChipView({
  label,
  variant = 'palette',
  showGrip = false,
  className,
  children,
}: SerializationTokenChipViewProps) {
  return (
    <div
      className={cn(
        'inline-flex w-fit max-w-none shrink-0 items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium',
        variant === 'palette' && 'min-h-10 touch-manipulation',
        (variant === 'pattern' || variant === 'reset') && 'min-h-10',
        chipVariantClasses[variant],
        className,
      )}
    >
      {showGrip && (
        <GripVertical className="h-3.5 w-3.5 shrink-0 text-slate-400" aria-hidden />
      )}
      <span className="whitespace-nowrap">{label}</span>
      {children}
    </div>
  );
}

interface SerializationTokenChipProps {
  id: string;
  label: string;
  variant?: SerializationChipVariant;
  draggable?: boolean;
  sortable?: boolean;
  sortableListeners?: SyntheticListenerMap;
  sortableAttributes?: DraggableAttributes;
  isDragging?: boolean;
  onRemove?: () => void;
  className?: string;
  children?: React.ReactNode;
}

export function SerializationTokenChip({
  id,
  label,
  variant = 'palette',
  draggable = false,
  sortable = false,
  sortableListeners,
  sortableAttributes,
  isDragging = false,
  onRemove,
  className,
  children,
}: SerializationTokenChipProps) {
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
        'inline-flex w-fit max-w-none shrink-0 items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors',
        variant === 'palette' && 'min-h-10 touch-manipulation',
        (variant === 'pattern' || variant === 'reset') && 'min-h-10',
        chipVariantClasses[variant],
        draggable && isDragActive && 'opacity-0',
        sortable && isDragging && 'opacity-40',
        !draggable && !sortable && isDragActive && 'opacity-60 ring-2 ring-violet-300',
        className,
      )}
    >
      {showGrip && (
        <button
          type="button"
          className="cursor-grab active:cursor-grabbing text-slate-400 hover:text-slate-600 dark:hover:text-slate-300 shrink-0 touch-none"
          {...gripProps}
          aria-label={`Drag ${label}`}
        >
          <GripVertical className="h-3.5 w-3.5" />
        </button>
      )}
      <span className="whitespace-nowrap">{label}</span>
      {children}
      {onRemove && (
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="h-5 w-5 p-0 shrink-0 text-slate-400 hover:text-red-600"
          onClick={onRemove}
          aria-label={`Remove ${label}`}
        >
          <X className="h-3 w-3" />
        </Button>
      )}
    </div>
  );
}
