/**
 * Wraps hashtag tokens in <span class="md-hashtag ..."> for sky-colored styling in MarkdownViewer.
 * Skips code, pre, and similar so URLs or samples in fenced blocks stay untouched.
 */
import { visitParents } from 'unist-util-visit-parents';
import type { Root, Text, Element, ElementContent, Parents } from 'hast';

const SKIP_TAGS = new Set(['pre', 'code', 'script', 'style', 'kbd', 'samp']);

/** # followed by one token: word chars + common RTL letters + hyphen/underscore */
const HASHTAG_RE = /#([\w\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF-]+)/g;

function isSkippedContext(ancestors: Parents[]): boolean {
  for (const a of ancestors) {
    if (a.type === 'element' && SKIP_TAGS.has(a.tagName)) {
      return true;
    }
  }
  return false;
}

function splitTextIntoHashtagNodes(value: string): ElementContent[] | null {
  if (!value.includes('#')) return null;

  const parts: ElementContent[] = [];
  let last = 0;
  const re = new RegExp(HASHTAG_RE.source, 'g');
  let m: RegExpExecArray | null;
  let found = false;

  while ((m = re.exec(value)) !== null) {
    found = true;
    const start = m.index;
    if (start > last) {
      parts.push({ type: 'text', value: value.slice(last, start) });
    }
    const full = m[0];
    parts.push({
      type: 'element',
      tagName: 'span',
      properties: {
        className: ['md-hashtag', 'text-sky-600', 'dark:text-sky-400', 'font-medium'],
      },
      children: [{ type: 'text', value: full }],
    });
    last = start + full.length;
  }

  if (!found) return null;
  if (last < value.length) {
    parts.push({ type: 'text', value: value.slice(last) });
  }
  return parts;
}

type Replacement = { parent: Element; index: number; nodes: ElementContent[] };

export function rehypeHighlightHashtags() {
  return (tree: Root) => {
    const replacements: Replacement[] = [];

    visitParents(tree, 'text', (node: Text, ancestors: Parents[]) => {
      if (!node.value?.includes('#')) return;
      if (isSkippedContext(ancestors)) return;

      const parent = ancestors[ancestors.length - 1];
      if (!parent || parent.type !== 'element' || !Array.isArray(parent.children)) return;

      const index = parent.children.indexOf(node as ElementContent);
      if (index === -1) return;

      const nodes = splitTextIntoHashtagNodes(node.value);
      if (!nodes) return;

      if (nodes.length === 1 && nodes[0].type === 'text' && (nodes[0] as Text).value === node.value) {
        return;
      }

      replacements.push({ parent, index, nodes });
    });

    replacements.sort((a, b) => {
      if (a.parent !== b.parent) return 0;
      return b.index - a.index;
    });

    for (const { parent, index, nodes } of replacements) {
      parent.children.splice(index, 1, ...nodes);
    }
  };
}
