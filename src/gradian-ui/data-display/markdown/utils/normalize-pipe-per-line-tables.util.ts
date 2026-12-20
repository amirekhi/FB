/**
 * Convert AI/email "pipe-per-line" pseudo-tables into standard GFM pipe tables.
 *
 * Broken form (common LLM export):
 * ```
 * |
 *  Header A
 * |
 *  Header B
 * |
 * |
 * :---
 * |
 * :---
 * |
 * |
 *  cell
 * |
 * ```
 *
 * remark-gfm does not treat that as a table (0 mdast `table` nodes). Joining
 * tokens restores `| Header A | Header B |` rows so MarkdownViewer can render.
 */

const PIPE_ONLY_RE = /^\s*\|\s*$/;
const ALIGN_CELL_RE = /^\s*:?-{3,}:?\s*$/;
const GFM_ROW_RE = /^\s*\|.*\|\s*$/;

function isAlignToken(token: string): boolean {
  return ALIGN_CELL_RE.test(token);
}

function looksLikePipePerLineBlock(lines: string[]): boolean {
  const trimmed = lines.map((l) => l.trim()).filter((l) => l.length > 0);
  if (trimmed.length < 6) return false;

  // Already standard GFM (a line with 2+ pipes and real cell text).
  const hasGfmRow = trimmed.some(
    (l) => GFM_ROW_RE.test(l) && (l.match(/\|/g) || []).length >= 2 && !/^[\s|:-]+$/.test(l),
  );
  if (hasGfmRow) return false;

  const pipeOnly = trimmed.filter((l) => PIPE_ONLY_RE.test(l)).length;
  return pipeOnly >= 3 && pipeOnly >= Math.floor(trimmed.length / 3);
}

function tokensFromPipePerLineBlock(lines: string[]): string[] {
  const tokens: string[] = [];
  let cellBuf: string[] = [];

  const flushCell = () => {
    const text = cellBuf.join(' ').replace(/\s+/g, ' ').trim();
    cellBuf = [];
    if (text) tokens.push(text);
  };

  for (const raw of lines) {
    const line = raw.trim();
    if (!line) continue;
    if (PIPE_ONLY_RE.test(line)) {
      flushCell();
      continue;
    }
    if (ALIGN_CELL_RE.test(line)) {
      flushCell();
      tokens.push(line.replace(/\s+/g, ''));
      continue;
    }
    cellBuf.push(line.replace(/^\*\*\s*/, '**').replace(/\s*\*\*$/, '**'));
  }
  flushCell();
  return tokens;
}

function rowsFromTokens(tokens: string[]): string[] | null {
  if (tokens.length < 4) return null;

  const alignStart = tokens.findIndex(isAlignToken);
  if (alignStart <= 0) return null;

  let alignEnd = alignStart;
  while (alignEnd < tokens.length && isAlignToken(tokens[alignEnd]!)) {
    alignEnd += 1;
  }

  const colCount = alignStart;
  const alignCount = alignEnd - alignStart;
  if (colCount < 1 || alignCount !== colCount) return null;

  const header = tokens.slice(0, colCount);
  const aligns = tokens.slice(alignStart, alignEnd);
  const bodyTokens = tokens.slice(alignEnd);
  if (bodyTokens.length < colCount) return null;
  if (bodyTokens.length % colCount !== 0) return null;

  const formatRow = (cells: string[]) => `| ${cells.join(' | ')} |`;
  const rows = [
    formatRow(header),
    formatRow(aligns),
  ];
  for (let i = 0; i < bodyTokens.length; i += colCount) {
    rows.push(formatRow(bodyTokens.slice(i, i + colCount)));
  }
  return rows;
}

/**
 * Rewrite pipe-per-line blocks in a markdown document to GFM pipe tables.
 * Leaves already-valid GFM tables and non-table prose untouched.
 */
export function normalizePipePerLineTables(markdown: string): string {
  if (!markdown || typeof markdown !== 'string') return markdown;
  if (!markdown.includes('|')) return markdown;

  const lines = markdown.replace(/\r\n/g, '\n').split('\n');
  const out: string[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i]!;
    if (!PIPE_ONLY_RE.test(line.trim()) && !line.trim().startsWith('|')) {
      out.push(line);
      i += 1;
      continue;
    }

    const start = i;
    while (i < lines.length) {
      const t = lines[i]!.trim();
      if (!t) {
        // Allow a single blank inside the block; stop on a second blank / prose.
        const next = lines[i + 1]?.trim() ?? '';
        if (
          next &&
          (PIPE_ONLY_RE.test(next) ||
            ALIGN_CELL_RE.test(next) ||
            next.startsWith('|') ||
            next.startsWith('**'))
        ) {
          i += 1;
          continue;
        }
        break;
      }
      // Stop at headings / hr / fences that clearly leave the table.
      if (/^#{1,6}\s/.test(t) || /^---+$/.test(t) || /^```/.test(t)) break;
      i += 1;
    }

    const blockLines = lines.slice(start, i);
    if (!looksLikePipePerLineBlock(blockLines)) {
      out.push(...blockLines);
      continue;
    }

    const tokens = tokensFromPipePerLineBlock(blockLines);
    const rows = rowsFromTokens(tokens);
    if (!rows) {
      out.push(...blockLines);
      continue;
    }

    if (out.length && out[out.length - 1]!.trim()) out.push('');
    out.push(...rows);
    if (i < lines.length && lines[i]!.trim()) out.push('');
  }

  return out.join('\n');
}
