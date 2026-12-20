import remarkGfm from 'remark-gfm';
import remarkSlug from 'remark-slug';
import remarkAutolinkHeadings from 'remark-autolink-headings';
import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';
import rehypeRawImport from 'rehype-raw';
import rehypeSanitizeImport from 'rehype-sanitize';
import { rehypeKatexLtr } from './rehype-katex-ltr';
import { rehypeHighlightHashtags } from './rehype-highlight-hashtags';
import { remarkTableCaptions } from './remark-table-captions';
import { remarkGradianEntityLinks } from './gradian-entity-link/remark-gradian-entity-links';
import { markdownSanitizeSchema } from './markdown-sanitize-schema';
import { rehypeSanitizeInlineStyles } from './rehype-sanitize-inline-styles';
import { rehypeWrapOrphanTableRows } from './rehype-wrap-orphan-table-rows';

/** CJS/ESM interop — a non-function default becomes visible raw HTML tags. */
function asRehypePlugin<T>(mod: T): T extends (...args: any) => any ? T : never {
  const resolved =
    typeof mod === 'function'
      ? mod
      : mod && typeof (mod as { default?: unknown }).default === 'function'
        ? (mod as unknown as { default: T }).default
        : null;
  if (typeof resolved !== 'function') {
    throw new Error('Expected rehype plugin function export');
  }
  return resolved as T extends (...args: any) => any ? T : never;
}

const rehypeRaw = asRehypePlugin(rehypeRawImport);
const rehypeSanitize = asRehypePlugin(rehypeSanitizeImport);

/** Shared remark plugins for MarkdownViewer / MarkdownBodyWithPanels. */
export const MARKDOWN_REMARK_PLUGINS = [
  remarkGfm,
  remarkTableCaptions,
  remarkGradianEntityLinks,
  remarkSlug as any,
  remarkAutolinkHeadings as any,
  remarkMath,
];

/**
 * Shared rehype pipeline:
 * 1. Parse raw HTML (`rehype-raw`)
 * 2. Wrap orphan `tr`/`thead`/… in `<table>` (sanitize requires table ancestors)
 * 3. Tag/attr allowlist (`rehype-sanitize`)
 * 4. CSS style allowlist (`rehypeSanitizeInlineStyles`)
 * 5. Math + hashtags
 *
 * Pair with `skipHtml={false}` on ReactMarkdown.
 */
export const MARKDOWN_REHYPE_PLUGINS = [
  rehypeRaw,
  rehypeWrapOrphanTableRows,
  [rehypeSanitize, markdownSanitizeSchema],
  rehypeSanitizeInlineStyles,
  [rehypeKatex, { strict: false }],
  rehypeKatexLtr,
  rehypeHighlightHashtags,
] as const;
