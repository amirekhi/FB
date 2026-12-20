/**
 * Round-trip helpers: HTML text-align paragraphs ↔ plain markdown + decorations.
 */
import type { EditorView } from '@milkdown/prose/view';
import type { Node as ProseNode } from '@milkdown/prose/model';
import type { MarkdownTextAlign } from './crepe-text-align-icons';
import { textAlignPluginKey } from './crepe-text-align-plugin';

const ALIGNED_P_RE =
  /<p\s+style=["']text-align:\s*(left|center|right)["']\s*>([\s\S]*?)<\/p>/gi;

function decodeHtmlEntities(value: string): string {
  return value
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'");
}

function stripTags(value: string): string {
  return decodeHtmlEntities(value.replace(/<[^>]+>/g, '')).trim();
}

/** Replace aligned HTML paragraphs with plain text so Crepe can edit them. */
export function stripAlignedHtmlForEditor(markdown: string): string {
  if (!markdown || !ALIGNED_P_RE.test(markdown)) return markdown;
  ALIGNED_P_RE.lastIndex = 0;
  return markdown.replace(ALIGNED_P_RE, (_full, _align: string, body: string) => {
    return stripTags(body);
  });
}

type AlignTarget = { align: MarkdownTextAlign; text: string };

function extractAlignTargets(markdown: string): AlignTarget[] {
  const targets: AlignTarget[] = [];
  ALIGNED_P_RE.lastIndex = 0;
  let match: RegExpExecArray | null;
  while ((match = ALIGNED_P_RE.exec(markdown)) !== null) {
    const align = match[1] as MarkdownTextAlign;
    const text = stripTags(match[2] || '');
    if (text) {
      targets.push({ align, text });
    }
  }
  return targets;
}

function isAlignableBlock(node: ProseNode): boolean {
  const name = node.type.name;
  return name === 'paragraph' || name === 'heading' || name.startsWith('heading');
}

/**
 * After Crepe loads stripped markdown, restore decoration state from the original HTML.
 */
export function hydrateTextAlignFromMarkdown(
  view: EditorView | null | undefined,
  originalMarkdown: string,
): void {
  if (!view || !originalMarkdown) return;
  const targets = extractAlignTargets(originalMarkdown);
  if (targets.length === 0) return;

  const entries: Array<{ pos: number; size: number; align: MarkdownTextAlign }> = [];
  const used = new Set<number>();
  let targetIdx = 0;

  view.state.doc.descendants((node, pos) => {
    if (targetIdx >= targets.length) return false;
    if (!isAlignableBlock(node)) return;
    if (used.has(pos)) return;
    const text = node.textContent.trim();
    const target = targets[targetIdx];
    if (!target || text !== target.text) return;
    used.add(pos);
    entries.push({ pos, size: node.nodeSize, align: target.align });
    targetIdx += 1;
  });

  if (entries.length === 0) return;
  const tr = view.state.tr.setMeta(textAlignPluginKey, { entries });
  view.dispatch(tr);
}
