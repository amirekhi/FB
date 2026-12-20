/**
 * Client-side CSV / Excel re-import for chart tiles.
 *
 * The parsed rows are an ephemeral session dataset: callers replace in-memory
 * chart rows only. Nothing here writes dashboard config or calls the server.
 * Shape follows the current CSV/Excel export (header row + primitive cells).
 * There is no format-version header; this is best-effort against that table.
 */

export const CHART_IMPORT_MAX_ROWS = 10_000;
export const CHART_IMPORT_MAX_COLUMNS = 200;

export type ChartImportCell = string | number | boolean;

export type ChartImportFailureCode =
  | 'empty'
  | 'missing-columns'
  | 'too-many-rows'
  | 'too-many-columns'
  | 'unreadable';

export type ChartImportResult =
  | { ok: true; rows: Array<Record<string, ChartImportCell>> }
  | { ok: false; code: ChartImportFailureCode; missingColumns?: string[] };

/** CSV encoding for primitive cells, matching `chart-export-utils` `toCsvCell`. */
export function serializeChartRowsToCsv(
  rows: Array<Record<string, unknown>>,
  headers?: readonly string[],
): string {
  const cols = headers ? [...headers] : collectHeaders(rows);
  const lines = [cols.map(csvEscape).join(',')];
  for (const row of rows) {
    lines.push(cols.map((header) => csvEscape(primitiveExport(row[header]))).join(','));
  }
  return lines.join('\n');
}

export function parseChartDatasetCsv(
  text: string,
  expectedHeaders?: readonly string[],
): ChartImportResult {
  const records = parseCsvRecords(text);
  return tableFromMatrix(records, expectedHeaders);
}

export async function parseChartDatasetExcel(
  data: ArrayBuffer | Uint8Array,
  expectedHeaders?: readonly string[],
): Promise<ChartImportResult> {
  try {
    const XLSX = await import('xlsx');
    const workbook = XLSX.read(data, { type: 'array', cellDates: true });
    const sheetName = workbook.SheetNames[0];
    if (!sheetName) return { ok: false, code: 'empty' };
    const sheet = workbook.Sheets[sheetName];
    if (!sheet) return { ok: false, code: 'empty' };
    const matrix = XLSX.utils.sheet_to_json(sheet, {
      header: 1,
      raw: true,
      defval: '',
      blankrows: false,
    }) as unknown[][];
    const records = matrix.map((row) =>
      Array.isArray(row) ? row.map((cell) => cellToText(cell)) : [],
    );
    return tableFromMatrix(records, expectedHeaders);
  } catch {
    return { ok: false, code: 'unreadable' };
  }
}

function collectHeaders(rows: Array<Record<string, unknown>>): string[] {
  const headers: string[] = [];
  const seen = new Set<string>();
  for (const row of rows) {
    for (const key of Object.keys(row)) {
      if (!seen.has(key)) {
        seen.add(key);
        headers.push(key);
      }
    }
  }
  return headers;
}

function primitiveExport(value: unknown): string {
  if (value === null || value === undefined) return '';
  if (value instanceof Date) return value.toISOString();
  if (
    typeof value === 'string' ||
    typeof value === 'number' ||
    typeof value === 'boolean' ||
    typeof value === 'bigint'
  ) {
    return String(value);
  }
  return JSON.stringify(value);
}

function csvEscape(value: string): string {
  const escaped = value.replace(/"/g, '""');
  return /[",\n\r]/.test(escaped) ? `"${escaped}"` : escaped;
}

function cellToText(value: unknown): string {
  if (value === null || value === undefined) return '';
  if (value instanceof Date) return value.toISOString();
  if (typeof value === 'string') return value;
  if (typeof value === 'number' || typeof value === 'boolean' || typeof value === 'bigint') {
    return String(value);
  }
  return JSON.stringify(value);
}

function coerceCell(raw: string): ChartImportCell {
  const trimmed = raw.trim();
  if (trimmed === 'true') return true;
  if (trimmed === 'false') return false;
  if (/^-?(?:0|[1-9]\d*)(?:\.\d+)?$/.test(trimmed)) {
    const numeric = Number(trimmed);
    if (Number.isFinite(numeric)) return numeric;
  }
  return raw;
}

function parseCsvRecords(text: string): string[][] {
  const src = text.replace(/^\uFEFF/, '');
  if (src.trim().length === 0) return [];
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let inQuotes = false;
  for (let i = 0; i < src.length; i += 1) {
    const ch = src[i];
    if (inQuotes) {
      if (ch === '"') {
        if (src[i + 1] === '"') {
          cell += '"';
          i += 1;
        } else {
          inQuotes = false;
        }
      } else {
        cell += ch;
      }
      continue;
    }
    if (ch === '"') {
      inQuotes = true;
      continue;
    }
    if (ch === ',') {
      row.push(cell);
      cell = '';
      continue;
    }
    if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && src[i + 1] === '\n') i += 1;
      row.push(cell);
      cell = '';
      rows.push(row);
      row = [];
      continue;
    }
    cell += ch;
  }
  if (cell.length > 0 || row.length > 0) {
    row.push(cell);
    rows.push(row);
  }
  return rows;
}

function tableFromMatrix(
  records: string[][],
  expectedHeaders?: readonly string[],
): ChartImportResult {
  const headerRecord = records[0];
  if (!headerRecord) return { ok: false, code: 'empty' };
  const fileHeaders = headerRecord.map((header) => header.trim());
  if (fileHeaders.length === 0 || fileHeaders.every((header) => header.length === 0)) {
    return { ok: false, code: 'empty' };
  }
  if (fileHeaders.length > CHART_IMPORT_MAX_COLUMNS) {
    return { ok: false, code: 'too-many-columns' };
  }

  const required = (expectedHeaders ?? []).filter((header) => header.length > 0);
  const fileHeaderSet = new Set(fileHeaders);
  const missingColumns = required.filter((header) => !fileHeaderSet.has(header));
  if (missingColumns.length > 0) {
    return { ok: false, code: 'missing-columns', missingColumns };
  }

  const outputHeaders = required.length > 0 ? [...required] : fileHeaders.filter((header) => header.length > 0);
  if (outputHeaders.length > CHART_IMPORT_MAX_COLUMNS) {
    return { ok: false, code: 'too-many-columns' };
  }

  const headerAt = new Map<string, number>();
  fileHeaders.forEach((header, index) => {
    if (header.length > 0 && !headerAt.has(header)) headerAt.set(header, index);
  });

  const dataRecords = records.slice(1).filter((record) => record.some((cell) => cell.trim().length > 0));
  if (dataRecords.length === 0) return { ok: false, code: 'empty' };
  if (dataRecords.length > CHART_IMPORT_MAX_ROWS) {
    return { ok: false, code: 'too-many-rows' };
  }

  const rows = dataRecords.map((record) => {
    const row: Record<string, ChartImportCell> = {};
    for (const header of outputHeaders) {
      const index = headerAt.get(header);
      const raw = index === undefined ? '' : (record[index] ?? '');
      row[header] = coerceCell(raw);
    }
    return row;
  });
  return { ok: true, rows };
}
