'use client';

import React, { useState } from 'react';
import { Presentation } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { WhiteboardViewer } from '@/domains/whiteboard/components/WhiteboardViewer';
import { WhiteboardMark } from '@/domains/whiteboard/components/WhiteboardMark';
import { cn } from '@/lib/utils';
import { useLanguageStore } from '@/stores/language.store';
import { getDefaultLanguage, getT } from '@/gradian-ui/shared/utils/translation-utils';
import { TRANSLATION_KEYS } from '@/gradian-ui/shared/translations';
import { resolveWhiteboardFieldId } from '@/gradian-ui/shared/utils/whiteboard-field-value.util';

export const WHITEBOARD_VIEWER_DETAIL_HEIGHT = 'min(65vh, 640px)';
export const WHITEBOARD_VIEWER_PRINT_HEIGHT = 'min(55vh, 520px)';
export const WHITEBOARD_VIEWER_DIALOG_HEIGHT = 'min(70vh, 680px)';

export function isWhiteboardDisplayField(field: {
  component?: string;
  name?: string;
  type?: string;
} | null | undefined): boolean {
  if (!field) return false;
  const component = String(field.component ?? '')
    .toLowerCase()
    .replace(/_/g, '-');
  const type = String(field.type ?? '')
    .toLowerCase()
    .replace(/_/g, '-');
  const name = String(field.name ?? '').trim();
  if (component === 'whiteboard' || component === 'whiteboard-scene') return true;
  if (type === 'whiteboard' || type === 'whiteboard-scene') return true;
  if (name === 'whiteboardJson' || name === 'whiteboard') return true;
  return false;
}

/** Scene fields live on the whiteboards row — use the row id. Link fields store a target id. */
export function resolveWhiteboardDisplayId(
  field: { component?: string; name?: string; type?: string } | null | undefined,
  value: unknown,
  row?: Record<string, unknown> | null,
): string {
  const component = String(field?.component ?? '')
    .toLowerCase()
    .replace(/_/g, '-');
  const type = String(field?.type ?? '')
    .toLowerCase()
    .replace(/_/g, '-');
  const name = String(field?.name ?? '').trim();
  const isScene =
    component === 'whiteboard-scene' ||
    type === 'whiteboard-scene' ||
    name === 'whiteboardJson';

  if (isScene) {
    const rowId = row?.id != null ? String(row.id).trim() : '';
    return rowId;
  }

  return resolveWhiteboardFieldId(value);
}

export type WhiteboardFieldDisplayProps = {
  whiteboardId: string | null | undefined;
  /** Table/list: button + dialog. Detail/print: inline viewer. */
  mode?: 'button' | 'inline';
  height?: string;
  className?: string;
  /** Optional label for the open button (defaults to View Whiteboard). */
  buttonLabel?: string;
};

export function WhiteboardFieldDisplay({
  whiteboardId,
  mode = 'button',
  height = WHITEBOARD_VIEWER_DETAIL_HEIGHT,
  className,
  buttonLabel,
}: WhiteboardFieldDisplayProps) {
  const language = useLanguageStore((s) => s.language) ?? getDefaultLanguage();
  const defaultLang = getDefaultLanguage();
  const [open, setOpen] = useState(false);
  const id = typeof whiteboardId === 'string' ? whiteboardId.trim() : '';

  if (!id) {
    return (
      <span className="text-sm italic text-slate-400 dark:text-slate-500" dir="auto">
        —
      </span>
    );
  }

  const viewLabel =
    buttonLabel ??
    `${getT(TRANSLATION_KEYS.WHITEBOARD_VIEW, language, defaultLang)} ${getT(TRANSLATION_KEYS.WHITEBOARD_FIELD_LABEL, language, defaultLang)}`;

  if (mode === 'inline') {
    return (
      <div className={cn('w-full min-w-0 max-w-full', className)}>
        <WhiteboardViewer whiteboardId={id} height={height} />
      </div>
    );
  }

  return (
    <div className={cn('w-full min-w-0', className)}>
      <Button
        type="button"
        variant="secondary"
        size="sm"
        className="gap-1.5"
        onClick={(e) => {
          e.stopPropagation();
          setOpen(true);
        }}
        onMouseDown={(e) => e.stopPropagation()}
      >
        <Presentation className="h-3.5 w-3.5" aria-hidden />
        {viewLabel}
      </Button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent
          className={cn(
            'flex max-h-[92vh] w-[min(96vw,56rem)] max-w-none flex-col gap-0 overflow-hidden p-0',
            'rounded-[1.75rem] border-slate-200/80 bg-slate-100 dark:border-slate-700 dark:bg-slate-900',
          )}
          onClick={(e) => e.stopPropagation()}
          onMouseDown={(e) => e.stopPropagation()}
        >
          <DialogHeader className="space-y-0 border-b border-slate-200/70 bg-white/80 px-5 py-3.5 dark:border-slate-700/70 dark:bg-slate-950/40">
            <div className="flex items-center gap-3 pe-8">
              <WhiteboardMark size="sm" />
              <DialogTitle className="text-base font-semibold tracking-tight text-slate-900 dark:text-slate-50">
                {getT(TRANSLATION_KEYS.WHITEBOARD_FIELD_LABEL, language, defaultLang)}
              </DialogTitle>
            </div>
          </DialogHeader>
          <div className="min-h-0 flex-1 overflow-hidden bg-white p-3 dark:bg-slate-950/30">
            {open ? (
              <WhiteboardViewer whiteboardId={id} height={WHITEBOARD_VIEWER_DIALOG_HEIGHT} />
            ) : null}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
