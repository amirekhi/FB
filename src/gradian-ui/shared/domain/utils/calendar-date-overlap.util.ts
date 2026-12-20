/**
 * Due-date and calendar-window matching for list filters.
 * YYYY-MM-DD boundaries are local days so they line up with the calendar grid.
 */

export function parseCalendarBoundaryMs(value: unknown, mode: 'start' | 'end'): number | null {
  if (value == null) return null;
  if (value instanceof Date) {
    const ms = value.getTime();
    return Number.isFinite(ms) ? ms : null;
  }
  if (typeof value === 'number') {
    return Number.isFinite(value) ? value : null;
  }
  const s = String(value).trim();
  if (!s) return null;
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) {
    const d = new Date(`${s}T00:00:00.000`);
    if (!Number.isFinite(d.getTime())) return null;
    if (mode === 'start') return d.getTime();
    const end = new Date(d);
    end.setHours(23, 59, 59, 999);
    return end.getTime();
  }
  const ms = Date.parse(s);
  return Number.isFinite(ms) ? ms : null;
}

export function parseEntityDateMs(value: unknown): number | null {
  if (value == null) return null;
  if (value instanceof Date) {
    const ms = value.getTime();
    return Number.isFinite(ms) ? ms : null;
  }
  if (typeof value === 'number') {
    return Number.isFinite(value) ? value : null;
  }
  const s = String(value).trim();
  if (!s) return null;
  const ms = Date.parse(s);
  return Number.isFinite(ms) ? ms : null;
}

function firstDateMs(entity: Record<string, unknown>, keys: string[]): number | null {
  for (const key of keys) {
    const ms = parseEntityDateMs(entity[key]);
    if (ms != null) return ms;
  }
  return null;
}

export function isCalendarOverlapFilter(value: unknown): boolean {
  return value === true || value === 'true' || value === '1';
}

/**
 * Inclusive dueDate filter, or (when `calendarOverlap` is set) match when
 * start ∈ [from,to] OR due ∈ [from,to] — same contract as Genora batch-list /
 * ClickHouse date window. Missing dates on a side are ignored for that side.
 */
function safeFieldName(value: string | undefined, fallback: string): string {
  if (value && /^[A-Za-z_][A-Za-z0-9_]*$/.test(value)) return value;
  return fallback;
}

function msInInclusiveWindow(
  ms: number | null,
  fromMs: number | null,
  toMs: number | null,
): boolean {
  if (ms == null) return false;
  if (fromMs != null && ms < fromMs) return false;
  if (toMs != null && ms > toMs) return false;
  return true;
}

export function entityMatchesCalendarDateFilter(
  entity: Record<string, unknown>,
  fromRaw: unknown,
  toRaw: unknown,
  calendarOverlap: unknown,
  fields?: { start?: string; due?: string },
): boolean {
  const fromMs = parseCalendarBoundaryMs(fromRaw, 'start');
  const toMs = parseCalendarBoundaryMs(toRaw, 'end');
  if (fromMs == null && toMs == null) return true;

  if (isCalendarOverlapFilter(calendarOverlap)) {
    const dueKey = safeFieldName(fields?.due, 'dueDate');
    const startKey = safeFieldName(fields?.start, 'startDate');
    const dueMs = firstDateMs(entity, [dueKey, 'dueDate', 'duedate', 'expirationDate']);
    const startMs = firstDateMs(entity, [startKey, 'startDate', 'startdate']);
    const startIn = msInInclusiveWindow(startMs, fromMs, toMs);
    const dueIn = msInInclusiveWindow(dueMs, fromMs, toMs);
    return startIn || dueIn;
  }

  const dueMs = firstDateMs(entity, ['dueDate']);
  if (dueMs == null) return false;
  if (fromMs != null && dueMs < fromMs) return false;
  if (toMs != null && dueMs > toMs) return false;
  return true;
}

/** Intersect a visible calendar window with the user's due-date filter. */
export function intersectIsoDateRange(
  viewFrom: string | undefined,
  viewTo: string | undefined,
  userFrom: string | undefined,
  userTo: string | undefined,
): { from?: string; to?: string; empty: boolean } {
  let from = viewFrom;
  let to = viewTo;
  if (userFrom && (!from || userFrom > from)) from = userFrom;
  if (userTo && (!to || userTo < to)) to = userTo;
  if (from && to && from > to) return { empty: true };
  return { from, to, empty: false };
}
