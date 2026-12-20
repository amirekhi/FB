/**
 * Text-align for Crepe: ProseMirror decorations (survive redraw) + markdown HTML export.
 */
import type { Ctx, MilkdownPlugin } from '@milkdown/ctx';
import { editorViewCtx, serializerCtx } from '@milkdown/core';
import { Plugin, PluginKey, TextSelection } from '@milkdown/prose/state';
import type { EditorState, Transaction } from '@milkdown/prose/state';
import type { Node as ProseNode } from '@milkdown/prose/model';
import { Decoration, DecorationSet } from '@milkdown/prose/view';
import { $prose } from '@milkdown/utils';
import type { MarkdownTextAlign } from './crepe-text-align-icons';

export type { MarkdownTextAlign } from './crepe-text-align-icons';
export {
  ALIGN_CENTER_ICON,
  ALIGN_LEFT_ICON,
  ALIGN_RIGHT_ICON,
} from './crepe-text-align-icons';

type AlignEntry = { pos: number; size: number; align: MarkdownTextAlign };

type AlignPluginState = {
  entries: AlignEntry[];
};

export const textAlignPluginKey = new PluginKey<AlignPluginState>('gradian-text-align');

function isAlignableBlock(node: ProseNode): boolean {
  const name = node.type.name;
  return name === 'paragraph' || name === 'heading' || name.startsWith('heading');
}

function mapEntries(entries: AlignEntry[], tr: Transaction): AlignEntry[] {
  const next: AlignEntry[] = [];
  for (const entry of entries) {
    const mapped = tr.mapping.mapResult(entry.pos, 1);
    if (mapped.deleted) continue;
    const pos = mapped.pos;
    const node = tr.doc.nodeAt(pos);
    if (!node || !isAlignableBlock(node)) continue;
    next.push({
      pos,
      size: node.nodeSize,
      align: entry.align,
    });
  }
  return next;
}

function buildDecorations(doc: ProseNode, entries: AlignEntry[]): DecorationSet {
  const decos = entries
    .map((entry) => {
      const node = doc.nodeAt(entry.pos);
      if (!node || !isAlignableBlock(node)) return null;
      return Decoration.node(entry.pos, entry.pos + node.nodeSize, {
        style: `text-align: ${entry.align}`,
        'data-text-align': entry.align,
        class: `md-align-${entry.align}`,
      });
    })
    .filter(Boolean) as ReturnType<typeof Decoration.node>[];
  return DecorationSet.create(doc, decos);
}

function collectBlocks(
  doc: ProseNode,
  from: number,
  to: number,
): Array<{ pos: number; node: ProseNode }> {
  const found: Array<{ pos: number; node: ProseNode }> = [];
  const seen = new Set<number>();
  doc.nodesBetween(from, Math.max(to, from + 1), (node, pos) => {
    if (!isAlignableBlock(node) || seen.has(pos)) return;
    seen.add(pos);
    found.push({ pos, node });
  });
  return found;
}

/**
 * Always persist left/center/right. Clearing "left" used to mean "default", but
 * RTL editors default to `text-align: right`, so Align Left became a no-op /
 * looked like Right.
 */
export function upsertAlign(
  entries: AlignEntry[],
  pos: number,
  size: number,
  align: MarkdownTextAlign,
): AlignEntry[] {
  const without = entries.filter((e) => e.pos !== pos);
  return [...without, { pos, size, align }];
}

/** Physical default when no decoration is set — matches editor CSS. */
export function defaultTextAlignForDom(dom: Element | null | undefined): MarkdownTextAlign {
  if (!dom || typeof window === 'undefined') return 'left';
  const host = dom.closest('[dir]') ?? dom;
  const dir =
    host.getAttribute('dir') ||
    (typeof getComputedStyle === 'function' ? getComputedStyle(host).direction : '') ||
    'ltr';
  return dir === 'rtl' ? 'right' : 'left';
}

