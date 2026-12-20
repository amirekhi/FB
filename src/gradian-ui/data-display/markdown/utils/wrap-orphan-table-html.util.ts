/**
 * Markdown preprocess: wrap bare `<tr>…</tr>` HTML blocks in `<table>` so
 * CommonMark + rehype-sanitize keep styled legend/comparison tables.
 *
 * Skips fenced code and content that already sits inside a `<table>`.
 */

const FENCE_SPLIT = /(^|\n)(```|~~~)[^\n]*\n[\s\S]*?(?:\n\2[ \t]*(?:\n|$)|$)/g;

const TABLE_ROW_BLOCK =
  /((?:^[ \t]*<\/?(?:thead|tbody|tfoot|tr|th|td)\b[^>]*>.*(?:\n|$))+)/gim;

function wrapRowBlocksInSegment(segment: string): string {
  if (!/(?:^|\n)[ \t]*<(?:thead|tbody|tfoot|tr)\b/i.test(segment)) {
    return segment;
  }
  // Already fully wrapped tables — leave alone.
  if (/<table\b/i.test(segment) && /<\/table>/i.test(segment)) {
    // Still wrap orphan row runs that appear outside existing tables.
    return wrapOutsideExistingTables(segment);
  }
  return segment.replace(TABLE_ROW_BLOCK, (block) => {
    const trimmed = block.trim();
    if (!trimmed) return block;
    if (/^<table\b/i.test(trimmed)) return block;
    const lead = block.match(/^\s*/)?.[0] ?? '';
    const trail = block.match(/\s*$/)?.[0] ?? '';
    return `${lead}<table>\n${trimmed}\n</table>${trail}`;
  });
}

function wrapOutsideExistingTables(segment: string): string {
  const parts: string[] = [];
  const tableRe = /<table\b[\s\S]*?<\/table>/gi;
  let last = 0;
  let match: RegExpExecArray | null;
  while ((match = tableRe.exec(segment)) !== null) {
    if (match.index > last) {
      parts.push(wrapRowBlocksInSegment(segment.slice(last, match.index)));
    }
    parts.push(match[0]);
    last = match.index + match[0].length;
  }
  if (last < segment.length) {
    parts.push(wrapRowBlocksInSegment(segment.slice(last)));
  }
  return parts.join('');
}

/** Wrap orphan markdown HTML table rows in `<table>` outside fenced code. */
export function wrapOrphanTableHtmlInMarkdown(markdown: string): string {
  if (!markdown || typeof markdown !== 'string') return markdown;
  if (!/<(?:thead|tbody|tfoot|tr)\b/i.test(markdown)) return markdown;

  const fences: string[] = [];
  const withoutFences = markdown.replace(FENCE_SPLIT, (block) => {
    const token = `\u0000FENCE${fences.length}\u0000`;
    fences.push(block);
    return token;
  });

  const wrapped = wrapOutsideExistingTables(withoutFences);
  return wrapped.replace(/\u0000FENCE(\d+)\u0000/g, (_, index: string) => {
    return fences[Number(index)] ?? '';
  });
}
