'use client';

import React, { useEffect, useState } from 'react';
import { Columns3, Sheet } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Modal } from '@/gradian-ui/data-display/components/Modal';
import { cn } from '@/lib/utils';
import { DataTableColumnEditor } from './DataTableColumnEditor';
import { DataTableGridEditor } from './DataTableGridEditor';
import { dataTableModelToJson, normalizeDataTableModel } from './normalize-model';
import type { DataTableModel } from './types';

export type DataTableEditorPane = 'columns' | 'data';

export type DataTableEditorDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  value?: DataTableModel | unknown;
  onSave: (model: DataTableModel) => void;
  title?: string;
  description?: string;
  readOnly?: boolean;
  /** Hide column editor (fill mode: data only). */
  columnsReadOnly?: boolean;
  initialPane?: DataTableEditorPane;
  allowPaneSwitch?: boolean;
  saveLabel?: string;
  cancelLabel?: string;
  closeLabel?: string;
  columnsTabLabel?: string;
  dataTabLabel?: string;
  addColumnLabel?: string;
  addRowLabel?: string;
  columnLabelPlaceholder?: string;
  emptyColumnsLabel?: string;
  resolveLabel?: (label: unknown) => string;
  className?: string;
};

export function DataTableEditorDialog({
  open,
  onOpenChange,
  value,
  onSave,
  title = 'Data table',
  description = 'Edit columns and table data.',
  readOnly = false,
  columnsReadOnly = false,
  initialPane = 'columns',
  allowPaneSwitch = true,
  saveLabel = 'Save',
  cancelLabel = 'Cancel',
  closeLabel = 'Close',
  columnsTabLabel = 'Columns',
  dataTabLabel = 'Data',
  addColumnLabel = 'Add column',
  addRowLabel = 'Add row',
  columnLabelPlaceholder = 'Column label',
  emptyColumnsLabel = 'Add columns first',
  resolveLabel,
  className,
}: DataTableEditorDialogProps) {
  const [draft, setDraft] = useState<DataTableModel>(() =>
    normalizeDataTableModel(value),
  );
  const [pane, setPane] = useState<DataTableEditorPane>(
    columnsReadOnly ? 'data' : initialPane,
  );

  useEffect(() => {
    if (!open) return;
    setDraft(normalizeDataTableModel(value));
    setPane(columnsReadOnly ? 'data' : initialPane);
  }, [open, value, columnsReadOnly, initialPane]);

  const showPaneSwitch = allowPaneSwitch && !columnsReadOnly;

  return (
    <Modal
      isOpen={open}
      onClose={() => onOpenChange(false)}
      title={title}
      description={description}
      size="xl"
      enableMaximize
      fillBodyHeight
      closeOnOutsideClick={false}
      className={cn(
        'overflow-hidden rounded-2xl bg-white dark:bg-slate-950',
        'max-h-[90vh] w-[min(56rem,calc(100vw-1.5rem))] max-w-[56rem]',
        className,
      )}
      actions={
        <div className="flex w-full flex-wrap items-center justify-between gap-2">
          {showPaneSwitch ? (
            <div
              className="inline-flex items-center gap-0.5 rounded-full border border-slate-200 bg-white p-0.5 dark:border-slate-700 dark:bg-slate-900"
              role="group"
            >
              <Button
                type="button"
                size="sm"
                variant={pane === 'columns' ? 'default' : 'ghost'}
                className={cn(
                  'h-8 gap-1.5 rounded-full px-3 text-xs',
                  pane === 'columns' && 'shadow-sm',
                )}
                onClick={() => setPane('columns')}
              >
                <Columns3 className="h-3.5 w-3.5" aria-hidden />
                {columnsTabLabel}
              </Button>
              <Button
                type="button"
                size="sm"
                variant={pane === 'data' ? 'default' : 'ghost'}
                className={cn(
                  'h-8 gap-1.5 rounded-full px-3 text-xs',
                  pane === 'data' && 'shadow-sm',
                )}
                onClick={() => setPane('data')}
              >
                <Sheet className="h-3.5 w-3.5" aria-hidden />
                {dataTabLabel}
              </Button>
            </div>
          ) : (
            <span />
          )}
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
            >
              {readOnly ? closeLabel : cancelLabel}
            </Button>
            {!readOnly ? (
              <Button
                type="button"
                onClick={() => {
                  onSave(dataTableModelToJson(draft));
                  onOpenChange(false);
                }}
              >
                {saveLabel}
              </Button>
            ) : null}
          </div>
        </div>
      }
    >
      <div className="min-h-0 flex-1 overflow-y-auto px-1 pb-1 md:px-2 md:pb-2">
        {pane === 'columns' && !columnsReadOnly ? (
          <DataTableColumnEditor
            columns={draft.columns}
            data={draft.data}
            disabled={readOnly}
            onChange={setDraft}
            addLabel={addColumnLabel}
            labelPlaceholder={columnLabelPlaceholder}
          />
        ) : (
          <DataTableGridEditor
            columns={draft.columns}
            data={draft.data}
            disabled={readOnly}
            onChange={setDraft}
            resolveLabel={resolveLabel}
            addRowLabel={addRowLabel}
            emptyColumnsLabel={emptyColumnsLabel}
          />
        )}
      </div>
    </Modal>
  );
}
