'use client';

import React from 'react';
import { Button } from '@/components/ui/button';
import { Loader2 } from 'lucide-react';

interface TableInlineEditorProps {
  changedCount: number;
  isSaving: boolean;
  onCancel: () => void;
  onReset: () => void;
  onSave: () => void;
  saveLabel: string;
  resetLabel: string;
  cancelLabel: string;
}

export function TableInlineEditor({
  changedCount,
  isSaving,
  onCancel,
  onReset,
  onSave,
  saveLabel,
  resetLabel,
  cancelLabel,
}: TableInlineEditorProps) {
  return (
    <div className="mb-3 flex flex-wrap items-center justify-end gap-2 rounded-lg border border-violet-200/70 bg-violet-50/50 p-2 dark:border-violet-800 dark:bg-violet-950/20">
      <div className="me-auto text-xs text-slate-600 dark:text-slate-300">
        {changedCount} changed
      </div>
      <Button type="button" variant="outline" size="sm" onClick={onCancel} disabled={isSaving}>
        {cancelLabel}
      </Button>
      <Button type="button" variant="outline" size="sm" onClick={onReset} disabled={isSaving || changedCount === 0}>
        {resetLabel}
      </Button>
      <Button type="button" size="sm" onClick={onSave} disabled={isSaving || changedCount === 0}>
        {isSaving ? <Loader2 className="me-2 h-4 w-4 animate-spin" /> : null}
        {saveLabel}
      </Button>
    </div>
  );
}

