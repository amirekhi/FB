/**
 * Restore GFM pipe tables when newlines were collapsed to spaces (common in
 * CRM / description fields). remark-gfm only recognizes tables when each
 * `| row |` sits on its own line.
 *
 * Collapsed form (one paragraph):
 * `## Title | A | B | |:---:|:---:| | c | d |`
 *
 * Restored:
 * ```
 * ## Title
 *
 * | A | B |
 * |:---:|:---:|
 * | c | d |
 * ```
 */

const ALIGN_ROW_RE = /((?:\|\s*:?-{3,}:?\s*){2,}\|)/;

function columnCountFromAlignRow(alignRow: string): number {
  return Math.max(0, (alignRow.match(/\|/g) || []).length - 1);
}

/** Consume one pipe row with exactly `colCount` cells from the start of `text`. */
function matchPipeRow(
  text: string,
  colCount: number,
): { row: string; rest: string } | null {
  const leadingWs = text.match(/^\s*/)?.[0] ?? '';
  const body = text.slice(leadingWs.length);
  if (!body.startsWith('|')) return null;

  let pipes = 0;
  for (let i = 0; i < body.length; i++) {
    if (body[i] !== '|') continue;
    pipes += 1;
    if (pipes === colCount + 1) {
      return {
        row: body.slice(0, i + 1).trim(),
        rest: body.slice(i + 1),
      };
    }
  }
  return null;
}

/** Last complete pipe row in `before` (immediately preceding an align row). */
function matchLastPipeRow(
  before: string,
  colCount: number,
): { row: string; prose: string } | null {
  const indices: number[] = [];
  for (let i = 0; i < before.length; i++) {
    if (before[i] === '|') indices.push(i);
  }
  if (indices.length < colCount + 1) return null;

  const startIdx = indices[indices.length - (colCount + 1)]!;
  const row = before.slice(startIdx).trim();
  if ((row.match(/\|/g) || []).length !== colCount + 1) return null;
  return { row, prose: before.slice(0, startIdx) };
}

function expandCollapsedTableLine(line: string): string[] | null {
  const match = ALIGN_ROW_RE.exec(line);
  if (!match || match.index == null) return null;

  const alignRow = match[1]!;
  const colCount = columnCountFromAlignRow(alignRow);
  if (colCount < 2) return null;

  // Already a lone align row (valid GFM when header/body are on other lines).
  if (line.trim() === alignRow.trim()) return null;

  const before = line.slice(0, match.index);
  const after = line.slice(match.index + alignRow.length);
  const header = matchLastPipeRow(before, colCount);

  const dataRows: string[] = [];
  let rest = after;
  while (true) {
    const next = matchPipeRow(rest, colCount);
    if (!next) break;
    dataRows.push(next.row);
    rest = next.rest;
  }

  // Nothing jammed on this line — leave valid multi-line tables alone.
  if (!header && dataRows.length === 0) return null;
  if (
    header &&
    !header.prose.trim() &&
    dataRows.length === 0 &&
    !rest.trim() &&
    before.trim() === header.row
  ) {
    // `| A | B | |:---|` on one line still needs a split.
    // Fall through.
  }

  const result: string[] = [];
  if (header) {
    if (header.prose.trim()) {
      result.push(header.prose.trimEnd());
      result.push('');
    }
    result.push(header.row);
  } else if (before.trim()) {
    result.push(before.trimEnd());
    result.push('');
  }

  result.push(alignRow.trim());
  result.push(...dataRows);

  if (rest.trim()) {
    result.push('');
    result.push(rest.trim());
  }

  return result;
}

/**
 * Split collapsed GFM pipe tables onto separate lines. Also un-jams
 * `*** ## heading` (HR + ATX heading on one line).
 */
export function normalizeCollapsedPipeTables(markdown: string): string {
  if (!markdown || typeof markdown !== 'string') return markdown;
  if (!markdown.includes('|') && !/(\*{3,}|_{3,}|-{3,})\s+#{1,6}\s/.test(markdown)) {
    return markdown;
  }

  let source = markdown.replace(/\r\n/g, '\n');
  // Prose + HR + heading jammed on one line (common after newline collapse).
  source = source.replace(
    /([^\n*_-])\s*(\*{3,}|_{3,}|-{3,})\s+(#{1,6}\s)/g,
    '$1\n\n$2\n\n$3',
  );
  source = source.replace(/(\*{3,}|_{3,}|-{3,})\s+(#{1,6}\s)/g, '$1\n\n$2');

  if (!source.includes('|')) return source;

  const lines = source.split('\n');
  const out: string[] = [];

  for (const line of lines) {
    const expanded = expandCollapsedTableLine(line);
    if (!expanded) {
      out.push(line);
      continue;
    }
    if (out.length > 0 && out[out.length - 1]!.trim() && expanded[0]?.trim().startsWith('|')) {
      out.push('');
    }
    out.push(...expanded);
  }

  return out.join('\n');
}
