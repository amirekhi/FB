function asRecord(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  return value as Record<string, unknown>;
}

function firstArray(...candidates: unknown[]): unknown[] | null {
  for (const candidate of candidates) {
    if (Array.isArray(candidate)) return candidate;
  }
  return null;
}

const SQL_JSON_COLUMN = /^JSON_/i;

function collectEnvelopeRows(payload: unknown): unknown[] {
  if (Array.isArray(payload)) return payload;
  const record = asRecord(payload);
  if (!record) return [];
  const nested =
    record.data ??
    record.items ??
    record.result ??
    record.rows ??
    record.comments ??
    record.Table ??
    record.Table1;
  const direct = firstArray(nested);
  if (direct) return direct;
  const inner = asRecord(nested);
  if (inner) {
    const deeper = firstArray(
      inner.data,
      inner.items,
      inner.result,
      inner.rows,
      inner.comments,
      inner.Table,
      inner.Table1,
    );
    if (deeper) return deeper;
  }
  return firstArray(record.comments) ?? [];
}

function rowsFromParsedJson(parsed: unknown): unknown[] | null {
  if (Array.isArray(parsed)) return parsed;
  const record = asRecord(parsed);
  if (!record) return null;
  return (
    firstArray(record.comments, record.data, record.items, record.result, record.rows, record.Table, record.Table1) ?? [
      record,
    ]
  );
}

/**
 * SQL Server `FOR JSON PATH` returns one column named `JSON_F52E2B61-18A1-11d1-B105-00805F49916B`.
 * Empty string means no rows. Long payloads are split across multiple rows and must be concatenated.
 */
function unwrapSqlServerJsonColumn(rows: unknown[]): unknown[] {
  if (!rows.length) return rows;
  const first = asRecord(rows[0]);
  if (!first) return rows;
  const jsonKey = Object.keys(first).find((key) => SQL_JSON_COLUMN.test(key));
  if (!jsonKey) return rows;

  const chunks: string[] = [];
  for (const row of rows) {
    const rec = asRecord(row);
    if (!rec || !(jsonKey in rec)) return rows;
    const value = rec[jsonKey];
    if (value == null || value === '') continue;
    if (typeof value === 'string') {
      chunks.push(value);
      continue;
    }
    const fromValue = rowsFromParsedJson(value);
    if (fromValue) return fromValue;
    return rows;
  }

  if (!chunks.length) return [];

  try {
    return rowsFromParsedJson(JSON.parse(chunks.join(''))) ?? [];
  } catch {
    return rows;
  }
}

/** Unwrap lookup/API envelopes: array, `.data`, `.items`, `.result`, `.rows`, `.comments`, nested `.data.data`. */
export function extractLookupRows(payload: unknown): unknown[] {
  return unwrapSqlServerJsonColumn(collectEnvelopeRows(payload));
}

/**
 * POST body for `/api/lookups/fetch/{id}` — flat param keys only.
 * (Do not nest under `queryParams`; upstream expects top-level EmpCode, etc.)
 */
export function buildLookupQueryParamsBody(
  params: Record<string, string | number>,
): Record<string, string | number> {
  return { ...params };
}
