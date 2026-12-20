'use client';

import { GitBranch, Pencil } from 'lucide-react';
import { Button } from '@/components/ui/button';
import type { BusinessRuleListItem } from '@/gradian-ui/form-builder/utils/content-type-business-rules-api';
import { cn } from '@/gradian-ui/shared/utils';

export type BusinessRuleListSelection = {
  selectedIds: string[];
  onToggle: (id: string) => void;
};

export type BusinessRuleListProps = {
  rules: BusinessRuleListItem[];
  loading?: boolean;
  loadingMessage?: string;
  emptyMessage?: string;
  readonly?: boolean;
  /** When set, shows checkboxes and highlights selected rows (e.g. link business rules). */
  selection?: BusinessRuleListSelection;
  onOpenGraph: (rule: BusinessRuleListItem) => void;
  /** Omit to hide the edit action. */
  onEditRule?: (rule: BusinessRuleListItem) => void;
  /** Applied to the scrollable `<ul>` or empty/loading wrapper. */
  className?: string;
};

export function BusinessRuleList({
  rules,
  loading = false,
  loadingMessage = 'Loading business rules...',
  emptyMessage = 'No business rules found.',
  readonly = false,
  selection,
  onOpenGraph,
  onEditRule,
  className,
}: BusinessRuleListProps) {
  if (loading) {
    return <div className={cn('p-4 text-sm text-muted-foreground', className)}>{loadingMessage}</div>;
  }

  if (rules.length === 0) {
    return <div className={cn('p-4 text-sm text-muted-foreground', className)}>{emptyMessage}</div>;
  }

  const canToggleRow = Boolean(selection) && !readonly;

  return (
    <ul className={cn('space-y-2 text-xs', className)}>
      {rules.map((r) => {
        const lab = r.label || r.id;
        const checked = selection?.selectedIds.includes(r.id) ?? false;

        const rowToggle = () => {
          if (!selection || readonly) return;
          selection.onToggle(r.id);
        };

        const body = (
          <>
            <p className="break-all font-sans font-bold text-slate-900 dark:text-slate-100">{lab}</p>
            {r.description ? (
              <p className="mt-1 line-clamp-2 text-xs text-muted-foreground">{r.description}</p>
            ) : null}
            <p className="mt-1 text-[11px] font-mono text-slate-500">{r.id}</p>
          </>
        );

        return (
          <li
            key={r.id}
            className={cn(
              'flex items-center gap-2 rounded-xl border px-2 py-1.5',
              'border-slate-200/90 dark:border-slate-700/80 bg-slate-100 dark:bg-slate-800',
              checked &&
                'ring-2 ring-violet-400/70 ring-offset-1 ring-offset-white dark:ring-violet-500/50 dark:ring-offset-slate-900 font-medium',
            )}
          >
            {selection ? (
              <label className="mt-1 inline-flex shrink-0 cursor-pointer items-center self-start">
                <input
                  type="checkbox"
                  className="h-4 w-4 accent-violet-600 disabled:cursor-not-allowed"
                  checked={checked}
                  disabled={readonly}
                  onChange={rowToggle}
                  aria-label={`Link business rule: ${lab}`}
                />
              </label>
            ) : null}

            {canToggleRow ? (
              <button
                type="button"
                className={cn(
                  'flex min-w-0 flex-1 flex-col items-start rounded-xl px-2 py-1.5 text-start transition-colors',
                  'hover:bg-violet-200/50 dark:hover:bg-violet-800/40',
                )}
                onClick={rowToggle}
              >
                {body}
              </button>
            ) : (
              <div className="min-w-0 flex-1 rounded-xl px-2 py-1.5">{body}</div>
            )}

            <div className="flex shrink-0 items-center gap-1 self-center">
              <Button
                type="button"
                variant="square"
                size="icon"
                className="shrink-0"
                aria-label={`Open rule graph: ${lab}`}
                title={`Open rule graph: ${lab}`}
                onClick={(e) => {
                  e.stopPropagation();
                  onOpenGraph(r);
                }}
              >
                <GitBranch className="h-4 w-4" />
              </Button>
              {onEditRule ? (
                <Button
                  type="button"
                  variant="square"
                  size="icon"
                  className="shrink-0"
                  disabled={readonly}
                  aria-label={`Edit rule: ${lab}`}
                  title={`Edit rule: ${lab}`}
                  onClick={(e) => {
                    e.stopPropagation();
                    onEditRule(r);
                  }}
                >
                  <Pencil className="h-4 w-4" />
                </Button>
              ) : null}
            </div>
          </li>
        );
      })}
    </ul>
  );
}
