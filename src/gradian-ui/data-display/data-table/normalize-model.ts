import {
  createEmptyDataTableRow,
  normalizeDataTableRows,
} from './normalize-rows';
import type {
  DataTableColumn,
  DataTableDataRow,
  DataTableLocalizedLabel,
  DataTableModel,
} from './types';

function newId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID()}`;
  }
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

export function createEmptyDataTableColumn(
  label: DataTableLocalizedLabel = '',
): DataTableColumn {
  return { id: newId('col'), label };
}

export function createEmptyDataTableDataRow(
  columns: DataTableColumn[],
  cells?: Record<string, string>,
): DataTableDataRow {
  const next: Record<string, string> = {};
  for (const col of columns) {
    next[col.id] = cells?.[col.id] ?? '';
  }
  return { id: newId('row'), cells: next };
}

function normalizeLabel(raw: unknown): DataTableLocalizedLabel {
  if (typeof raw === 'string') return raw;
  if (Array.isArray(raw)) {
    const parts = raw.filter(
      (item): item is Record<string, string> =>
        Boolean(item) && typeof item === 'object' && !Array.isArray(item),
    );
    if (parts.length) return parts;
  }
  if (raw == null) return '';
  return String(raw);
}

export function normalizeDataTableColumn(
  raw: unknown,
  index = 0,
): DataTableColumn | null {
  if (typeof raw === 'string') {
    const label = raw.trim();
    if (!label) return null;
    return { id: `col_${index}_${newId('c')}`, label };
  }
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const label = normalizeLabel(obj.label ?? obj.key ?? obj.name ?? obj.title ?? '');
  const resolved =
    typeof label === 'string' ? label.trim() : label.length > 0 ? label : '';
  if (
    (typeof resolved === 'string' && !resolved) ||
    (Array.isArray(resolved) && resolved.length === 0)
  ) {
    // Keep empty columns while editing.
    const id = String(obj.id ?? '').trim() || `col_${index}_${newId('c')}`;
    return { id, label: '' };
  }
  const id = String(obj.id ?? '').trim() || `col_${index}_${newId('c')}`;
  return { id, label };
}

export function normalizeDataTableDataRow(
  raw: unknown,
  columns: DataTableColumn[],
  index = 0,
): DataTableDataRow | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const id = String(obj.id ?? '').trim() || `row_${index}_${newId('r')}`;
  const cellsRaw =
    obj.cells && typeof obj.cells === 'object' && !Array.isArray(obj.cells)
      ? (obj.cells as Record<string, unknown>)
      : obj;
  const cells: Record<string, string> = {};
  for (const col of columns) {
    const fromCells = cellsRaw[col.id];
    cells[col.id] =
      fromCells == null ? '' : String(fromCells);
  }
  return { id, cells };
}

function legacyRowsToModel(rowsRaw: unknown): DataTableModel | null {
  const rows = normalizeDataTableRows(rowsRaw);
  if (!rows.length) return null;
  const keyCol = { id: 'col_key', label: 'Key' as DataTableLocalizedLabel };
  const valueCol = { id: 'col_value', label: 'Value' as DataTableLocalizedLabel };
  return {
    columns: [keyCol, valueCol],
    data: rows.map((row) => ({
      id: row.id,
      cells: {
        col_key: row.key,
        col_value: row.value,
      },
    })),
  };
}

/**
 * Accepts modern `{ columns, data }`, legacy `{ rows }` / row arrays,
 * or `{ columns: string[], minRows }` configs.
 */
function defaultDataTableModel(): DataTableModel {
  const columns = [createEmptyDataTableColumn('Column 1')];
  return {
    columns,
    data: [createEmptyDataTableDataRow(columns)],
  };
}

export function normalizeDataTableModel(raw: unknown): DataTableModel {
  if (!raw || typeof raw !== 'object') {
    return defaultDataTableModel();
  }

  const obj = raw as Record<string, unknown>;

  if (Array.isArray(obj.columns) && obj.columns.some((c) => c && typeof c === 'object')) {
    const columns = obj.columns
      .map((item, index) => normalizeDataTableColumn(item, index))
      .filter((col): col is DataTableColumn => Boolean(col));
    const safeColumns = columns.length
      ? columns
      : [createEmptyDataTableColumn('Column 1')];
    const dataSource = Array.isArray(obj.data)
      ? obj.data
      : Array.isArray(obj.rows) &&
          obj.rows.some(
            (r) => r && typeof r === 'object' && 'cells' in (r as object),
          )
        ? obj.rows
        : null;
    if (dataSource) {
      const data = dataSource
        .map((item, index) => normalizeDataTableDataRow(item, safeColumns, index))
        .filter((row): row is DataTableDataRow => Boolean(row));
      return { columns: safeColumns, data };
    }
    // Object-style columns without data — start with one empty row.
    return {
      columns: safeColumns,
      data: [createEmptyDataTableDataRow(safeColumns)],
    };
  }

  // Legacy string columns + minRows
  if (Array.isArray(obj.columns) && obj.columns.every((c) => typeof c === 'string' || c == null)) {
    const labels = obj.columns.map((c) => String(c ?? '').trim()).filter(Boolean);
    if (labels.length) {
      const columns = labels.map((label, index) => ({
        id: `col_${index}`,
        label,
      }));
      const minRows = Math.max(
        1,
        Math.min(50, Number(obj.minRows ?? 1) || 1),
      );
      const data = Array.from({ length: minRows }, () =>
        createEmptyDataTableDataRow(columns),
      );
      return { columns, data };
    }
  }

  const fromRows = legacyRowsToModel(Array.isArray(raw) ? raw : obj.rows ?? raw);
  if (fromRows) return fromRows;

  return defaultDataTableModel();
}

export function dataTableModelToJson(model: DataTableModel): DataTableModel {
  const columns = model.columns.map((col, index) => ({
    id: String(col.id || '').trim() || `col_${index}`,
    label: col.label ?? '',
  }));
  const data = model.data.map((row, index) => {
    const cells: Record<string, string> = {};
    for (const col of columns) {
      cells[col.id] = String(row.cells?.[col.id] ?? '');
    }
    return {
      id: String(row.id || '').trim() || `row_${index}`,
      cells,
    };
  });
  return { columns, data };
}

/** Align data cells when columns are added/removed/reordered. */
export function syncDataTableDataToColumns(
  columns: DataTableColumn[],
  data: DataTableDataRow[],
): DataTableDataRow[] {
  if (!data.length) {
    return [createEmptyDataTableDataRow(columns)];
  }
  return data.map((row) => {
    const cells: Record<string, string> = {};
    for (const col of columns) {
      cells[col.id] = String(row.cells?.[col.id] ?? '');
    }
    return { ...row, cells };
  });
}

/** Bridge modern model → legacy KV rows (first two columns). */
export function dataTableModelToKvRows(model: DataTableModel) {
  const [a, b] = model.columns;
  if (!a) return [] as ReturnType<typeof normalizeDataTableRows>;
  return model.data.map((row, index) => ({
    id: String(row.id || '').trim() || `row_${index}`,
    key: String(row.cells?.[a.id] ?? ''),
    value: b ? String(row.cells?.[b.id] ?? '') : '',
  }));
}
