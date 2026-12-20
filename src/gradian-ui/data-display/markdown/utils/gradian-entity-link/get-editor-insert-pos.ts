import { editorViewCtx } from '@milkdown/kit/core';
import type { Ctx } from '@milkdown/ctx';

/**
 * Current editor insert position for Gradanian link insertion (toolbar / menus).
 * Does not mutate the document.
 */
export function getEditorInsertPos(ctx: Ctx): number | null {
  try {
    const view = ctx.get(editorViewCtx);
    return view.state.selection.to;
  } catch {
    return null;
  }
}
