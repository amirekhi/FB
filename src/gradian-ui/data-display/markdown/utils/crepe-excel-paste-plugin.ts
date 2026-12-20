/**
 * Excel / Sheets paste for Crepe tables.
 *
 * Milkdown's clipboard plugin always consumes HTML paste and can dump a nested
 * table into a cell. ProseMirror-tables already knows how to expand/fill cells
 * via `handlePaste` — we intercept spreadsheet pastes first and route them there.
 * Outside a table, we insert a GFM table node built from the grid.
 */

import type { MilkdownPlugin } from '@milkdown/ctx';
import { schemaCtx } from '@milkdown/core';
import { Fragment, Slice, type Node as ProseNode, type Schema } from '@milkdown/prose/model';
import { Plugin, PluginKey, TextSelection } from '@milkdown/prose/state';
import {
  handlePaste as pmTableHandlePaste,
  isInTable,
} from '@milkdown/prose/tables';
import { $prose } from '@milkdown/utils';
import {
  parseExcelClipboardGrid,
  type ExcelClipboardGrid,
} from './parse-excel-clipboard.util';

export const excelPastePluginKey = new PluginKey('gradian-excel-paste');

function cellParagraph(schema: Schema, text: string): ProseNode {
  const paragraph = schema.nodes.paragraph;
  if (!paragraph) {
    throw new Error('Schema missing paragraph node');
  }
  if (!text) {
    return paragraph.createAndFill() ?? paragraph.create();
  }
  return paragraph.create(null, schema.text(text));
}

function createCell(schema: Schema, text: string, asHeader: boolean): ProseNode {
  const type = asHeader
    ? schema.nodes.table_header ?? schema.nodes.table_cell
    : schema.nodes.table_cell;
  if (!type) {
    throw new Error('Schema missing table_cell node');
  }
  return type.createAndFill(null, cellParagraph(schema, text)) ?? type.create(null, cellParagraph(schema, text));
}

function createRow(
  schema: Schema,
  cells: string[],
  asHeader: boolean,
): ProseNode {
  const rowType = asHeader
    ? schema.nodes.table_header_row ?? schema.nodes.table_row
    : schema.nodes.table_row;
  if (!rowType) {
    throw new Error('Schema missing table_row node');
  }
  const cellNodes = cells.map((text) => createCell(schema, text, asHeader));
  return rowType.create(null, Fragment.from(cellNodes));
}

/** Slice of table rows/cells for prosemirror-tables `handlePaste` / `pastedCells`. */
export function gridToCellSlice(schema: Schema, grid: ExcelClipboardGrid): Slice {
  const rows = grid.map((line) => createRow(schema, line, false));
  return new Slice(Fragment.from(rows), 0, 0);
}

/** Full table node for paste outside an existing table. */
export function gridToTableNode(schema: Schema, grid: ExcelClipboardGrid): ProseNode | null {
  const tableType = schema.nodes.table;
  if (!tableType || grid.length === 0) return null;

  const header = createRow(schema, grid[0]!, true);
  const body = grid.slice(1).map((line) => createRow(schema, line, false));
  // GFM schema requires at least one body row.
  const rows =
    body.length > 0
      ? [header, ...body]
      : [header, createRow(schema, grid[0]!.map(() => ''), false)];

  return tableType.createAndFill(null, Fragment.from(rows)) ?? tableType.create(null, Fragment.from(rows));
}

export function createCrepeExcelPastePlugin(): MilkdownPlugin {
  return $prose((ctx) => {
    const schema = ctx.get(schemaCtx);

    return new Plugin({
      key: excelPastePluginKey,
      props: {
        handlePaste(view, event, slice) {
          const { clipboardData } = event;
          if (!clipboardData) return false;

          const html = clipboardData.getData('text/html') ?? '';
          const text = clipboardData.getData('text/plain') ?? '';
          const grid = parseExcelClipboardGrid(html, text);

          // Inside a table: prefer PM table paste (grows / fills cells).
          if (isInTable(view.state)) {
            if (grid) {
              const cellSlice = gridToCellSlice(schema, grid);
              if (pmTableHandlePaste(view, event, cellSlice)) {
                return true;
              }
            }
            // HTML table slice from ProseMirror — still prefer cell paste.
            if (slice && pmTableHandlePaste(view, event, slice)) {
              return true;
            }
            return false;
          }

          // Outside a table: insert a new markdown table from the grid.
          if (!grid || grid.length === 0) return false;
          // Single cell without tabs — let normal paste handle it.
          if (grid.length === 1 && grid[0]!.length === 1 && !text.includes('\t')) {
            return false;
          }

          const tableNode = gridToTableNode(schema, grid);
          if (!tableNode) return false;

          const { tr, selection } = view.state;
          tr.replaceSelectionWith(tableNode);
          const insertPos = selection.from;
          try {
            tr.setSelection(TextSelection.near(tr.doc.resolve(insertPos + 1)));
          } catch {
            // Selection restore is best-effort.
          }
          view.dispatch(tr.scrollIntoView());
          return true;
        },
      },
    });
  });
}
