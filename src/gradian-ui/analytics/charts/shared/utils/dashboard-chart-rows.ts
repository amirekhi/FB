export type DashboardChartRow = { id: string } & Record<string, unknown>;

export type DashboardChartRows = DashboardChartRow[];

/**
 * Normalize dashboard chart payloads to flat rows with stable string `id`.
 * Accepts a bare row array, `{ data: [...] }`, or measure-value `{ rows: [...] }`.
 */
export function toDashboardChartRows(dataset: unknown): DashboardChartRows {
  const asObj = dataset && typeof dataset === 'object' && !Array.isArray(dataset)
    ? (dataset as { data?: unknown[]; rows?: unknown[] })
    : null;
  const rawRows = Array.isArray(dataset)
    ? dataset
    : Array.isArray(asObj?.data)
      ? asObj.data
      : Array.isArray(asObj?.rows)
        ? asObj.rows
        : undefined;
  if (!Array.isArray(rawRows)) {
    return [];
  }
  return rawRows
    .map((d, idx) => {
      const id = (d as { id?: unknown })?.id ?? `row-${idx}`;
      const row = { ...(d as Record<string, unknown>), id: String(id) } as DashboardChartRow;
      return row;
    })
    .filter((d) => typeof d.id === 'string' && d.id.length > 0);
}

export function isFiniteNumber(v: unknown): v is number {
  return typeof v === 'number' && Number.isFinite(v);
}

/** Keep the original payload envelope while swapping the row list (focused drill). */
export function replaceDashboardChartRows(dataset: unknown, rows: DashboardChartRows): unknown {
  if (Array.isArray(dataset)) return rows;
  if (dataset && typeof dataset === 'object' && !Array.isArray(dataset)) {
    const obj = dataset as { data?: unknown; rows?: unknown };
    if (Array.isArray(obj.data)) return { ...obj, data: rows };
    if (Array.isArray(obj.rows)) return { ...obj, rows };
  }
  return rows;
}
