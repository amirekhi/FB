'use client';

import React, { useContext, useState } from 'react';
import { cn } from '@/gradian-ui/shared/utils';
import { MaximizeButton } from '@/gradian-ui/layout/components/MaximizeButton';
import { TableWrapper } from '../../../table/components/TableWrapper';
import {
  parseMarkdownTable,
  collectMarkdownTableRows,
  createTableColumns,
  createTableConfig,
  type MarkdownTableColumn,
} from '../../utils/tableParser';
import {
  buildTableCaptionLabel,
  getMediaCaptionPrefix,
  type CaptionLabelOptions,
} from '../../utils/caption-labels';
import { getTableCaptionFromNode } from '../../utils/table-caption-from-node';
import { MarkdownTableDialog } from '../MarkdownTableDialog';
import { useMarkdownDirContext } from '../MarkdownDirContext';
import {
  MODERN_TABLE_SHELL_CLASS,
  MODERN_TABLE_TD_CLASS,
  MODERN_TABLE_TH_CLASS,
} from '@/gradian-ui/data-display/data-table/modern-table-styles';
import {
  hastNodeHasInlineStyle,
  sanitizeReactStyle,
} from '../../utils/sanitize-inline-style.util';

/** Tracks nested markdown/HTML tables so wrappers never emit <div> under <tbody>. */
const MarkdownTableNestingContext = React.createContext(0);

/**
 * Where we are inside a table tree. Nested `<table>` under thead/tbody must hoist
 * rows (invalid HTML otherwise); nested tables inside cells stay real tables.
 */
type MarkdownTableRegion = 'root' | 'head' | 'body' | 'foot' | 'cell';
const MarkdownTableRegionContext = React.createContext<MarkdownTableRegion>('root');

function isLikelyTableRowElement(child: React.ReactNode): boolean {
  if (!React.isValidElement(child)) return false;
  if (child.type === 'tr') return true;
  const type = child.type as { displayName?: string; name?: string };
  const label = type.displayName || type.name || '';
  return label === 'TableRow' || label === 'MarkdownTableRow';
}

export interface TableProps {
  node?: any;
  children?: React.ReactNode;
  className?: string;
  style?: React.CSSProperties | string;
  [key: string]: any;
}

export interface TableBodyProps {
  children?: React.ReactNode;
  className?: string;
  style?: React.CSSProperties | string;
  [key: string]: any;
}

export interface TableRowProps {
  children?: React.ReactNode;
  className?: string;
  style?: React.CSSProperties | string;
  [key: string]: any;
}

export interface TableCellProps {
  children?: React.ReactNode;
  className?: string;
  style?: React.CSSProperties | string;
  colSpan?: number;
  rowSpan?: number;
  [key: string]: any;
}

const URL_CELL_CLASS =
  'break-all wrap-break-word overflow-wrap-anywhere text-violet-600 dark:text-violet-400 hover:underline';

function renderMarkdownUrlCell(value: unknown): React.ReactNode {
  const text = String(value ?? '').trim();
  if (!text) return null;

  const href = /^https?:\/\//i.test(text)
    ? text
    : text.startsWith('//')
      ? `https:${text}`
      : text.startsWith('/')
        ? text
        : undefined;

  if (href) {
    return (
      <a href={href} target="_blank" rel="noopener noreferrer" className={URL_CELL_CLASS} dir="ltr">
        {text}
      </a>
    );
  }

  return (
    <span className={URL_CELL_CLASS} dir="ltr">
      {text}
    </span>
  );
}

function withUrlColumnRender(columns: MarkdownTableColumn[]): MarkdownTableColumn[] {
  return columns.map((column) => {
    const cellClassName = column.cellClassName;
    const isUrlColumn =
      typeof cellClassName === 'string' && cellClassName.includes('break-all');
    if (!isUrlColumn || column.render) return column;
    return {
      ...column,
      render: (value: unknown) => renderMarkdownUrlCell(value),
    };
  });
}

