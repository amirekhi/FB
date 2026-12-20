'use client';

import React, { useMemo, useState } from 'react';
import { Braces } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { DrawerDialog } from '@/gradian-ui/data-display/components/DrawerDialog';
import { CopyContent } from '@/gradian-ui/form-builder/form-elements/components/CopyContent';
import { CodeViewer } from '@/gradian-ui/shared/components/CodeViewer';
import { EvaluationSnapshotEnrichedView } from '@/domains/eqms/components/EvaluationSnapshotEnrichedView';
import { cn } from '@/lib/utils';
import {
  TABLE_CELL_LINK_CLASSES,
} from '@/gradian-ui/shared/configs/ui-config';

export function normalizeJsonFieldValue(value: unknown): string {
  if (value === null || value === undefined) return '';
  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (!trimmed) return '';
    try {
      return JSON.stringify(JSON.parse(trimmed), null, 2);
    } catch {
      return value;
    }
  }
  try {
    return JSON.stringify(value, null, 2);
  } catch {
    return String(value);
  }
}

export function parseJsonFieldObject(value: unknown): Record<string, unknown> | null {
  if (value == null) return null;
  if (typeof value === 'object' && !Array.isArray(value)) {
    return value as Record<string, unknown>;
  }
  if (typeof value === 'string') {
    try {
      const parsed = JSON.parse(value);
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        return parsed as Record<string, unknown>;
      }
    } catch {
      return null;
    }
  }
  return null;
}

export type JsonFieldViewDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  value: unknown;
  /** When true, show enriched evaluation snapshot only (no raw JSON). */
  showEvaluationSummary?: boolean;
  /** Fallback user id when snapshot lacks evaluatedBy (e.g. older records). */
  fallbackEvaluatedBy?: string;
};

/**
 * View-only responsive dialog/drawer for JSON field values (table + detail).
 */
export function JsonFieldViewDialog({
  open,
  onOpenChange,
  title,
  value,
  showEvaluationSummary = false,
  fallbackEvaluatedBy,
}: JsonFieldViewDialogProps) {
  const jsonString = useMemo(() => normalizeJsonFieldValue(value), [value]);
  const hasSnapshot = useMemo(
    () => (showEvaluationSummary ? Boolean(parseJsonFieldObject(value)) : false),
    [showEvaluationSummary, value],
  );

  return (
    <DrawerDialog
      open={open}
      onOpenChange={onOpenChange}
      title={title}
      description={
        showEvaluationSummary ? 'Read-only evaluation snapshot' : 'Read-only JSON'
      }
      alwaysDrawer
      // FormModal uses elevatedStack=2 (~10057). Stack 2 drawers sit at ~10055 and
      // paint behind the host — match PopupPicker / date picker above nested forms.
      elevated
      elevatedStack={4}
      drawerDirection="bottom"
      drawerHeight="auto"
      drawerClassName="!mx-auto !w-[min(100%,48rem)] !max-w-3xl"
      overlayClassName="bg-black/55 backdrop-blur-xl supports-[backdrop-filter]:bg-black/30"
      bodyClassName="px-4 pb-4 pt-2 sm:px-5 sm:pb-5"
      bodyScrollable
      noDragOnContent
      showCloseButton={false}
      headerActions={
        !showEvaluationSummary && jsonString ? <CopyContent content={jsonString} /> : undefined
      }
    >
      <div className="space-y-3">
        {showEvaluationSummary ? (
          open && hasSnapshot ? (
            <EvaluationSnapshotEnrichedView
              value={value}
              fallbackEvaluatedBy={fallbackEvaluatedBy}
            />
          ) : (
            <div className="rounded-lg border border-dashed border-slate-200 px-4 py-8 text-center text-sm text-slate-400 dark:border-slate-700 dark:text-slate-500">
              No evaluation snapshot
            </div>
          )
        ) : jsonString ? (
          <div className="overflow-hidden rounded-lg border border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-800">
            <CodeViewer
              code={jsonString}
              programmingLanguage="json"
              title={title}
              initialLineNumbers={16}
            />
          </div>
        ) : (
          <div className="rounded-lg border border-dashed border-slate-200 px-4 py-8 text-center text-sm text-slate-400 dark:border-slate-700 dark:text-slate-500">
            No data
          </div>
        )}
      </div>
    </DrawerDialog>
  );
}

export type JsonFieldViewTriggerProps = {
  value: unknown;
  title: string;
  /** Compact icon button (table cells) vs truncated text link. */
  variant?: 'icon' | 'preview';
  className?: string;
  showEvaluationSummary?: boolean;
  fallbackEvaluatedBy?: string;
};

/**
 * Table/detail trigger that opens {@link JsonFieldViewDialog}.
 */
export function JsonFieldViewTrigger({
  value,
  title,
  variant = 'preview',
  className,
  showEvaluationSummary = false,
  fallbackEvaluatedBy,
}: JsonFieldViewTriggerProps) {
  const [open, setOpen] = useState(false);
  const jsonString = useMemo(() => normalizeJsonFieldValue(value), [value]);
  const isEmpty = !jsonString;

  if (isEmpty) {
    return (
      <span className="text-sm text-slate-400 dark:text-slate-500" dir="auto">
        —
      </span>
    );
  }

  const preview =
    jsonString.length > 72 ? `${jsonString.slice(0, 72).trim()}...` : jsonString;

  return (
    <>
      {variant === 'icon' ? (
        <Button
          type="button"
          variant="secondary"
          size="icon"
          className={cn(
            'h-8 w-8 shrink-0 rounded-md border border-sky-200 bg-sky-50 text-sky-700 hover:bg-sky-100 dark:border-sky-800 dark:bg-sky-950/40 dark:text-sky-300',
            className,
          )}
          title={`View ${title}`}
          data-inhibit-dynamic-card-view
          onClick={(e) => {
            e.stopPropagation();
            setOpen(true);
          }}
          onMouseDown={(e) => e.stopPropagation()}
        >
          <Braces className="h-4 w-4" />
          <span className="sr-only">View {title}</span>
        </Button>
      ) : (
        <button
          type="button"
          dir="auto"
          data-inhibit-dynamic-card-view
          className={cn(TABLE_CELL_LINK_CLASSES, 'max-w-full text-start font-mono', className)}
          title="Click to view"
          onClick={(e) => {
            e.stopPropagation();
            setOpen(true);
          }}
          onMouseDown={(e) => e.stopPropagation()}
        >
          {preview}
        </button>
      )}
      <JsonFieldViewDialog
        open={open}
        onOpenChange={setOpen}
        title={title}
        value={value}
        showEvaluationSummary={showEvaluationSummary}
        fallbackEvaluatedBy={fallbackEvaluatedBy}
      />
    </>
  );
}

export function isEvaluationSnapshotField(field: { name?: unknown; id?: unknown } | null | undefined): boolean {
  const name = String(field?.name ?? '')
    .trim()
    .toLowerCase();
  const id = String(field?.id ?? '')
    .trim()
    .toLowerCase();
  return (
    name === 'evaluationsnapshot' ||
    name === 'evaluation_snapshot' ||
    id === 'evaluation-snapshot' ||
    id === 'evaluationsnapshot'
  );
}
