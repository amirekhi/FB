'use client';

import React, { useId, useMemo } from 'react';
import { Table2 } from 'lucide-react';
import { Switch } from '@/components/ui/switch';
import { TableWrapper } from '@/gradian-ui/data-display/table/components/TableWrapper';
import type { TableColumn, TableConfig } from '@/gradian-ui/data-display/table/types';
import { CodeViewer } from '@/gradian-ui/shared/components/CodeViewer';
import { renderDashboardTableUrlCell } from '@/gradian-ui/analytics/charts/table/utils/build-dashboard-table-columns';

export type ChartTableViewerProps = {
  /** Same shape as dashboard chart datasets: `{ data: [...] }` or a plain row array. */
  dataset: unknown;
  className?: string;
  /** Stable id for table state (defaults to a generated id). */
  tableId?: string;
};

function humanizeColumnKey(key: string): string {
  if (key === 'id') return 'ID';
  const spaced = key
    .replace(/_/g, ' ')
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .trim();
  if (!spaced) return key;
  return spaced.charAt(0).toUpperCase() + spaced.slice(1);
}

/**
 * Normalize chart payloads to flat rows (same rules as `toDashboardChartRows` in chart-data-utils).
 * Accepts a bare row array, `{ data: [...] }`, or measure-value `{ rows: [...] }`.
 */
export function normalizeChartDatasetRows(dataset: unknown): Record<string, unknown>[] {
  if (dataset == null) return [];
  const asObj =
    dataset && typeof dataset === 'object' && !Array.isArray(dataset)
      ? (dataset as { data?: unknown; rows?: unknown })
      : null;
  const rawRows = Array.isArray(dataset)
    ? dataset
    : Array.isArray(asObj?.data)
      ? (asObj.data as unknown[])
      : Array.isArray(asObj?.rows)
        ? (asObj.rows as unknown[])
        : undefined;
  if (!Array.isArray(rawRows)) return [];

  return rawRows.map((d, idx) => {
    if (d !== null && typeof d === 'object' && !Array.isArray(d)) {
      const row = d as Record<string, unknown>;
      const id = row.id != null && String(row.id).length > 0 ? String(row.id) : `row-${idx}`;
      return { ...row, id };
    }
    return { id: `row-${idx}`, value: d } as Record<string, unknown>;
  });
}

function collectColumnKeys(rows: Record<string, unknown>[]): string[] {
  const keys = new Set<string>();
  for (const row of rows) {
    for (const k of Object.keys(row)) {
      keys.add(k);
    }
  }
  const list = Array.from(keys);
  list.sort((a, b) => {
    if (a === 'id') return -1;
    if (b === 'id') return 1;
    return a.localeCompare(b);
  });
  return list;
}

function isUrlColumnKey(key: string): boolean {
  const k = key.trim().toLowerCase();
  return k === 'url' || k.endsWith('url') || k.endsWith('_url');
}

function formatCellValue(value: unknown, columnKey?: string): React.ReactNode {
  if (value === null || value === undefined) {
    return <span className="text-slate-400 dark:text-slate-500">—</span>;
  }
  if (columnKey && isUrlColumnKey(columnKey) && typeof value === 'string' && value.trim()) {
    return renderDashboardTableUrlCell(value, { openInNewTab: true });
  }
  if (typeof value === 'boolean') {
    return value ? 'Yes' : 'No';
  }
  if (typeof value === 'number' && Number.isFinite(value)) {
    return String(value);
  }
  if (typeof value === 'string') {
    return value;
  }
  try {
    const s = JSON.stringify(value);
    return s.length > 240 ? `${s.slice(0, 240)}…` : s;
  } catch {
    return String(value);
  }
}

/**
 * Renders chart dataset rows in a `TableWrapper` with dynamic columns.
 */