function TableCaption({ label, className }: { label: string; className?: string }) {
  return (
    <p className={cn('text-sm font-semibold text-slate-800 dark:text-slate-200 mb-2', className)}>
      {label}
    </p>
  );
}

function MarkdownTableHeader({
  captionLabel,
  tableNumber,
  captionOptions,
  onMaximize,
}: {
  captionLabel: string | null;
  tableNumber?: number;
  captionOptions?: CaptionLabelOptions;
  onMaximize: () => void;
}) {
  const { forcedDir } = useMarkdownDirContext();
  const tablePrefix = getMediaCaptionPrefix('table', captionOptions);
  const numberingLabel =
    captionLabel ?? (tableNumber != null ? `${tablePrefix} ${tableNumber}` : null);

  // Keep the expand control on the logical end (LTR → right, RTL → left).
  // Caption chrome follows document force; table grid uses contentDir separately.
  return (
    <div
      className="no-print mb-2 flex w-full items-center gap-3"
      dir={forcedDir ?? undefined}
    >
      {numberingLabel ? (
        <TableCaption label={numberingLabel} className="mb-0 min-w-0 flex-1" />
      ) : (
        <span className="min-w-0 flex-1" aria-hidden />
      )}
      <MaximizeButton
        layout="inline"
        transparentBackground
        onClick={onMaximize}
        labelMaximize="Expand table"
        labelMinimize="Expand table"
        className="ms-auto h-8 w-8 shrink-0 p-0 text-slate-500 hover:text-violet-600 dark:text-slate-400 dark:hover:text-violet-300"
      />
    </div>
  );
}

/** Table grid follows document direction (not UI chrome language). */
function resolveMarkdownTableDir(contentDir: 'rtl' | 'ltr' | 'auto'): 'rtl' | 'ltr' {
  return contentDir === 'rtl' ? 'rtl' : 'ltr';
}

