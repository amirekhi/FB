import { editorViewCtx } from '@milkdown/kit/core';
import type { Ctx } from '@milkdown/ctx';
import { TextSelection } from '@milkdown/prose/state';
import { CREPE_COMMAND_MENU_TRIGGER } from './enable-at-command-menu';

const ESCAPED_TRIGGER = CREPE_COMMAND_MENU_TRIGGER.replace(
  /[.*+?^${}()|[\]\\]/g,
  '\\$&',
);

/** `@query` at end of text before cursor (after start, whitespace, or atom leaf). */
const TRAILING_AT_QUERY_RE = new RegExp(
  `(?:^|[\\s\\uFFFC])(${ESCAPED_TRIGGER}.*)$`,
);

/**
 * Remove only the `@…` command query in the current textblock (not the whole paragraph).
 * Returns the cursor position after deletion for later inline insert.
 */
export function clearAtCommandQueryKeepParagraph(ctx: Ctx): number | null {
  const view = ctx.get(editorViewCtx);
  const { state } = view;
  const { $from } = state.selection;
  const parent = $from.parent;
  if (!parent.isTextblock) return $from.pos;

  // Use a non-U+FFFC leaf so enableAtCommandMenu's textBetween patch does not
  // rewrite `@query` → `/query` before we parse the trigger.
  const textBefore = parent.textBetween(0, $from.parentOffset, undefined, '\uFFFD');
  const commandMatch = textBefore.match(TRAILING_AT_QUERY_RE);
  const atIndex = commandMatch
    ? textBefore.lastIndexOf(commandMatch[1]!)
    : textBefore.lastIndexOf(CREPE_COMMAND_MENU_TRIGGER);
  if (atIndex < 0) {
    return $from.pos;
  }

  const from = $from.start() + atIndex;
  const to = $from.pos;
  const tr = state.tr.delete(from, to);
  view.dispatch(tr.scrollIntoView());
  return from;
}

/** Restore a text selection at `pos` so a later inline insert lands correctly. */
export function restoreEditorCursor(ctx: Ctx, pos: number): void {
  const view = ctx.get(editorViewCtx);
  const { state } = view;
  const safePos = Math.max(1, Math.min(pos, state.doc.content.size));
  try {
    const tr = state.tr.setSelection(TextSelection.create(state.doc, safePos));
    view.dispatch(tr);
    view.focus();
  } catch {
    view.focus();
  }
}

/** @deprecated Use {@link clearAtCommandQueryKeepParagraph} */
export const clearSlashQueryKeepParagraph = clearAtCommandQueryKeepParagraph;
