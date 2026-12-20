/**
 * Markdown ↔ Gradian entity-link helpers.
 * Stored form: `[Label](gradian:schemaId:entityId)`
 */

import {
  encodeGradianPayload,
  parseGradianPayload,
  type GradianPayload,
} from '@/gradian-ui/barcode-management/gradian-payload/utils/gradian-payload';

export type GradianEntityLinkRef = GradianPayload & {
  /** Display label (placeholder or resolved). */
  label: string;
};

const MARKDOWN_LINK_RE =
  /\[([^\]]*)\]\(\s*(gradian:[A-Za-z0-9][A-Za-z0-9._-]*:[A-Za-z0-9][A-Za-z0-9._-]*)\s*\)/g;

/**
 * Same as MARKDOWN_LINK_RE but also consumes optional wrapping `**…**`
 * so print flatten does not emit nested bold (`****[…]****`).
 */
const MARKDOWN_LINK_FOR_PRINT_RE =
  /(?:\*\*)?\[([^\]]*)\]\(\s*(gradian:[A-Za-z0-9][A-Za-z0-9._-]*:[A-Za-z0-9][A-Za-z0-9._-]*)\s*\)(?:\*\*)?/g;

const BARE_PAYLOAD_RE =
  /\b(gradian:[A-Za-z0-9][A-Za-z0-9._-]*:[A-Za-z0-9][A-Za-z0-9._-]*)\b/g;

export function shortEntityId(entityId: string, keep = 8): string {
  const id = String(entityId || '');
  if (id.length <= keep) return id;
  return `…${id.slice(-keep)}`;
}

export function placeholderGradianLinkLabel(schemaId: string, entityId: string): string {
  return `${schemaId} / ${shortEntityId(entityId)}`;
}

export function formatResolvedGradianLinkLabel(
  singularName: string,
  title: string,
): string {
  const schema = singularName.trim() || 'Record';
  const name = title.trim();
  return name ? `${schema}: ${name}` : schema;
}