export function Table({ node, children, className, style }: TableProps) {
  const [dialogOpen, setDialogOpen] = useState(false);
  const nestingDepth = useContext(MarkdownTableNestingContext);
  const tableRegion = useContext(MarkdownTableRegionContext);
  const nested = nestingDepth > 0;
  const { contentDir } = useMarkdownDirContext();
  const tableDir = resolveMarkdownTableDir(contentDir);
  const safeStyle = sanitizeReactStyle(style);
  const isStyledHtml = Boolean(safeStyle) || hastNodeHasInlineStyle(node);
  const parsed = isStyledHtml ? null : parseMarkdownTable(node);
  const { tableNumber, tableHeading } = getTableCaptionFromNode(node);
  const captionOptions: CaptionLabelOptions = {
    dir: contentDir,
    sampleText: tableHeading,
  };
  const captionLabel = buildTableCaptionLabel(tableNumber, tableHeading, captionOptions);
  const tablePrefix = getMediaCaptionPrefix('table', captionOptions);
  const dialogTitle =
    captionLabel ?? (tableNumber != null ? `${tablePrefix} ${tableNumber}` : tablePrefix);

  const wrapNesting = (content: React.ReactNode) => (
    <MarkdownTableNestingContext.Provider value={nestingDepth + 1}>
      {content}
    </MarkdownTableNestingContext.Provider>
  );

  // Nested / misplaced <table> nodes (common in repaired RAG markdown):
  // under thead/tbody hoist rows; inside a cell keep a real nested table.
  if (nested) {
    if (tableRegion === 'head' || tableRegion === 'body' || tableRegion === 'foot') {
      return wrapNesting(<>{children ?? null}</>);
    }

    const childList = React.Children.toArray(children);
    const onlyRows =
      childList.length > 0 && childList.every((child) => isLikelyTableRowElement(child));

    return wrapNesting(
      <table
        className={cn('w-full border-separate border-spacing-0 text-sm', className)}
        style={{
          tableLayout: 'auto',
          width: '100%',
          ...safeStyle,
        }}
        dir={tableDir}
      >
        {onlyRows ? <tbody>{children ?? null}</tbody> : (children ?? null)}
      </table>,
    );
  }

  if (!parsed) {
    // Native HTML tables (incl. sanitized inline styles) — keep author colors;
    // shell/width/font match TableWrapper so badges use Estedad at full width.
    return wrapNesting(
      <div className="not-prose font-sans my-6 w-full min-w-0" dir={tableDir}>
        {captionLabel ? <TableCaption label={captionLabel} /> : null}
        <div className={cn(MODERN_TABLE_SHELL_CLASS, 'w-full overflow-x-auto overflow-y-hidden')}>
          <table
            className={cn('w-full border-separate border-spacing-0 text-sm', className)}
            style={{
              tableLayout: 'auto',
              width: '100%',
              minWidth: 'max-content',
              ...safeStyle,
            }}
          >
            {children ?? null}
          </table>
        </div>
      </div>,
    );
  }

  const { headers, data } = parsed;

  // Header-only / failed body extract: never mount TableWrapper empty state.
  // Prefer native HTML children when the hast still has more than a header row.
  if (data.length === 0) {
    const rowCount = collectMarkdownTableRows(node).length;
    if (rowCount <= 1) {
      return null;
    }
    return wrapNesting(
      <div className="not-prose font-sans my-6 w-full min-w-0" dir={tableDir}>
        {captionLabel ? <TableCaption label={captionLabel} /> : null}
        <div className={cn(MODERN_TABLE_SHELL_CLASS, 'w-full overflow-x-auto overflow-y-hidden')}>
          <table
            className={cn('w-full border-separate border-spacing-0 text-sm', className)}
            style={{
              tableLayout: 'auto',
              width: '100%',
              minWidth: 'max-content',
              ...safeStyle,
            }}
          >
            {children ?? null}
          </table>
        </div>
      </div>,
    );
  }

  const columns = withUrlColumnRender(createTableColumns(headers, data));
  const tableConfig = createTableConfig(columns, data);

  return wrapNesting(
    <div className="group/md-table relative my-6 w-full min-w-0">
      <MarkdownTableHeader
        captionLabel={captionLabel}
        tableNumber={tableNumber}
        captionOptions={captionOptions}
        onMaximize={() => setDialogOpen(true)}
      />
      <div className="not-prose font-sans w-full min-w-0 overflow-x-auto" dir={tableDir}>
        <TableWrapper
          tableConfig={tableConfig}
          columns={columns}
          data={data}
          showCards={false}
          disableAnimation={false}
          dir={tableDir}
        />
      </div>
      <MarkdownTableDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        title={dialogTitle}
        columns={columns}
        data={data}
        dir={tableDir}
      />
    </div>,
  );
}

export function TableHead({
  children,
  className,
  style,
}: {
  children?: React.ReactNode;
  className?: string;
  style?: React.CSSProperties | string;
}) {
  const safeStyle = sanitizeReactStyle(style);
  return (
    <MarkdownTableRegionContext.Provider value="head">
      <thead
        className={cn(!safeStyle && 'bg-slate-50/95 dark:bg-slate-900/80', className)}
        style={safeStyle}
      >
        {children ?? null}
      </thead>
    </MarkdownTableRegionContext.Provider>
  );
}

export function TableBody({ children, className, style }: TableBodyProps) {
  const safeStyle = sanitizeReactStyle(style);
  const rows = React.Children.toArray(children);
  const hasStyledRows = rows.some(
    (child) =>
      React.isValidElement(child) &&
      Boolean(sanitizeReactStyle((child.props as TableRowProps)?.style)),
  );

  // Skip zebra striping when author styles are present so colors stay intact.
  if (safeStyle || hasStyledRows) {
    return (
      <MarkdownTableRegionContext.Provider value="body">
        <tbody className={className} style={safeStyle}>
          {children ?? null}
        </tbody>
      </MarkdownTableRegionContext.Provider>
    );
  }

  // Apply zebra striping to rows. Horizontal borders are applied on cells
  // (TableCell/TableHeader), not on <tr>, so they paint across every column.
  return (
    <MarkdownTableRegionContext.Provider value="body">
      <tbody className={className}>
        {React.Children.map(rows, (child: any, index: number) => {
          if (React.isValidElement(child)) {
            const isEven = index % 2 === 0;
            const rowClassName = cn(
              'transition-colors',
              isEven ? 'bg-white dark:bg-slate-900' : 'bg-slate-50 dark:bg-slate-800',
              'hover:bg-slate-200 dark:hover:bg-slate-600',
            );
            const existingClassName = (child.props as any)?.className;
            return React.cloneElement(child, {
              className: cn(existingClassName, rowClassName),
            } as any);
          }
          return child;
        })}
      </tbody>
    </MarkdownTableRegionContext.Provider>
  );
}

