/**
 * Milkdown plugins: atom node for `gradian:schemaId:entityId` markdown links.
 */

import type { MilkdownPlugin } from '@milkdown/ctx';
import { expectDomTypeError } from '@milkdown/exception';
import { $nodeSchema, $remark, $view } from '@milkdown/utils';
import type { NodeViewConstructor } from '@milkdown/prose/view';
import type { Root, Link as MdastLink, PhrasingContent, Parent } from 'mdast';
import {
  encodeGradianPayload,
  parseGradianPayload,
} from '@/gradian-ui/barcode-management/gradian-payload/utils/gradian-payload';
import { resolveEntityRecordPageHref } from '@/gradian-ui/data-display/utils/entity-code-display.util';
import { getDefaultLanguage } from '@/gradian-ui/shared/utils/translation-utils';
import { useLanguageStore } from '@/stores/language.store';
import { fetchGradianEntityLabels } from './fetch-gradian-entity-labels';
import {
  entityLabelKey,
  placeholderGradianLinkLabel,
} from './gradian-entity-link.util';
import { attachDomTooltip, type DomTooltipHandle } from './attach-dom-tooltip';

function currentUiLanguage(): string {
  return useLanguageStore.getState().language || getDefaultLanguage() || 'en';
}

const NODE_NAME = 'gradianEntityLink';

function getLinkText(node: MdastLink): string {
  const parts: string[] = [];
  for (const child of node.children ?? []) {
    if (child.type === 'text' && typeof child.value === 'string') {
      parts.push(child.value);
    }
  }
  return parts.join('') || '';
}

/** Remark: turn gradian markdown links into custom mdast nodes. */
function remarkGradianEntityLinkTransform() {
  return (tree: Root) => {
    const walk = (parent: Parent) => {
      if (!Array.isArray(parent.children)) return;
      for (let i = 0; i < parent.children.length; i++) {
        const child = parent.children[i] as PhrasingContent & Parent & { url?: string; type: string };
        if (child.type === 'link' && typeof child.url === 'string') {
          const parsed = parseGradianPayload(child.url);
          if (parsed) {
            const label =
              getLinkText(child as MdastLink) ||
              placeholderGradianLinkLabel(parsed.schemaId, parsed.entityId);
            parent.children[i] = {
              type: NODE_NAME,
              data: {
                schemaId: parsed.schemaId,
                entityId: parsed.entityId,
                label,
              },
              children: [],
            } as unknown as PhrasingContent;
            continue;
          }
        }
        if (child && Array.isArray((child as Parent).children)) {
          walk(child as Parent);
        }
      }
    };
    walk(tree);
  };
}

export const remarkGradianEntityLinkPlugin = $remark(
  'remarkGradianEntityLink',
  () => remarkGradianEntityLinkTransform,
);

export const gradianEntityLinkSchema = $nodeSchema(NODE_NAME, () => ({
  group: 'inline',
  inline: true,
  atom: true,
  selectable: true,
  draggable: false,
  attrs: {
    schemaId: { default: '' },
    entityId: { default: '' },
    label: { default: '' },
  },
  parseDOM: [
    {
      tag: `span[data-type="${NODE_NAME}"]`,
      getAttrs: (dom) => {
        if (!(dom instanceof HTMLElement)) throw expectDomTypeError(dom);
        return {
          schemaId: dom.getAttribute('data-schema-id') || '',
          entityId: dom.getAttribute('data-entity-id') || '',
          label: dom.getAttribute('data-label') || dom.textContent || '',
        };
      },
    },
  ],
  toDOM: (node) => {
    const { schemaId, entityId, label } = node.attrs as {
      schemaId: string;
      entityId: string;
      label: string;
    };
    const text = label || placeholderGradianLinkLabel(schemaId, entityId);
    return [
      'span',
      {
        'data-type': NODE_NAME,
        'data-schema-id': schemaId,
        'data-entity-id': entityId,
        'data-label': text,
        'data-gradian-entity-link': `${schemaId}:${entityId}`,
        class: 'gradian-entity-link-chip',
        contenteditable: 'false',
      },
      text,
    ];
  },
  parseMarkdown: {
    match: (node) => node.type === NODE_NAME,
    runner: (state, node, type) => {
      const data = (node.data ?? {}) as {
        schemaId?: string;
        entityId?: string;
        label?: string;
      };
      state.addNode(type, {
        schemaId: data.schemaId || '',
        entityId: data.entityId || '',
        label: data.label || '',
      });
    },
  },
  toMarkdown: {
    match: (node) => node.type.name === NODE_NAME,
    runner: (state, node) => {
      const schemaId = String(node.attrs.schemaId || '');
      const entityId = String(node.attrs.entityId || '');
      const label =
        String(node.attrs.label || '') ||
        placeholderGradianLinkLabel(schemaId, entityId);
      state
        .openNode('link', undefined, {
          title: null,
          url: encodeGradianPayload(schemaId, entityId),
        })
        .addNode('text', undefined, label)
        .closeNode();
    },
  },
}));

