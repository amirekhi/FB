/**
 * Crepe's block-edit menu is hard-coded to `/` and SlashProvider.getContent is an
 * *instance* method (prototype patches do nothing). We intercept ProseMirror
 * `Node.textBetween` only when called with leafText U+FFFC (what SlashProvider uses)
 * so `@query` is exposed as `/query` to Crepe, and raw `/` menus stay suppressed.
 */

import { Node } from '@milkdown/prose/model';

/** Command palette trigger in the markdown editor. */
export const CREPE_COMMAND_MENU_TRIGGER = '@';

const OBJECT_REPLACEMENT = '\uFFFC';

/** `@query` at end of text before cursor (after start, whitespace, or atom leaf). */
const TRAILING_AT_QUERY_RE = /(?:^|[\s\uFFFC])(@.*)$/;

/** `/query` typed by user — suppressed when menu is @-only. */
const TRAILING_SLASH_QUERY_RE = /(?:^|[\s\uFFFC])(\/.*)$/;

let patched = false;
let originalTextBetween: typeof Node.prototype.textBetween | null = null;

function mapAtQueryToCrepeSlash(content: string): string | null {
  const atQuery =
    content.match(TRAILING_AT_QUERY_RE)?.[1] ??
    (content.startsWith(CREPE_COMMAND_MENU_TRIGGER) ? content : null);
  if (!atQuery) return null;
  return `/${atQuery.slice(CREPE_COMMAND_MENU_TRIGGER.length)}`;
}

function isSlashProviderLeafText(leafText: string | undefined): boolean {
  return leafText === OBJECT_REPLACEMENT || leafText === '￼';
}

/** Enable `@` command menu (mid-line + after badges); disable `/` menu. */
export function enableAtCommandMenu(): void {
  if (patched) return;
  patched = true;

  originalTextBetween = Node.prototype.textBetween;

  Node.prototype.textBetween = function patchedTextBetween(
    from,
    to,
    blockSeparator,
    leafText,
  ) {
    const result = originalTextBetween!.call(
      this,
      from,
      to,
      blockSeparator,
      leafText,
    );

    if (
      typeof leafText !== 'string' ||
      !isSlashProviderLeafText(leafText) ||
      typeof result !== 'string'
    ) {
      return result;
    }

    const mapped = mapAtQueryToCrepeSlash(result);
    if (mapped) return mapped;

    // Suppress Crepe's native `/` trigger so only `@` opens the menu.
    if (result.startsWith('/') || TRAILING_SLASH_QUERY_RE.test(result)) {
      return '\0';
    }

    return result;
  };
}