export function TableRow({ children, className, style }: TableRowProps) {
  return (
    <tr className={className} style={sanitizeReactStyle(style)}>
      {children ?? null}
    </tr>
  );
}
TableRow.displayName = 'MarkdownTableRow';

export function TableHeader({ children, className, style, colSpan, rowSpan }: TableCellProps) {
  return (
    <MarkdownTableRegionContext.Provider value="cell">
      <th
        className={cn(MODERN_TABLE_TH_CLASS, className)}
        style={sanitizeReactStyle(style)}
        colSpan={colSpan}
        rowSpan={rowSpan}
      >
        {children ?? null}
      </th>
    </MarkdownTableRegionContext.Provider>
  );
}

/**
 * Format number with thousand separators
 */
function formatNumberWithSeparators(text: string): string {
  // Match numbers (integers or decimals) that are standalone
  // Only format if integer part has 4+ digits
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

const URL_PATTERN = /^https?:\/\//i;
const ROOT_RELATIVE_PATH_PATTERN = /^\/\S+$/;

/**
 * Recursively get plain text from React children (for URL detection)
 */
function getTextFromChildren(children: React.ReactNode): string {
  if (children == null) return '';
  if (typeof children === 'string') return children;
  if (Array.isArray(children)) return children.map(getTextFromChildren).join('');
  if (React.isValidElement(children)) {
    const props = (children.props as { children?: React.ReactNode }) ?? {};
    return getTextFromChildren(props.children);
  }
  return String(children);
}

/** True when cell content should use URL column wrapping (http(s) or root-relative paths). */
function isWrappableUrlCell(children: React.ReactNode): boolean {
  const text = getTextFromChildren(children).trim();
  if (!text) return false;
  return URL_PATTERN.test(text) || ROOT_RELATIVE_PATH_PATTERN.test(text);
}

/**
 * Recursively format numbers in React children
 */
function formatNumbersInChildren(children: React.ReactNode): React.ReactNode {
  return React.Children.map(children, (child) => {
    if (typeof child === 'string') {
      return formatNumberWithSeparators(child);
    }
    if (React.isValidElement(child)) {
      const props = child.props as { children?: React.ReactNode };
      if (props.children) {
        return React.cloneElement(child, {
          ...props,
          children: formatNumbersInChildren(props.children),
        } as any);
      }
      return child;
    }
    return child;
  });
}

export function TableCell({ children, className, style, colSpan, rowSpan }: TableCellProps) {
  const formattedChildren = children ? formatNumbersInChildren(children) : null;
  const isUrl = isWrappableUrlCell(children);
  const safeStyle = sanitizeReactStyle(style);

  return (
    <MarkdownTableRegionContext.Provider value="cell">
      <td
        className={cn(
          MODERN_TABLE_TD_CLASS,
          'wrap-break-word overflow-wrap-anywhere whitespace-normal',
          isUrl && 'max-w-[280px] break-all',
          className,
        )}
        style={safeStyle}
        colSpan={colSpan}
        rowSpan={rowSpan}
        {...(isUrl ? { dir: 'ltr' as const } : {})}
      >
        {formattedChildren ?? null}
      </td>
    </MarkdownTableRegionContext.Provider>
  );
}

