/**
 * React-markdown passes HAST elements to custom components (passNode: true).
 * Table caption metadata is attached on mdast via remark and forwarded as hProperties.
 */
export function getTableCaptionFromNode(node: unknown): {
  tableNumber?: number;
  tableHeading?: string;
} {
  if (!node || typeof node !== 'object') {
    return {};
  }

  const n = node as {
    data?: { tableNumber?: number; tableHeading?: string; hProperties?: Record<string, unknown> };
    properties?: Record<string, unknown>;
  };

  const props = n.properties ?? {};
  const data = n.data ?? {};
  const hProps = data.hProperties ?? {};

  const numRaw =
    props.dataTableNumber ??
    hProps.dataTableNumber ??
    data.tableNumber ??
    props.tableNumber;

  const headingRaw =
    props.dataTableHeading ??
    hProps.dataTableHeading ??
    data.tableHeading ??
    props.tableHeading;

  const tableNumber =
    numRaw != null && numRaw !== '' ? Number(numRaw) : undefined;
  const tableHeading =
    typeof headingRaw === 'string' && headingRaw.trim() ? headingRaw.trim() : undefined;

  return {
    tableNumber: Number.isFinite(tableNumber) ? tableNumber : undefined,
    tableHeading,
  };
}
