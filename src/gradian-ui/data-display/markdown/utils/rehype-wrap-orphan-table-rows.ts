import type { Element, ElementContent, Root, RootContent } from 'hast';

const TABLE_SECTION_TAGS = new Set(['tr', 'thead', 'tbody', 'tfoot', 'caption', 'colgroup']);

function isTableSection(node: RootContent | ElementContent): node is Element {
  return node.type === 'element' && TABLE_SECTION_TAGS.has(node.tagName);
}

function isWhitespaceText(
  node: RootContent | ElementContent,
): node is Extract<RootContent | ElementContent, { type: 'text' }> {
  return node.type === 'text' && /^\s*$/.test(node.value);
}

/**
 * Wrap consecutive orphan table sections (`tr` / `thead` / …) in a `<table>`
 * so rehype-sanitize (which requires `table` ancestors) keeps them.
 *
 * Note: parse5 often drops bare `<tr>` fragments before this runs — prefer
 * `wrapOrphanTableHtmlInMarkdown` in `cleanMarkdownContent` for author HTML.
 */
export function rehypeWrapOrphanTableRows() {
  return (tree: Root) => {
    wrapInParent(tree);
  };
}

function wrapInParent(parent: Root | Element): void {
  const children = parent.children;
  if (!Array.isArray(children) || children.length === 0) return;

  for (const child of children) {
    if (child.type === 'element') {
      wrapInParent(child);
    }
  }

  if (parent.type === 'element' && parent.tagName === 'table') {
    return;
  }

  const next: Array<RootContent | ElementContent> = [];
  let i = 0;
  while (i < children.length) {
    const child = children[i]!;
    if (!isTableSection(child)) {
      next.push(child);
      i += 1;
      continue;
    }

    const sectionNodes: ElementContent[] = [];
    while (i < children.length) {
      const node = children[i]!;
      if (isTableSection(node)) {
        sectionNodes.push(node);
        i += 1;
        continue;
      }
      // Allow blank text nodes between rows inside the wrapped table.
      if (isWhitespaceText(node) && i + 1 < children.length && isTableSection(children[i + 1]!)) {
        sectionNodes.push(node);
        i += 1;
        continue;
      }
      break;
    }

    next.push({
      type: 'element',
      tagName: 'table',
      properties: {},
      children: sectionNodes,
    });
  }

  parent.children = next as typeof parent.children;
}
