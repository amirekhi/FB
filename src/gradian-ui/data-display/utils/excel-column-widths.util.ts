function excelDisplayWidth(text: string): number {
  let width = 0;
  for (const ch of text) {
    width += ch.charCodeAt(0) > 255 ? 1.7 : 1;
  }
  return width;
}

/** Character widths for SheetJS `!cols` — sized to header + cell content. */
export function computeExcelColumnWidths(
  headers: string[],
  rows: Array<Record<string, unknown>>,
): Array<{ wch: number }> {
  return headers.map((header) => {
    let max = excelDisplayWidth(header);
    for (const row of rows) {
      const cell = String(row[header] ?? '');
      const longestLine = cell.split(/\r?\n/).reduce(
        (current, line) => Math.max(current, excelDisplayWidth(line)),
        0,
      );
      max = Math.max(max, longestLine);
    }
    const wch = Math.min(120, Math.max(12, Math.ceil(max + 2)));
    return { wch };
  });
}