export function ChartTableViewer({ dataset, className, tableId = 'chart-table-view' }: ChartTableViewerProps) {
  const rows = useMemo(() => normalizeChartDatasetRows(dataset), [dataset]);
  const keys = useMemo(() => collectColumnKeys(rows), [rows]);

  const columns: TableColumn<Record<string, unknown>>[] = useMemo(
    () =>
      keys.map((key) => ({
        id: key,
        label: humanizeColumnKey(key),
        accessor: (row) => row[key],
        sortable: true,
        align: 'left',
        minWidth: 96,
        allowWrap: true,
        render: (_v, row) => formatCellValue(row[key], key),
      })),
    [keys]
  );

  const tableConfig: TableConfig<Record<string, unknown>> = useMemo(
    () => ({
      id: tableId,
      columns,
      data: rows,
      pagination: {
        enabled: rows.length > 15,
        pageSize: 25,
        showPageSizeSelector: true,
        pageSizeOptions: [10, 25, 50, 100],
        alwaysShow: false,
      },
      sorting: { enabled: true },
      filtering: { enabled: false },
      selection: { enabled: false },
      emptyState: {
        message: 'No rows in this dataset',
      },
      striped: true,
      hoverable: true,
      bordered: true,
      compact: false,
      stickyHeader: true,
    }),
    [columns, rows, tableId]
  );

  if (rows.length === 0) {
    return (
      <div
        className={`flex h-full min-h-[200px] items-center justify-center rounded-lg border border-dashed border-slate-200 bg-slate-50/80 px-4 text-sm text-slate-500 dark:border-slate-700 dark:bg-slate-900/40 dark:text-slate-400 ${className ?? ''}`}
      >
        No tabular data to display for this chart.
      </div>
    );
  }

  return (
    <div className={`h-full min-h-0 w-full min-w-0 overflow-auto ${className ?? ''}`}>
      <TableWrapper
        tableConfig={tableConfig}
        columns={columns}
        data={rows}
        showCards={false}
        disableAnimation={false}
        index={0}
        isLoading={false}
      />
    </div>
  );
}

function stringifyDataset(dataset: unknown): string {
  if (dataset === undefined) return 'undefined';
  try {
    return JSON.stringify(dataset, null, 2);
  } catch {
    return String(dataset);
  }
}

export function ChartDataViewer({ dataset, className, tableId = 'chart-table-view' }: ChartTableViewerProps) {
  const rows = useMemo(() => normalizeChartDatasetRows(dataset), [dataset]);
  if (rows.length > 0) {
    return <ChartTableViewer dataset={dataset} className={className} tableId={tableId} />;
  }
  return (
    <div className={`h-full min-h-0 w-full min-w-0 overflow-hidden ${className ?? ''}`}>
      <div className="h-full min-h-0 overflow-auto">
        <CodeViewer
          code={stringifyDataset(dataset)}
          programmingLanguage="json"
          title="Dataset JSON"
          className="min-h-full"
          initialLineNumbers={15}
        />
      </div>
    </div>
  );
}

export type ChartDialogTableViewSwitchProps = {
  checked: boolean;
  onCheckedChange: (next: boolean) => void;
  id?: string;
};

/**
 * Header control for chart modals: icon + “Data view” label + switch.
 */
export function ChartDialogTableViewSwitch({ checked, onCheckedChange, id }: ChartDialogTableViewSwitchProps) {
  const genId = useId();
  const switchId = id ?? genId;
  return (
    <div className="flex h-10 items-center gap-2 shrink-0 pe-1">
      <Table2 className="h-4 w-4 self-center text-slate-600 dark:text-slate-300" aria-hidden />
      <label
        htmlFor={switchId}
        className="hidden cursor-pointer whitespace-nowrap text-xs font-medium leading-none text-slate-700 dark:text-slate-200 sm:inline mb-0!"
      >
        Data view
      </label>
      <Switch
        id={switchId}
        checked={checked}
        onCheckedChange={onCheckedChange}
        aria-label="Data view"
        className="self-center -translate-y-px"
      />
    </div>
  );
}
