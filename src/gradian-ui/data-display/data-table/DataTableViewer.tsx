'use client';

import React, { useMemo } from 'react';
import { cn } from '@/lib/utils';
import {
  MODERN_KV_KEY_CELL_CLASS,
  MODERN_KV_VALUE_CELL_CLASS,
  MODERN_TABLE_CLASS,
  MODERN_TABLE_ROW_ZEBRA_CLASS,
  MODERN_TABLE_SHELL_CLASS,
  MODERN_TABLE_TD_CLASS,
  MODERN_TABLE_TH_CLASS,
} from './modern-table-styles';
import { normalizeDataTableModel } from './normalize-model';
import { normalizeDataTableRows } from './normalize-rows';
import type { DataTableColumn, DataTableDataRow, DataTableKvRow, DataTableModel } from './types';

export type DataTableViewerProps = {
  /** Modern `{ columns, data }` model, legacy `{ rows }`, or raw rows. */
  model?: DataTableModel | unknown;
  /** @deprecated Prefer `model`. Legacy key/value rows. */
  rows?: DataTableKvRow[] | unknown;
  emptyLabel?: string;
  keyHeader?: string;
  valueHeader?: string;
  className?: string;
  /** When false, hide the header row. Default true. */
  showHeader?: boolean;
  resolveLabel?: (label: unknown) => string;
};

function isLegacyKvModel(columns: DataTableColumn[]): boolean {
  return (
    columns.length === 2 &&
    columns[0]?.id === 'col_key' &&
    columns[1]?.id === 'col_value'
  );
}

export function DataTableViewer({
  model: rawModel,
  rows: rawRows,
  emptyLabel = 'No rows',
  keyHeader = 'Key',
  valueHeader = 'Value',
  className,
  showHeader = true,
  resolveLabel = (label) => String(label ?? ''),
}: DataTableViewerProps) {
  const model = useMemo(() => {
    if (rawModel != null) return normalizeDataTableModel(rawModel);
    if (rawRows != null) return normalizeDataTableModel({ rows: rawRows });
    return normalizeDataTableModel(null);
  }, [rawModel, rawRows]);

  const { columns, data } = model;

  if (!columns.length || !data.length) {
    return (
      <div
        className={cn(
          MODERN_TABLE_SHELL_CLASS,
          'px-4 py-6 text-center text-xs text-slate-500 dark:text-slate-400',
          className,
        )}
      >
        {emptyLabel}
      </div>
    );
  }

  const legacyKv = isLegacyKvModel(columns);
  if (legacyKv) {
    const rows: DataTableDataRow[] = data;
    const hasContent = rows.some(
      (row) =>
        String(row.cells.col_key ?? '').trim() ||
        String(row.cells.col_value ?? '').trim(),
    );
    if (!hasContent) {
      return (
        <div
          className={cn(
            MODERN_TABLE_SHELL_CLASS,
            'px-4 py-6 text-center text-xs text-slate-500 dark:text-slate-400',
            className,
          )}
        >
          {emptyLabel}
        </div>
      );
    }

    return (
      <div className={cn(MODERN_TABLE_SHELL_CLASS, className)}>
        <div className="overflow-x-auto">
          <table className={MODERN_TABLE_CLASS}>
            {showHeader ? (
              <thead>
                <tr>
                  <th className={MODERN_TABLE_TH_CLASS}>{keyHeader}</th>
                  <th className={MODERN_TABLE_TH_CLASS}>{valueHeader}</th>
                </tr>
              </thead>
            ) : null}
            <tbody>
              {rows.map((row, index) => (
                <tr
                  key={row.id || `kv-${index}`}
                  className={index % 2 === 1 ? MODERN_TABLE_ROW_ZEBRA_CLASS : undefined}
                >
                  <th scope="row" className={MODERN_KV_KEY_CELL_CLASS}>
                    <span dir="auto" className="wrap-break-word">
                      {String(row.cells.col_key ?? '').trim() || '—'}
                    </span>
                  </th>
                  <td className={MODERN_KV_VALUE_CELL_CLASS}>
                    <span dir="auto" className="whitespace-pre-wrap wrap-break-word">
                      {String(row.cells.col_value ?? '').trim() || '—'}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  const hasContent = data.some((row) =>
    columns.some((col) => String(row.cells?.[col.id] ?? '').trim()),
  );
  if (!hasContent) {
    return (
      <div
        className={cn(
          MODERN_TABLE_SHELL_CLASS,
          'px-4 py-6 text-center text-xs text-slate-500 dark:text-slate-400',
          className,
        )}
      >
        {emptyLabel}
      </div>
    );
  }

  return (
    <div className={cn(MODERN_TABLE_SHELL_CLASS, className)}>
      <div className="overflow-x-auto">
        <table className={MODERN_TABLE_CLASS}>
          {showHeader ? (
            <thead>
              <tr>
                {columns.map((col) => (
                  <th key={col.id} className={MODERN_TABLE_TH_CLASS}>
                    <span dir="auto">{resolveLabel(col.label) || '—'}</span>
                  </th>
                ))}
              </tr>
            </thead>
          ) : null}
          <tbody>
            {data.map((row, index) => (
              <tr
                key={row.id || `row-${index}`}
                className={index % 2 === 1 ? MODERN_TABLE_ROW_ZEBRA_CLASS : undefined}
              >
                {columns.map((col) => (
                  <td key={col.id} className={MODERN_TABLE_TD_CLASS}>
                    <span dir="auto" className="whitespace-pre-wrap wrap-break-word">
                      {String(row.cells?.[col.id] ?? '').trim() || '—'}
                    </span>
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

/** @deprecated Prefer normalizeDataTableModel — kept for call sites expecting KV. */
export function dataTableViewerLegacyRows(raw: unknown) {
  return normalizeDataTableRows(raw);
}
