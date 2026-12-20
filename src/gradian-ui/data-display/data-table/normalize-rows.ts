import type { DataTableKvRow } from './types';

function newRowId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `row_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

export function createEmptyDataTableRow(
  partial?: Partial<Pick<DataTableKvRow, 'key' | 'value'>>,
): DataTableKvRow {
  return {
    id: newRowId(),
    key: partial?.key ?? '',
    value: partial?.value ?? '',
  };
}

export function normalizeDataTableRow(raw: unknown, index = 0): DataTableKvRow | null {
  if (typeof raw === 'string') {
    const text = raw.trim();
    if (!text) return null;
    const pipe = text.indexOf('|');
    if (pipe >= 0) {
      return createEmptyDataTableRow({
        key: text.slice(0, pipe).trim(),
        value: text.slice(pipe + 1).trim(),
      });
    }
    return createEmptyDataTableRow({ key: text, value: '' });
  }
  if (!raw || typeof raw !== 'object') return null;
  const row = raw as Record<string, unknown>;
  const key = String(row.key ?? row.label ?? row.name ?? '').trim();
  const value = String(row.value ?? row.text ?? '').trim();
  if (!key && !value) return null;
  const id = String(row.id ?? '').trim() || `row_${index}_${newRowId()}`;
  return { id, key, value };
}

/**
 * Accepts `{ rows }`, a bare rows array, or legacy `{ columns, minRows }` configs.
 */
export function normalizeDataTableRows(raw: unknown): DataTableKvRow[] {
  if (Array.isArray(raw)) {
    return raw
      .map((item, index) => normalizeDataTableRow(item, index))
      .filter((row): row is DataTableKvRow => Boolean(row));
  }
  if (!raw || typeof raw !== 'object') return [];
  const obj = raw as Record<string, unknown>;
  if (Array.isArray(obj.rows)) {
    return normalizeDataTableRows(obj.rows);
  }
  if (Array.isArray(obj.columns)) {
    const minRows = Math.max(1, Math.min(50, Number(obj.minRows ?? obj.columns.length) || 1));
    const columns = obj.columns.map((c) => String(c ?? '').trim()).filter(Boolean);
    if (!columns.length) return [];
    // Legacy grid → key/value: one row per column label (empty values).
    return columns.slice(0, minRows).map((key) => createEmptyDataTableRow({ key, value: '' }));
  }
  return [];
}

export function dataTableRowsToJson(rows: DataTableKvRow[]): DataTableKvRow[] {
  return rows.map((row, index) => ({
    id: String(row.id || '').trim() || `row_${index}`,
    key: String(row.key ?? ''),
    value: String(row.value ?? ''),
  }));
}
