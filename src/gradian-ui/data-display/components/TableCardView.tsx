// Table Card View Component
// Shows table rows as cards in responsive mode

import React from 'react';
import { TableCard } from '../table/components/TableCard';
import { TableColumn } from '../table/types';
import { cn } from '@/gradian-ui/shared/utils';
import {
  resolveIsNewlyAdded,
  useNewItemHighlightContext,
} from '@/gradian-ui/data-display/context/new-item-highlight-context';
import { useLanguageStore } from '@/stores/language.store';
import { getDefaultLanguage, getT } from '@/gradian-ui/shared/utils/translation-utils';
import { TRANSLATION_KEYS } from '@/gradian-ui/shared/translations';

export interface TableCardViewProps<T = any> {
  data: T[];
  columns: TableColumn<T>[];
  /** Field columns inside each card. */
  cardColumns?: 1 | 2 | 3;
  /** How many cards per row in the outer grid. */
  cardsPerRow?: 1 | 2 | 3;
  /** Empty-state copy; defaults to translated "No items found". */
  emptyMessage?: string;
  index?: number;
  disableAnimation?: boolean;
  getRowId?: (row: T, index: number) => string;
  isRowNewlyAdded?: (row: T, index: number) => boolean;
}

export function TableCardView<T = any>({
  data,
  columns,
  cardColumns = 2,
  cardsPerRow = 1,
  emptyMessage,
  index = 0,
  disableAnimation = false,
  getRowId,
  isRowNewlyAdded,
}: TableCardViewProps<T>) {
  const language = useLanguageStore((s) => s.language) ?? getDefaultLanguage();
  const defaultLang = getDefaultLanguage();
  const highlightCtx = useNewItemHighlightContext();
  if (data.length === 0) {
    const resolvedEmpty =
      emptyMessage?.trim() ||
      getT(TRANSLATION_KEYS.EMPTY_NO_ITEMS_FOUND, language, defaultLang) ||
      getT(TRANSLATION_KEYS.EMPTY_NO_ITEMS_ADDED_YET, language, defaultLang) ||
      'No items found';
    return (
      <div className="py-8 text-center text-sm text-slate-500" dir="auto">
        {resolvedEmpty}
      </div>
    );
  }

  const actionColumns = columns.filter((col) => col.id === 'actions');
  const dataColumns = columns.filter((col) => col.id !== 'actions');

  return (
    <div
      className={cn(
        'grid gap-2 p-2 lg:gap-3 lg:p-4',
        cardsPerRow === 1 && 'grid-cols-1',
        cardsPerRow === 2 && 'grid-cols-1 sm:grid-cols-2',
        cardsPerRow === 3 && 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3',
      )}
    >
      {data.map((row, rowIndex) => {
        const rowId = getRowId?.(row, rowIndex) ?? String((row as { id?: unknown })?.id ?? rowIndex);
        const isNew = resolveIsNewlyAdded(rowId, isRowNewlyAdded?.(row, rowIndex), highlightCtx);
        return (
          <TableCard
            key={rowId}
            row={row}
            rowIndex={rowIndex}
            dataColumns={dataColumns}
            actionColumns={actionColumns}
            contentColumns={cardColumns}
            disableAnimation={disableAnimation}
            isNewlyAdded={isNew}
          />
        );
      })}
    </div>
  );
}

TableCardView.displayName = 'TableCardView';
