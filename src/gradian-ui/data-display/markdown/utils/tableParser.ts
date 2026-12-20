import { TableColumn, TableConfig } from '../../table/types/index';

export type MarkdownTableRow = Record<string, unknown>;
export type MarkdownTableColumn = TableColumn<MarkdownTableRow>;

const URL_COLUMN_HEADER_PATTERN =
  /\b(url|link|href|website|uri)\b|address|source[\s_-]*link|link[\s_-]*url|آدرس|پیوند|نشانی/i;

/** True when a markdown table header labels a URL / link / address column. */
export function isMarkdownUrlColumnHeader(header: string): boolean {
  const normalized = header.trim();
  if (!normalized) return false;
  return URL_COLUMN_HEADER_PATTERN.test(normalized);
}

/** True when a cell value looks like an absolute or root-relative URL/path. */
export function isUrlLikeCellValue(value: unknown): boolean {
  if (value == null) return false;
  const text = String(value).trim();
  if (!text) return false;
  if (/^https?:\/\//i.test(text)) return true;
  if (text.startsWith('/') && text.length > 1) return true;
  if (/^www\./i.test(text)) return true;
  return false;
}

/** Header match or majority of sample rows contain URL-like values. */
export function isMarkdownUrlColumn(
  header: string,
  data: Record<string, unknown>[],
  headerKey: string,
): boolean {
  if (isMarkdownUrlColumnHeader(header)) return true;
  const samples = data.slice(0, 5).map((row) => row[headerKey]);
  if (samples.length === 0) return false;
  const urlLikeCount = samples.filter(isUrlLikeCellValue).length;
  return urlLikeCount > 0 && urlLikeCount >= Math.ceil(samples.length / 2);
}

/**
 * Format number with thousand separators
 */
function formatNumberWithSeparators(text: string): string {
  // Match numbers (integers or decimals) that are standalone or part of text
  // This regex matches:
  // - Whole numbers: 1234567
  // - Decimal numbers: 1234.56
  // - Numbers with signs: +1234, -1234
  // - Numbers with currency symbols: $1234, 1234 IRR
  // - Numbers in parentheses: (1234)
  // But avoids matching:
  // - Dates: 2024-01-01
  // - Percentages: 50% (we'll handle these separately)
  // - Phone numbers, IDs, etc.
  
  // First, try to match standalone numbers (most common case)
  const numberPattern = /(\d{1,3}(?:,\d{3})*(?:\.\d+)?|\d{4,}(?:\.\d+)?)/g;
  
  return text.replace(numberPattern, (match) => {
    // Skip if already has commas (already formatted)
    if (match.includes(',')) return match;
    
    // Check if it's a decimal number
    const hasDecimal = match.includes('.');
    const parts = hasDecimal ? match.split('.') : [match];
    const integerPart = parts[0];
    const decimalPart = parts[1] || '';
    
    // Only format if integer part has 4+ digits
    if (integerPart.length < 4) return match;
    
    // Add thousand separators to integer part
    const formattedInteger = integerPart.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    
    return hasDecimal ? `${formattedInteger}.${decimalPart}` : formattedInteger;
  });
}

/**
 * Helper function to extract text from AST node recursively (mdast or hast).
 */
export function extractText(node: any): string {
  let text = '';
  if (typeof node === 'string') {
    text = node;
  } else if (node?.type === 'text' && typeof node.value === 'string') {
    text = node.value;
  } else if (node?.value && typeof node.value === 'string') {
    text = node.value;
  } else if (node?.children && Array.isArray(node.children)) {
    text = node.children.map(extractText).join('');
  }

  // Format numbers only once at the end
  return formatNumberWithSeparators(text);
}

function isMdastTableRow(node: any): boolean {
  return Boolean(node && node.type === 'tableRow');
}

function isHastTableRow(node: any): boolean {
  return Boolean(node && node.type === 'element' && node.tagName === 'tr');
}

function isTableRow(node: any): boolean {
  return isMdastTableRow(node) || isHastTableRow(node);
}

function isTableCell(node: any): boolean {
  if (!node) return false;
  if (node.type === 'tableCell') return true;
  return node.type === 'element' && (node.tagName === 'th' || node.tagName === 'td');
}

/** Collect ordered data rows from mdast (`tableRow`) or hast (`thead`/`tbody`/`tr`). */
export function collectMarkdownTableRows(tableNode: any): any[] {
  const children = Array.isArray(tableNode?.children) ? tableNode.children : [];
  const rows: any[] = [];

  for (const child of children) {
    if (isTableRow(child)) {
      rows.push(child);
      continue;
    }
    // hast: thead / tbody / tfoot wrappers
    if (
      child?.type === 'element' &&
      (child.tagName === 'thead' || child.tagName === 'tbody' || child.tagName === 'tfoot')
    ) {
      for (const nested of child.children || []) {
        if (isTableRow(nested)) {
          rows.push(nested);
        }
      }
    }
  }

  return rows;
}

function cellTextsFromRow(row: any): string[] {
  const cells = Array.isArray(row?.children) ? row.children : [];
  return cells.filter(isTableCell).map((cell: any) => extractText(cell).trim());
}

/**
 * Stable unique keys for table headers so React column `key`s never collide when
 * markdown repeats the same header text (e.g. page ranges like ``1–3``).
 * Display labels stay the original header strings.
 */
export function makeUniqueHeaderKeys(headers: string[]): string[] {
  const seen = new Map<string, number>();
  return headers.map((header, index) => {
    const base = header.trim() || `col${index}`;
    const count = seen.get(base) ?? 0;
    seen.set(base, count + 1);
    return count === 0 ? base : `${base}__${count}`;
  });
}

/**
 * Parse table structure from markdown AST.
 * react-markdown custom components receive **hast** nodes; older paths may still
 * pass mdast `table` / `tableRow` / `tableCell`.
 */
export function parseMarkdownTable(node: any): {
  headers: string[];
  data: Record<string, any>[];
} | null {
  try {
    const rows = collectMarkdownTableRows(node);

    if (rows.length === 0) {
      return null;
    }

    const headerRow = rows[0];
    if (!isTableRow(headerRow)) {
      return null;
    }

    const headers = cellTextsFromRow(headerRow);

    if (headers.length === 0) {
      return null;
    }

    const headerKeys = makeUniqueHeaderKeys(headers);

    const dataRows = rows.slice(1).filter((row: any) => {
      if (!isTableRow(row)) return false;
      const texts = cellTextsFromRow(row);
      // Skip separator-like rows (dashes/pipes only)
      return !texts.every((text: string) => /^[-|:\s]+$/.test(text));
    });

    const data = dataRows.map((row: any) => {
      const texts = cellTextsFromRow(row);
      const rowData: Record<string, any> = {};
      headerKeys.forEach((headerKey, index) => {
        rowData[headerKey] = texts[index] ?? '';
      });
      return rowData;
    });

    return { headers, data };
  } catch {
    return null;
  }
}

/**
 * Create TableColumn array from headers
 */
export function createTableColumns(
  headers: string[],
  data: MarkdownTableRow[] = [],
): MarkdownTableColumn[] {
  const headerKeys = makeUniqueHeaderKeys(headers);
  return headers.map((header: string, index: number) => {
    const headerKey = headerKeys[index];
    const isUrlColumn = isMarkdownUrlColumn(header, data, headerKey);

    return {
      id: headerKey,
      label: header || `Column ${index + 1}`,
      accessor: (row: MarkdownTableRow) => String(row[headerKey] ?? ''),
      allowWrap: true,
      ...(isUrlColumn
        ? {
            maxWidth: 280,
            minWidth: 100,
            cellClassName: 'break-all wrap-break-word overflow-wrap-anywhere',
          }
        : {
            cellClassName: 'wrap-break-word overflow-wrap-anywhere whitespace-normal',
          }),
    };
  });
}

/**
 * Create TableConfig from parsed table data
 */
export function createTableConfig(
  columns: MarkdownTableColumn[],
  data: MarkdownTableRow[],
): TableConfig<MarkdownTableRow> {
  return {
    id: 'markdown-table',
    columns: columns,
    data: data,
    pagination: { enabled: false },
    sorting: { enabled: false },
    filtering: { enabled: false },
    striped: true,
    bordered: true,
    hoverable: true,
    // Markdown tables either have rows or fall back to native HTML — never show
    // the data-display "No data available" chrome above a rendered grid.
    hideEmptyState: true,
  };
}

function slugifyTableExportName(title?: string): string {
  const normalized = (title || 'markdown_table')
    .replace(/[^\w\s-]/g, '')
    .trim()
    .replace(/\s+/g, '_')
    .toLowerCase();
  return normalized || 'markdown_table';
}

/** Full-featured table config for the markdown table maximize dialog (RAG-style). */
export function createExpandedMarkdownTableConfig(
  columns: MarkdownTableColumn[],
  data: MarkdownTableRow[],
  title?: string,
): TableConfig<MarkdownTableRow> {
  return {
    id: 'markdown-table-dialog',
    columns,
    data,
    pagination: {
      enabled: true,
      pageSize: 100,
      showPageSizeSelector: true,
      alwaysShow: true,
    },
    sorting: { enabled: true },
    filtering: { enabled: true, globalSearch: true },
    bordered: true,
    striped: true,
    hoverable: true,
    stickyHeader: true,
    hideEmptyState: true,
    // Fill the dialog body via flex (TableWrapper flex-1). Do not set maxHeight:
    // percentage maxHeight skips the flex fill path and clips without scrollbars.
    scroll: {
      enabled: true,
    },
    export: {
      fileName: slugifyTableExportName(title),
    },
  };
}

