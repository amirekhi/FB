/**
 * Parse Excel / spreadsheet clipboard payloads (TSV plain text or HTML tables)
 * into a rectangular string grid for Crepe / ProseMirror table paste.
 */

export type ExcelClipboardGrid = string[][];

/** True when plain text looks like a multi-cell spreadsheet paste (tabs / multi-line). */
export function looksLikeSpreadsheetPlainText(text: string): boolean {
  const normalized = text.replace(/\r\n?/g, '\n').trimEnd();
  if (!normalized) return false;
  if (normalized.includes('\t')) return true;
  // Multiple non-empty lines without tabs — still treat as rows of single cells
  // when pasting from sheets that copy one column.
  const lines = normalized.split('\n');
  return lines.length > 1 && lines.some((line) => line.length > 0);
}

/** True when HTML contains a real `<table>` fragment (Excel / Sheets / Word). */
export function looksLikeSpreadsheetHtml(html: string): boolean {
  return /<table[\s>]/i.test(html);
}

/**
 * Split spreadsheet plain text into a rectangular grid.
 * Pads short rows so every row has the same column count.
 */
export function parseTsvGrid(text: string): ExcelClipboardGrid | null {
  const normalized = text.replace(/\r\n?/g, '\n').replace(/\n+$/u, '');
  if (!normalized) return null;

  const rows = normalized.split('\n').map((line) => line.split('\t'));
  if (rows.length === 0) return null;

  const width = rows.reduce((max, row) => Math.max(max, row.length), 0);
  if (width === 0) return null;

  return rows.map((row) => {
    const next = row.slice();
    while (next.length < width) next.push('');
    return next;
  });
}

/**
 * Extract the first table in an HTML clipboard fragment into a string grid.
 * Falls back to null when no table / cells are present.
 */
export function parseHtmlTableGrid(html: string): ExcelClipboardGrid | null {
  if (typeof DOMParser === 'undefined') return null;
  if (!looksLikeSpreadsheetHtml(html)) return null;

  try {
    const doc = new DOMParser().parseFromString(html, 'text/html');
    const table = doc.querySelector('table');
    if (!table) return null;

    const rows = Array.from(table.querySelectorAll('tr'));
    if (rows.length === 0) return null;

    const grid = rows.map((tr) =>
      Array.from(tr.querySelectorAll('th,td')).map((cell) => {
        // Excel often puts `\r\n` in cell textContent; keep visible line breaks as spaces.
        return (cell.textContent ?? '').replace(/\r\n?/g, '\n').replace(/\n+/g, ' ').trim();
      }),
    );

    const width = grid.reduce((max, row) => Math.max(max, row.length), 0);
    if (width === 0) return null;

    return grid.map((row) => {
      const next = row.slice();
      while (next.length < width) next.push('');
      return next;
    });
  } catch {
    return null;
  }
}

/** Prefer HTML table grid; otherwise TSV plain text. */
export function parseExcelClipboardGrid(
  html: string,
  text: string,
): ExcelClipboardGrid | null {
  const fromHtml = parseHtmlTableGrid(html);
  if (fromHtml && fromHtml.length > 0 && fromHtml[0]!.length > 0) {
    return fromHtml;
  }
  if (looksLikeSpreadsheetPlainText(text)) {
    return parseTsvGrid(text);
  }
  return null;
}
