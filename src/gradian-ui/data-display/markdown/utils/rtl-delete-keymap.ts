/**
 * ProseMirror / Crepe often mishandles Backspace & Delete in RTL (fa/ar):
 * `endOfTextblock("backward")` can report "at start" mid-line when bidi + widgets
 * confuse Selection.modify, so the base keymap never reaches native char delete.
 *
 * This keymap deletes by logical document offset whenever the cursor is not at
 * the textblock edge, then falls through to joinBackward / joinForward at edges.
 */

import { keymap } from '@milkdown/prose/keymap';
import type { Command } from '@milkdown/prose/state';
import { TextSelection } from '@milkdown/prose/state';
import type { MilkdownPlugin } from '@milkdown/ctx';
import { $prose } from '@milkdown/utils';

function deleteAdjacentChar(direction: -1 | 1): Command {
  return (state, dispatch) => {
    const { selection } = state;
    if (!(selection instanceof TextSelection) || !selection.empty) {
      return false;
    }

    const { $from } = selection;
    if (!$from.parent.isTextblock) {
      return false;
    }

    if (direction < 0) {
      if ($from.parentOffset <= 0) return false;
      const deleteFrom = $from.pos - 1;
      const deleteTo = $from.pos;
      if (dispatch) {
        dispatch(state.tr.delete(deleteFrom, deleteTo).scrollIntoView());
      }
      return true;
    }

    if ($from.parentOffset >= $from.parent.content.size) return false;
    const deleteFrom = $from.pos;
    const deleteTo = $from.pos + 1;
    if (dispatch) {
      dispatch(state.tr.delete(deleteFrom, deleteTo).scrollIntoView());
    }
    return true;
  };
}

const deleteBackwardChar = deleteAdjacentChar(-1);
const deleteForwardChar = deleteAdjacentChar(1);

/**
 * Milkdown prose plugin — register before/alongside Crepe so Backspace/Delete
 * work for Persian/Arabic RTL body text.
 */
export function createRtlDeleteKeymapPlugin(): MilkdownPlugin {
  return $prose(() =>
    keymap({
      Backspace: deleteBackwardChar,
      'Mod-Backspace': deleteBackwardChar,
      'Shift-Backspace': deleteBackwardChar,
      Delete: deleteForwardChar,
      'Mod-Delete': deleteForwardChar,
    }),
  );
}
