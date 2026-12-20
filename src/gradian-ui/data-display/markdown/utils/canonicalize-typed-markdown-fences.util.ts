import {
  ensureFenceComponentTypeLine,
  extractFenceComponentType,
} from './fence-component-type.util';
import { normalizeUiComponentToken } from './ui-fence.util';

/**
 * Crepe/Milkdown keeps only the fence language on serialize — meta after
 * ` ```analytics radar` / ` ```ui golden-circle` is dropped. Move that id into
 * the preferred body first line `componentType:<id>` before the editor loads.
 */

const FENCE_RE =
  /(^|\n)([`~]{3,})([^\n\r]*)\r?\n([\s\S]*?)\r?\n\2[^\S\n\r]*(?=\n|$)/g;

const COMPONENT_ID_RE = /^[A-Za-z][\w.-]*$/;
const LAYOUT_TOKEN_RE =
  /^(?:(?:layout|variant)[=:])?(full|wide|default|compact)$/i;

type HostLanguage = 'ui' | 'analytics' | 'infographic' | 'infographic-component';

function isHostLanguage(value: string): value is HostLanguage {
  return (
    value === 'ui' ||
    value === 'analytics' ||
    value === 'infographic' ||
    value === 'infographic-component'
  );
}

function splitInfoString(info: string): { language: string; meta: string } {
  const trimmed = info.trim();
  if (!trimmed) return { language: '', meta: '' };
  const match = /^(\S+)(?:\s+(.*))?$/.exec(trimmed);
  return {
    language: (match?.[1] ?? '').trim(),
    meta: (match?.[2] ?? '').trim(),
  };
}

function pickComponentIdFromMeta(meta: string): {
  componentType?: string;
  layout?: string;
} {
  if (!meta) return {};
  let layout: string | undefined;
  const tokens = meta.split(/\s+/).filter(Boolean);
  const kept: string[] = [];
  for (const token of tokens) {
    const layoutMatch = LAYOUT_TOKEN_RE.exec(token);
    if (layoutMatch) {
      layout = layoutMatch[1]?.toLowerCase();
      continue;
    }
    kept.push(token);
  }
  const candidate = kept[0];
  if (!candidate || !COMPONENT_ID_RE.test(candidate)) {
    return { layout };
  }
  return { componentType: candidate, layout };
}

function appendLayoutHint(body: string, layout: string | undefined): string {
  if (!layout) return body;
  if (layout === 'compact') return body;
  if (/(?:^|\s)(?:(?:layout|variant)[=:])?(full|wide|default)(?:\s|$)/i.test(body)) {
    return body;
  }
  return `${body.replace(/\s+$/, '')}\nlayout:${layout}`;
}

function rewriteTypedFence(
  info: string,
  body: string,
): { language: string; body: string } | null {
  const { language: rawLanguage, meta } = splitInfoString(info);
  const language = rawLanguage.trim();
  if (!language) return null;

  const lower = language.toLowerCase();
  const existingType = extractFenceComponentType(body);

  // ```ui-golden-circle → ```ui + componentType
  if (lower.startsWith('ui-')) {
    const fromHyphen = normalizeUiComponentToken(lower.slice(3));
    if (!fromHyphen) return null;
    const nextBody = ensureFenceComponentTypeLine(existingType ?? fromHyphen, body);
    return { language: 'ui', body: nextBody };
  }

  // Legacy direct UI language tags: ```insight-hero
  if (!isHostLanguage(lower)) {
    const directUi = normalizeUiComponentToken(lower);
    if (!directUi) return null;
    const nextBody = ensureFenceComponentTypeLine(existingType ?? directUi, body);
    return { language: 'ui', body: nextBody };
  }

  const host = lower as HostLanguage;
  const fromMeta = pickComponentIdFromMeta(meta);

  let componentType = existingType;
  if (!componentType && fromMeta.componentType) {
    if (host === 'ui') {
      componentType = normalizeUiComponentToken(fromMeta.componentType) ?? fromMeta.componentType;
    } else {
      componentType = fromMeta.componentType;
    }
  }

  // Bare host with body type already canonical — still strip leftover meta.
  const needsRewrite = Boolean(meta) || Boolean(componentType && !existingType);
  if (!needsRewrite) return null;

  let nextBody = body;
  if (componentType) {
    nextBody = ensureFenceComponentTypeLine(componentType, nextBody);
  }
  if (host === 'infographic' || host === 'infographic-component') {
    nextBody = appendLayoutHint(nextBody, fromMeta.layout);
  }

  // Prefer bare ```infographic (React components) over ```infographic-component
  const outLanguage =
    host === 'infographic-component' ? 'infographic' : host;

  return { language: outLanguage, body: nextBody };
}

/**
 * Rewrite typed embed fences to bare language + body `componentType:` so
 * markdown editors that drop fence meta cannot lose the component id.
 */
export function canonicalizeTypedMarkdownFences(markdown: string): string {
  if (!markdown || typeof markdown !== 'string') return markdown;

  return markdown.replace(FENCE_RE, (full, prefix: string, ticks: string, info: string, body: string) => {
    const rewritten = rewriteTypedFence(info, body);
    if (!rewritten) return full;
    return `${prefix}${ticks}${rewritten.language}\n${rewritten.body}\n${ticks}`;
  });
}
