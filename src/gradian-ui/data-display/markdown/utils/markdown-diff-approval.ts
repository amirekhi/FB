import type { Editor } from '@milkdown/core';
import { editorViewCtx } from '@milkdown/core';
import { TextSelection } from '@milkdown/prose/state';
import {
  acceptDiffRangeCmd,
  diffPluginKey,
  getPendingChanges,
  rejectDiffRangeCmd,
} from '@milkdown/plugin-diff';
import { callCommand } from '@milkdown/utils';

import type { MarkdownDiffApprovalItem } from '../types/markdown-git-json-patch';

function truncate(text: string, max = 72): string {
  const oneLine = text.replace(/\s+/g, ' ').trim();
  if (oneLine.length <= max) return oneLine;
  return `${oneLine.slice(0, max)}…`;
}

function classifyChange(fromA: number, toA: number, fromB: number, toB: number): MarkdownDiffApprovalItem['kind'] {
  const hasDel = fromA < toA;
  const hasIns = fromB < toB;
  if (hasDel && hasIns) return 'replace';
  if (hasIns) return 'insert';
  return 'delete';
}

export function extractApprovalItemsFromEditor(editor: Editor): MarkdownDiffApprovalItem[] {
  let items: MarkdownDiffApprovalItem[] = [];
  editor.action((ctx) => {
    const view = ctx.get(editorViewCtx);
    const diffState = diffPluginKey.getState(view.state);
    if (!diffState?.active) {
      items = [];
      return;
    }
    const pending = getPendingChanges(diffState);
    items = pending.map((change, index) => {
      const kind = classifyChange(change.fromA, change.toA, change.fromB, change.toB);
      const oldText =
        change.fromA < change.toA
          ? view.state.doc.textBetween(change.fromA, change.toA, '\n', '\n')
          : '';
      const newText =
        change.fromB < change.toB
          ? diffState.newDoc.textBetween(change.fromB, change.toB, '\n', '\n')
          : '';
      let summary = '';
      if (kind === 'delete') summary = `− ${truncate(oldText)}`;
      else if (kind === 'insert') summary = `+ ${truncate(newText)}`;
      else summary = `− ${truncate(oldText)}  →  + ${truncate(newText)}`;

      return {
        id: `change-${change.fromA}-${change.toA}-${change.fromB}-${change.toB}`,
        index,
        kind,
        title: `Change ${index + 1}`,
        summary,
        oldText,
        newText,
        fromA: change.fromA,
        toA: change.toA,
        fromB: change.fromB,
        toB: change.toB,
      };
    });
  });
  return items;
}

export function scrollEditorToApprovalItem(editor: Editor, item: MarkdownDiffApprovalItem): void {
  editor.action((ctx) => {
    const view = ctx.get(editorViewCtx);
    const max = Math.max(0, view.state.doc.content.size - 1);
    const pos = Math.min(Math.max(0, item.fromA), max);
    const $pos = view.state.doc.resolve(pos);
    const tr = view.state.tr.setSelection(TextSelection.near($pos)).scrollIntoView();
    view.dispatch(tr);
    const dom = view.domAtPos(pos);
    const node = dom.node instanceof HTMLElement ? dom.node : dom.node.parentElement;
    node?.scrollIntoView({ block: 'center', behavior: 'smooth' });
  });
}

function toDiffRange(item: MarkdownDiffApprovalItem) {
  return {
    fromA: item.fromA,
    toA: item.toA,
    fromB: item.fromB,
    toB: item.toB,
  };
}

/**
 * Milkdown's overlap check for rejected ranges fails when fromB === toB (delete-only
 * changes). Expand the new-doc range slightly so reject is registered correctly.
 */
function toRejectDiffRange(item: MarkdownDiffApprovalItem) {
  const range = toDiffRange(item);
  if (range.fromB >= range.toB) {
    range.fromB = Math.max(0, range.fromB - 1);
    range.toB = range.fromB + 2;
  }
  return range;
}

/** Range-based commands stay correct as the pending list shifts and for merged blocks. */
export function acceptApprovalItem(editor: Editor, item: MarkdownDiffApprovalItem): void {
  editor.action(callCommand(acceptDiffRangeCmd.key, toDiffRange(item)));
}

export function rejectApprovalItem(editor: Editor, item: MarkdownDiffApprovalItem): void {
  editor.action(callCommand(rejectDiffRangeCmd.key, toRejectDiffRange(item)));
}
