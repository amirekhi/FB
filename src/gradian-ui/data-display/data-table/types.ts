/** Plain string or `[{ en: "…" }, { fa: "…" }]` translation array. */
export type DataTableLocalizedLabel = string | Array<Record<string, string>>;

/** One key/value row stored as JSON on templates and fills (legacy). */
export type DataTableKvRow = {
  id: string;
  key: string;
  value: string;
};

export type DataTableKvPayload = {
  rows: DataTableKvRow[];
};

/** Column definition for Excel-style tables. */
export type DataTableColumn = {
  id: string;
  label: DataTableLocalizedLabel;
};

/** One data row keyed by column id. */
export type DataTableDataRow = {
  id: string;
  cells: Record<string, string>;
};

export type DataTableModel = {
  columns: DataTableColumn[];
  data: DataTableDataRow[];
};