export function setTextAlign(ctx: Ctx, align: MarkdownTextAlign): boolean {
  const view = ctx.get(editorViewCtx);
  const { state, dispatch } = view;
  const { selection, doc } = state;

  let blocks = collectBlocks(doc, selection.from, selection.to);
  if (blocks.length === 0) {
    const $from = selection.$from;
    for (let depth = $from.depth; depth > 0; depth -= 1) {
      const node = $from.node(depth);
      if (isAlignableBlock(node)) {
        blocks = [{ pos: $from.before(depth), node }];
        break;
      }
    }
  }
  if (blocks.length === 0) return false;

  const pluginState = textAlignPluginKey.getState(state);
  let entries = pluginState?.entries ?? [];
  for (const { pos, node } of blocks) {
    entries = upsertAlign(entries, pos, node.nodeSize, align);
  }

  const tr = state.tr.setMeta(textAlignPluginKey, { entries });
  tr.setSelection(TextSelection.near(doc.resolve(selection.head)));
  dispatch(tr.scrollIntoView());
  // Plugin-state-only updates do not fire Crepe markdownUpdated — nudge hosts.
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('gradian-markdown-align'));
  }
  return true;
}

export function isTextAlignActive(ctx: Ctx, align: MarkdownTextAlign): boolean {
  try {
    const view = ctx.get(editorViewCtx);
    const { state } = view;
    const pluginState = textAlignPluginKey.getState(state);
    const entries = pluginState?.entries ?? [];
    const { selection, doc } = state;
    const fallback = defaultTextAlignForDom(view.dom);

    let blocks = collectBlocks(doc, selection.from, selection.to);
    if (blocks.length === 0) {
      const $from = selection.$from;
      for (let depth = $from.depth; depth > 0; depth -= 1) {
        const node = $from.node(depth);
        if (isAlignableBlock(node)) {
          blocks = [{ pos: $from.before(depth), node }];
          break;
        }
      }
    }
    if (blocks.length === 0) return align === fallback;

    return blocks.every(({ pos }) => {
      const entry = entries.find((e) => e.pos === pos);
      return (entry?.align ?? fallback) === align;
    });
  } catch {
    return false;
  }
}

function escapeHtmlText(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

/**
 * Inject HTML text-align wrappers for decorated blocks.
 * Prefer calling with editor state so positions stay accurate.
 */
export function applyTextAlignToMarkdownFromState(
  markdown: string,
  state: EditorState | null | undefined,
): string {
  if (!markdown || !state) return markdown;
  const pluginState = textAlignPluginKey.getState(state);
  // Persist left as well — required for RTL (default is right, left is explicit).
  const entries = (pluginState?.entries ?? []).slice().sort((a, b) => a.pos - b.pos);
  if (entries.length === 0) return markdown;

  let next = markdown;
  for (const entry of entries) {
    const node = state.doc.nodeAt(entry.pos);
    if (!node || !isAlignableBlock(node)) continue;
    const text = node.textContent.trim();
    if (!text) continue;

    const html = `<p style="text-align:${entry.align}">${escapeHtmlText(text)}</p>`;
    // Prefer replacing an already-exported HTML paragraph for this text.
    const htmlRe = new RegExp(
      `<p\\s+style=["']text-align:\\s*(?:left|center|right)["']\\s*>\\s*${escapeRegExp(escapeHtmlText(text))}\\s*</p>`,
      'i',
    );
    if (htmlRe.test(next)) {
      next = next.replace(htmlRe, html);
      continue;
    }

    const escaped = escapeRegExp(text);
    const paraRe = new RegExp(`(^|\\n)(${escaped})(?=\\n|$)`, 'm');
    if (paraRe.test(next)) {
      next = next.replace(paraRe, `$1${html}`);
    }
  }
  return next;
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/** Serialize current doc then apply alignment HTML. */
export function getMarkdownWithTextAlign(ctx: Ctx): string {
  const view = ctx.get(editorViewCtx);
  const serializer = ctx.get(serializerCtx);
  const markdown = serializer(view.state.doc);
  return applyTextAlignToMarkdownFromState(markdown, view.state);
}

function createTextAlignProsePlugin() {
  return new Plugin<AlignPluginState>({
    key: textAlignPluginKey,
    state: {
      init: () => ({ entries: [] }),
      apply(tr, value) {
        const meta = tr.getMeta(textAlignPluginKey) as { entries?: AlignEntry[] } | undefined;
        if (meta?.entries) {
          return { entries: meta.entries };
        }
        if (!tr.docChanged) return value;
        return { entries: mapEntries(value.entries, tr) };
      },
    },
    props: {
      decorations(state) {
        const pluginState = textAlignPluginKey.getState(state);
        return buildDecorations(state.doc, pluginState?.entries ?? []);
      },
    },
  });
}

export function createCrepeTextAlignPlugin(): MilkdownPlugin {
  return $prose(() => createTextAlignProsePlugin());
}
