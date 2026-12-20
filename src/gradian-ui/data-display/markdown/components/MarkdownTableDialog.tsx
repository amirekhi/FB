'use client';

import { useMemo } from 'react';
import { Modal } from '@/gradian-ui/data-display/components/Modal';
import { TableWrapper } from '@/gradian-ui/data-display/table/components/TableWrapper';
import type { TableColumn } from '@/gradian-ui/data-display/table/types';
import { createExpandedMarkdownTableConfig } from '../utils/tableParser';

export interface MarkdownTableDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  columns: TableColumn<Record<string, unknown>>[];
  data: Record<string, unknown>[];
  /** Follow markdown document direction (not UI language). */
  dir?: 'rtl' | 'ltr';
}

export function MarkdownTableDialog({
  open,
  onOpenChange,
  title,
  columns,
  data,
  dir = 'ltr',
}: MarkdownTableDialogProps) {
  const tableConfig = useMemo(
    () => createExpandedMarkdownTableConfig(columns, data, title),
    [columns, data, title],
  );

  return (
    <Modal
      isOpen={open}
      onClose={() => onOpenChange(false)}
      title={title || 'Table'}
      className="max-lg:!inset-0 max-lg:!left-0 max-lg:!top-0 max-lg:!translate-x-0 max-lg:!translate-y-0 max-lg:!h-[100dvh] max-lg:!max-h-[100dvh] max-lg:!w-full max-lg:!max-w-none max-lg:!rounded-none max-lg:m-0 lg:max-w-[90vw] lg:max-h-[88vh]"
      enableMaximize
      fillBodyHeight
      showCloseButton={false}
      // Above AiAgentDialog when expanded from agent markdown; inherits host+1 automatically too.
      elevated
      elevatedStack={4}
    >
      <div className="flex min-h-0 flex-1 flex-col overflow-hidden" dir={dir}>
        <div className="flex min-h-0 flex-1 flex-col overflow-hidden pb-3">
          <TableWrapper
            tableConfig={tableConfig}
            columns={columns}
            data={data}
            showCards={false}
            dir={dir}
          />
        </div>
      </div>
    </Modal>
  );
}