function applyChipStyles(el: HTMLElement, status: 'loading' | 'ready' | 'unavailable') {
  el.style.display = 'inline-flex';
  el.style.alignItems = 'center';
  el.style.gap = '0.35rem';
  el.style.maxWidth = '16rem';
  el.style.padding = '0.15rem 0.55rem';
  el.style.borderRadius = '9999px';
  el.style.fontSize = '0.75rem';
  el.style.fontWeight = '500';
  el.style.lineHeight = '1.25';
  el.style.verticalAlign = 'middle';
  el.style.cursor = 'pointer';
  el.style.userSelect = 'none';
  el.style.border = '1px solid';
  if (status === 'ready') {
    el.style.borderColor = 'rgba(139, 92, 246, 0.45)';
    el.style.background = 'rgba(245, 243, 255, 0.95)';
    el.style.color = '#5b21b6';
  } else if (status === 'unavailable') {
    el.style.borderColor = 'rgba(148, 163, 184, 0.55)';
    el.style.background = 'rgba(241, 245, 249, 0.9)';
    el.style.color = '#64748b';
  } else {
    el.style.borderColor = 'rgba(148, 163, 184, 0.45)';
    el.style.background = 'rgba(248, 250, 252, 0.95)';
    el.style.color = '#475569';
  }
}

function createChipDom(schemaId: string, entityId: string, label: string): HTMLElement {
  const el = document.createElement('span');
  el.setAttribute('data-type', NODE_NAME);
  el.setAttribute('data-schema-id', schemaId);
  el.setAttribute('data-entity-id', entityId);
  el.setAttribute('data-label', label);
  el.setAttribute('data-gradian-entity-link', `${schemaId}:${entityId}`);
  el.setAttribute('contenteditable', 'false');
  el.className = 'gradian-entity-link-chip';
  el.textContent = label || placeholderGradianLinkLabel(schemaId, entityId);
  applyChipStyles(el, 'loading');
  return el;
}

export const gradianEntityLinkView = $view(gradianEntityLinkSchema.node, (): NodeViewConstructor => {
  return (node) => {
    const schemaId = String(node.attrs.schemaId || '');
    const entityId = String(node.attrs.entityId || '');
    const initialLabel =
      String(node.attrs.label || '') ||
      placeholderGradianLinkLabel(schemaId, entityId);
    const dom = createChipDom(schemaId, entityId, initialLabel);
    let cancelled = false;
    let pageHref =
      `/page/${encodeURIComponent(schemaId)}/${encodeURIComponent(entityId)}`;
    let chipLabel = initialLabel;
    const tooltip: DomTooltipHandle = attachDomTooltip(dom, () => chipLabel);

    const setStatus = (
      status: 'loading' | 'ready' | 'unavailable',
      text: string,
      href?: string,
    ) => {
      applyChipStyles(dom, status);
      dom.textContent = text;
      chipLabel = text;
      tooltip.updateText(text);
      dom.setAttribute('data-label', text);
      dom.setAttribute('data-status', status);
      if (href) pageHref = href;
      if (status === 'unavailable') {
        const retry = document.createElement('button');
        retry.type = 'button';
        retry.textContent = 'Retry';
        retry.style.marginInlineStart = '0.25rem';
        retry.style.fontSize = '0.65rem';
        retry.style.textDecoration = 'underline';
        retry.style.background = 'transparent';
        retry.style.border = 'none';
        retry.style.cursor = 'pointer';
        retry.style.color = 'inherit';
        retry.addEventListener('mousedown', (e) => {
          e.preventDefault();
          e.stopPropagation();
        });
        retry.addEventListener('click', (e) => {
          e.preventDefault();
          e.stopPropagation();
          void load();
        });
        dom.appendChild(retry);
      }
    };

    const load = async () => {
      setStatus('loading', placeholderGradianLinkLabel(schemaId, entityId));
      try {
        const map = await fetchGradianEntityLabels(
          new Map([[schemaId, [entityId]]]),
          currentUiLanguage(),
        );
        if (cancelled) return;
        const entry = map.get(entityLabelKey(schemaId, entityId));
        if (!entry || entry.status === 'unavailable') {
          setStatus(
            'unavailable',
            `Unavailable · ${placeholderGradianLinkLabel(schemaId, entityId)}`,
            entry?.pageHref,
          );
          return;
        }
        pageHref =
          entry.pageHref ||
          resolveEntityRecordPageHref({ id: entityId }, null) ||
          pageHref;
        setStatus('ready', entry.label, pageHref);
      } catch {
        if (cancelled) return;
        setStatus(
          'unavailable',
          `Unavailable · ${placeholderGradianLinkLabel(schemaId, entityId)}`,
        );
      }
    };

    dom.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      window.open(pageHref, '_blank', 'noopener,noreferrer');
    });

    void load();

    return {
      dom,
      selectNode() {
        dom.style.outline = '2px solid rgba(139, 92, 246, 0.55)';
        dom.style.outlineOffset = '1px';
      },
      deselectNode() {
        dom.style.outline = '';
        dom.style.outlineOffset = '';
      },
      stopEvent: () => true,
      ignoreMutation: () => true,
      update(updated) {
        if (updated.type.name !== NODE_NAME) return false;
        return true;
      },
      destroy() {
        cancelled = true;
        tooltip.destroy();
      },
    };
  };
});

export const gradianEntityLinkPlugins: MilkdownPlugin[] = [
  remarkGradianEntityLinkPlugin,
  gradianEntityLinkSchema,
  gradianEntityLinkView,
].flat();