function escapeHtmlText(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/** Lucide-style external-link icon for PDF/Word entity badges. */
const PRINT_OPEN_IN_NEW_TAB_ICON = `<svg xmlns="http://www.w3.org/2000/svg" width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.25" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" y1="14" x2="21" y2="3"/></svg>`;

/**
 * Print/PDF/Word form: bold bracketed label with open-in-new-tab icon (no entity id).
 * Example: `<strong class="gradian-entity-print">[Change Category: … <a …>↗</a>]</strong>`
 */
export function formatGradianLinkForPrintExport(
  singularName: string,
  title: string,
  _entityId?: string,
  pageUrl?: string,
): string {
  const base = formatResolvedGradianLinkLabel(singularName, title);
  const absoluteUrl = String(pageUrl || '').trim();
  if (!absoluteUrl) {
    return `**[${base}]**`;
  }
  return `<strong class="gradian-entity-print">[${escapeHtmlText(base)} <a class="gradian-entity-print-link" href="${escapeHtmlText(absoluteUrl)}" target="_blank" rel="noopener noreferrer" title="Open in new tab">${PRINT_OPEN_IN_NEW_TAB_ICON}</a>]</strong>`;
}

/** Build absolute entity page URL for print/PDF (relative href + origin). */
export function resolveGradianEntityPrintPageUrl(
  pageHref: string | null | undefined,
  schemaId: string,
  entityId: string,
  origin?: string,
): string {
  const href =
    String(pageHref || '').trim() ||
    `/page/${encodeURIComponent(schemaId)}/${encodeURIComponent(entityId)}`;
  if (/^https?:\/\//i.test(href)) return href;
  const base =
    (origin || '').trim() ||
    (typeof window !== 'undefined' ? window.location.origin : '');
  if (!base) return href;
  try {
    return new URL(href.startsWith('/') ? href : `/${href}`, base).href;
  } catch {
    return href;
  }
}

export function buildGradianMarkdownLink(
  schemaId: string,
  entityId: string,
  label?: string,
): string {
  const href = encodeGradianPayload(schemaId, entityId);
  const text = (label?.trim() || placeholderGradianLinkLabel(schemaId, entityId)).replace(
    /[\[\]]/g,
    '',
  );
  return `[${text}](${href})`;
}

export function parseGradianMarkdownLinkHref(href: string | null | undefined): GradianPayload | null {
  if (!href) return null;
  return parseGradianPayload(href.trim());
}

export function isGradianMarkdownLinkHref(href: string | null | undefined): boolean {
  return parseGradianMarkdownLinkHref(href) != null;
}

/** Extract all entity refs from markdown (links + bare payloads). */
export function extractGradianEntityLinksFromMarkdown(markdown: string): GradianEntityLinkRef[] {
  const out: GradianEntityLinkRef[] = [];
  const seen = new Set<string>();

  const push = (payload: GradianPayload, label: string) => {
    const key = `${payload.schemaId}:${payload.entityId}`;
    if (seen.has(key)) return;
    seen.add(key);
    out.push({ ...payload, label });
  };

  const text = String(markdown ?? '');
  for (const match of text.matchAll(MARKDOWN_LINK_RE)) {
    const label = match[1] ?? '';
    const href = match[2] ?? '';
    const parsed = parseGradianPayload(href);
    if (parsed) push(parsed, label || placeholderGradianLinkLabel(parsed.schemaId, parsed.entityId));
  }

  for (const match of text.matchAll(BARE_PAYLOAD_RE)) {
    const href = match[1] ?? '';
    const parsed = parseGradianPayload(href);
    if (parsed) push(parsed, placeholderGradianLinkLabel(parsed.schemaId, parsed.entityId));
  }

  return out;
}

/** Group entity ids by schemaId (stable schema order = first appearance). */
export function groupGradianEntityIdsBySchema(
  refs: Array<Pick<GradianPayload, 'schemaId' | 'entityId'>>,
): Map<string, string[]> {
  const map = new Map<string, string[]>();
  for (const ref of refs) {
    const list = map.get(ref.schemaId) ?? [];
    if (!list.includes(ref.entityId)) list.push(ref.entityId);
    map.set(ref.schemaId, list);
  }
  return map;
}

export type GradianEntityLabelStatus = 'loading' | 'ready' | 'unavailable';

export type GradianEntityLabelEntry = {
  schemaId: string;
  entityId: string;
  schemaSingular: string;
  title: string;
  label: string;
  href: string;
  pageHref: string;
  status: GradianEntityLabelStatus;
};

export function entityLabelKey(schemaId: string, entityId: string): string {
  return `${schemaId}:${entityId}`;
}

/** Replace gradian markdown links with bold bracketed labels for print/export. */
export function replaceGradianLinksWithPlainLabels(
  markdown: string,
  labels: Map<string, GradianEntityLabelEntry>,
  options?: { origin?: string },
): string {
  return String(markdown ?? '').replace(
    MARKDOWN_LINK_FOR_PRINT_RE,
    (_full, _label: string, href: string) => {
      const parsed = parseGradianPayload(href);
      if (!parsed) return _full;
      const entry = labels.get(entityLabelKey(parsed.schemaId, parsed.entityId));
      const pageUrl = resolveGradianEntityPrintPageUrl(
        entry?.pageHref,
        parsed.schemaId,
        parsed.entityId,
        options?.origin,
      );
      if (entry?.status === 'ready') {
        return formatGradianLinkForPrintExport(
          entry.schemaSingular || parsed.schemaId,
          entry.title || shortEntityId(parsed.entityId),
          parsed.entityId,
          pageUrl,
        );
      }
      if (entry?.schemaSingular) {
        return formatGradianLinkForPrintExport(
          entry.schemaSingular,
          entry.title || shortEntityId(parsed.entityId),
          parsed.entityId,
          pageUrl,
        );
      }
      return formatGradianLinkForPrintExport(
        parsed.schemaId,
        shortEntityId(parsed.entityId),
        parsed.entityId,
        pageUrl,
      );
    },
  );
}
