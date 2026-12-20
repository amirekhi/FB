import { coerceYamlishInfographicSyntax } from './coerce-yamlish-infographic';
import {
  extractFenceComponentType,
  stripFenceComponentType,
} from '@/gradian-ui/data-display/markdown/utils/fence-component-type.util';

export type InfographicFenceInfo = {
  isInfographic: boolean;
  templateType?: string;
  /** Layout width: compact (default) or full-width default shell. */
  layoutVariant?: 'default' | 'compact';
};

export type NormalizeInfographicSyntaxOptions = {
  /** Remark/mdast meta after `infographic` in the fence (e.g. `compare-swot`). */
  fenceMeta?: string;
  /** Full fence language string (e.g. `infographic compare-swot`). */
  fenceLanguage?: string;
};

/** Discrete layout tokens — not substrings of hyphenated template names. */
const LAYOUT_TOKEN_RE =
  /(?:^|\s)(?:(?:layout|variant)[=:])?(full|wide|default|compact)(?=\s|$)/gi;

function stripLayoutTokens(value: string): string {
  return value.replace(LAYOUT_TOKEN_RE, ' ').replace(/\s+/g, ' ').trim();
}

/**
 * Resolve shell width for InfographicRenderer.
 * Defaults to `compact` unless fence meta/language explicitly asks for full/wide/default.
 */
export function resolveInfographicLayoutVariant(options?: {
  fenceMeta?: string;
  fenceLanguage?: string;
  body?: string;
}): 'default' | 'compact' {
  const haystack = [options?.fenceMeta, options?.fenceLanguage, options?.body]
    .filter((v): v is string => Boolean(v?.trim()))
    .join(' ');
  if (!haystack.trim()) return 'compact';

  let wantsFull = false;
  let wantsCompact = false;
  for (const match of haystack.matchAll(LAYOUT_TOKEN_RE)) {
    const token = (match[1] || '').toLowerCase();
    if (token === 'full' || token === 'wide' || token === 'default') wantsFull = true;
    if (token === 'compact') wantsCompact = true;
  }
  if (wantsFull && !wantsCompact) return 'default';
  return 'compact';
}

/** Parse `infographic` / `infographic-component` / `infographic <template>` fence language. */
export function parseInfographicFenceLanguage(
  fenceLanguage: string | undefined,
): InfographicFenceInfo {
  const raw = fenceLanguage?.trim() ?? '';
  if (!raw) return { isInfographic: false };
  const lower = raw.toLowerCase();
  const layoutVariant = resolveInfographicLayoutVariant({ fenceLanguage: raw });
  if (lower === 'infographic' || lower === 'infographic-component') {
    return { isInfographic: true, layoutVariant };
  }
  const match = /^infographic(?:-component)?\s+(.+)$/i.exec(raw);
  if (match) {
    const templateType = stripLayoutTokens(match[1] ?? '');
    return templateType
      ? { isInfographic: true, templateType, layoutVariant }
      : { isInfographic: true, layoutVariant };
  }
  return { isInfographic: false };
}

/** Read template meta from a react-markdown / mdast code node. */
export function extractInfographicFenceMeta(node: unknown): string | undefined {
  if (!node || typeof node !== 'object') return undefined;
  const meta = (node as { data?: { meta?: unknown } }).data?.meta;
  if (typeof meta !== 'string') return undefined;
  const trimmed = meta.trim();
  return trimmed || undefined;
}

function resolveInfographicTemplateType(
  options?: NormalizeInfographicSyntaxOptions & { body?: string },
): string | undefined {
  const fromMeta = options?.fenceMeta?.trim();
  if (fromMeta) {
    const cleaned = stripLayoutTokens(fromMeta);
    return cleaned || undefined;
  }
  const fromLang = parseInfographicFenceLanguage(options?.fenceLanguage).templateType;
  if (fromLang) return fromLang;
  const fromBody = extractFenceComponentType(options?.body ?? '');
  return fromBody ? stripLayoutTokens(fromBody) || undefined : undefined;
}

/**
 * True when a fenced code block should render as a React infographic component
 * (`MarkdownInfographicComponentEmbed` / React infographic-components).
 */
export function isInfographicCodeBlock(
  language: string | undefined,
  code: string,
): boolean {
  if (parseInfographicFenceLanguage(language).isInfographic) return true;
  const lang = language?.trim().toLowerCase();
  if (lang === 'infographic' || lang === 'infographic-component') return true;
  const body = code.replace(/\n$/, '').trim();
  if (
    extractFenceComponentType(body) &&
    (lang === 'infographic' || lang === 'infographic-component')
  ) {
    return true;
  }
  return /^infographic[\s-]/i.test(body);
}

/**
 * Normalize syntax so the template line starts with `infographic <type>`.
 * Preferred fence: ```infographic with body first line `componentType:<template>`.
 * Legacy: ```infographic compare-swot with body starting at `data`, or body starting with `infographic …`.
 * Also coerces common YAML mistakes (`title:` / `nodes:`) into AntV DSL.
 */
export function normalizeInfographicSyntax(
  code: string,
  options?: NormalizeInfographicSyntaxOptions,
): string {
  const trimmed = code.replace(/\n$/, '').trim();
  const coerced = coerceYamlishInfographicSyntax(trimmed);
  const working = coerced ?? trimmed;

  if (/^infographic[\s-]/i.test(working)) return working;

  const fromComponentType = extractFenceComponentType(working);
  if (fromComponentType) {
    const rest = stripFenceComponentType(working).trim();
    const templateType = stripLayoutTokens(fromComponentType);
    if (templateType) {
      return rest ? `infographic ${templateType}\n${rest}` : `infographic ${templateType}`;
    }
  }

  const templateType = resolveInfographicTemplateType({ ...options, body: working });
  if (templateType && /^data\b/i.test(working)) {
    return `infographic ${templateType}\n${working}`;
  }

  return `infographic ${working}`;
}
