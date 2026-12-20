/**
 * Remark plugin: convert consecutive same-schema `gradian:` links into group nodes,
 * and single links into entity-link nodes for ReactMarkdown custom components.
 */

import type { Link, Parents, PhrasingContent, Root } from 'mdast';
import { visit } from 'unist-util-visit';
import { parseGradianPayload } from '@/gradian-ui/barcode-management/gradian-payload/utils/gradian-payload';
import { placeholderGradianLinkLabel } from './gradian-entity-link.util';

function linkText(node: Link): string {
  return (node.children ?? [])
    .map((c) => (c.type === 'text' && typeof c.value === 'string' ? c.value : ''))
    .join('');
}

function isWhitespaceText(node: PhrasingContent): boolean {
  return node.type === 'text' && typeof node.value === 'string' && /^\s*$/.test(node.value);
}

function toEntityProps(node: Link) {
  const parsed = parseGradianPayload(node.url);
  if (!parsed) return null;
  return {
    schemaId: parsed.schemaId,
    entityId: parsed.entityId,
    label: linkText(node) || placeholderGradianLinkLabel(parsed.schemaId, parsed.entityId),
  };
}

function makeEntityNode(props: { schemaId: string; entityId: string; label: string }) {
  return {
    type: 'gradianEntityLink',
    data: {
      hName: 'gradian-entity-link',
      hProperties: {
        schemaId: props.schemaId,
        entityId: props.entityId,
        label: props.label,
      },
    },
    children: [],
  } as unknown as PhrasingContent;
}

function makeGroupNode(schemaId: string, entityIds: string[]) {
  return {
    type: 'gradianEntityLinkGroup',
    data: {
      hName: 'gradian-entity-link-group',
      hProperties: {
        schemaId,
        entityIds: entityIds.join(','),
      },
    },
    children: [],
  } as unknown as PhrasingContent;
}

function transformChildren(parent: Parents) {
  const children = parent.children as PhrasingContent[];
  if (!Array.isArray(children) || children.length === 0) return;

  const next: PhrasingContent[] = [];
  let i = 0;
  while (i < children.length) {
    const child = children[i]!;
    if (child.type === 'link') {
      const first = toEntityProps(child as Link);
      if (first) {
        const run: Array<{ schemaId: string; entityId: string; label: string }> = [first];
        let j = i + 1;
        while (j < children.length) {
          const mid = children[j]!;
          if (isWhitespaceText(mid)) {
            j += 1;
            continue;
          }
          if (mid.type !== 'link') break;
          const props = toEntityProps(mid as Link);
          if (!props || props.schemaId !== first.schemaId) break;
          run.push(props);
          j += 1;
        }
        if (run.length > 1) {
          next.push(makeGroupNode(first.schemaId, run.map((r) => r.entityId)));
        } else {
          next.push(makeEntityNode(first));
        }
        i = j;
        continue;
      }
    }
    next.push(child);
    i += 1;
  }
  parent.children = next as typeof parent.children;
}

export function remarkGradianEntityLinks() {
  return (tree: Root) => {
    visit(tree, (node) => {
      if (!('children' in node) || !Array.isArray((node as Parents).children)) return;
      // Only transform containers of phrasing content (paragraph, heading, etc.)
      const type = (node as { type: string }).type;
      if (
        type === 'paragraph' ||
        type === 'heading' ||
        type === 'tableCell' ||
        type === 'listItem' ||
        type === 'emphasis' ||
        type === 'strong' ||
        type === 'delete' ||
        type === 'link' ||
        type === 'blockquote'
      ) {
        transformChildren(node as Parents);
      }
    });
  };
}
