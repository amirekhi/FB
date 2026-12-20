import { convertPersianNumeralsInLists } from '@/gradian-ui/shared/utils/text-utils';
import { canonicalizeTypedMarkdownFences } from './canonicalize-typed-markdown-fences.util';
import { collapseRestartedMarkdownPacks } from './collapse-restarted-markdown-packs.util';
import { fenceUnfencedHtmlDocuments } from './fence-unfenced-html-documents';
import { normalizeMarkdownParagraphSeparators } from './normalize-markdown-paragraph-separators';
import { normalizeCollapsedPipeTables } from './normalize-collapsed-pipe-tables.util';
import { normalizePipePerLineTables } from './normalize-pipe-per-line-tables.util';
import { hasStreamingIncompleteFenceMarker } from './streaming-incomplete-fence';
import { wrapOrphanTableHtmlInMarkdown } from './wrap-orphan-table-html.util';

export type CleanMarkdownContentOptions = {
  /**
   * Progressive stream paint. Skip transforms that consume temporary fence closes
   * or drop earlier tokens (looks like the response cleared and restarted).
   */
  streaming?: boolean;
};

/**
 * Clean markdown before PDF export (shared with MarkdownViewer preview).
 */
export function cleanMarkdownContent(
  content: string,
  options?: CleanMarkdownContentOptions,
): string {
  if (!content || typeof content !== 'string') {
    return content;
  }

  const streaming = options?.streaming === true;
  // Temporary ``` close from normalizeStreamingMarkdown — never unwrap/collapse against it.
  const incompleteStreamFence = hasStreamingIncompleteFenceMarker(content);
  const deferStructuralTransforms = streaming || incompleteStreamFence;

  let cleaned = content;
  // CRM / description fields often store HTML breaks instead of markdown newlines.
  cleaned = cleaned.replace(/<br\s*\/?>/gi, '\n');
  // Drop aborted mid-stream pack restarts (multiple H1 / Executive summary / Buyer personas).
  // Never while streaming — backend already emits replace events; client collapse
  // wipes the visible buffer mid-token.
  if (!deferStructuralTransforms) {
    cleaned = collapseRestartedMarkdownPacks(cleaned);
  }
  cleaned = convertPersianNumeralsInLists(cleaned);

  // LLMs sometimes escape fence openers (`\```ui` / `\~~~ui`) so ReactMarkdown
  // never forms a code block and ```ui embeds never mount.
  cleaned = cleaned.replace(/(^|[^\\])\\(`{3,}|~{3,})/g, '$1$2');
  cleaned = cleaned.replace(/^\\(`{3,}|~{3,})/gm, '$1');

  if (!deferStructuralTransforms) {
    cleaned = cleaned.replace(/```markdown\s*\n?([\s\S]*?)\n?```/gi, (_match, innerContent: string) => {
      const text = innerContent.trim();
      if (!text) return '';
      return `\n${text}\n`;
    });

    cleaned = cleaned.replace(
      /```mermaid\s*\n?([\s\S]*?)\n?```\s*\n+```markdown\s*\n?([\s\S]*?)\n?```/gi,
      (_match, mermaidContent: string) => `\`\`\`mermaid\n${mermaidContent}\n\`\`\``,
    );

    // Editors drop fence meta (` ```analytics radar` → ` ```analytics`); persist type in body.
    cleaned = canonicalizeTypedMarkdownFences(cleaned);
  }

  // Full HTML documents still need fencing; fragment HTML is sanitized inline.
  cleaned = fenceUnfencedHtmlDocuments(cleaned);
  // Bare <tr> legends need a <table> wrapper for sanitize ancestors.
  cleaned = wrapOrphanTableHtmlInMarkdown(cleaned);
  // Description/CRM fields often collapse newlines → jammed `| row | |:---|` on one line.
  // Split those first so remark-gfm (and pipe-per-line repair) can see real rows.
  if (!deferStructuralTransforms) {
    cleaned = normalizeCollapsedPipeTables(cleaned);
    // AI/email pipe-per-line layouts → real GFM tables (remark-gfm otherwise skips them).
    cleaned = normalizePipePerLineTables(cleaned);
  }

  cleaned = cleaned.replace(/\n{4,}/g, '\n\n\n');
  return normalizeMarkdownParagraphSeparators(cleaned);
}

/** True when two markdown strings match after the same cleaning used for preview/sync. */
export function isMarkdownContentEquivalent(a: string, b: string): boolean {
  if (a === b) return true;
  return cleanMarkdownContent(a).trim() === cleanMarkdownContent(b).trim();
}
