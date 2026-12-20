/**
 * CommonMark treats a single `\n` between text as a soft break (often a space), so AI/email
 * bodies that use "one newline per paragraph" collapse into one `<p>`. This normalizes those
 * boundaries to `\n\n` so each block becomes its own paragraph, without touching lists, tables,
 * blockquotes, or fenced code.
 */

function shouldJoinMarkdownLinesWithSingleNewline(prevLine: string, nextLine: string, inFence: boolean): boolean {
  if (inFence) return true;
  const p = prevLine.trim();
  const n = nextLine.trim();
  if (/^(?:[-*+]\s|\d{1,3}\.\s)/.test(p) && /^(?:[-*+]\s|\d{1,3}\.\s)/.test(n)) return true;
  if (p.startsWith('|') && n.startsWith('|')) return true;
  if (p.startsWith('>') && n.startsWith('>')) return true;
  return false;
}

export function normalizeMarkdownParagraphSeparators(md: string): string {
  if (!md || typeof md !== 'string') return md;
  const s = md.replace(/\r\n/g, '\n').replace(/\u2028|\u2029|\u0085/g, '\n');
  const lines = s.split('\n');
  if (lines.length <= 1) return s;

  let inFence = false;
  const outParts: string[] = [];

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]!;
    if (i > 0) {
      const prev = lines[i - 1]!;
      const prevBlank = !prev.trim();
      const curBlank = !line.trim();
      if (prevBlank || curBlank) {
        outParts.push('\n');
      } else if (shouldJoinMarkdownLinesWithSingleNewline(prev, line, inFence)) {
        outParts.push('\n');
      } else {
        outParts.push('\n\n');
      }
    }
    outParts.push(line);
    if (/^\s*```/.test(line)) {
      inFence = !inFence;
    }
  }

  return outParts.join('').replace(/\n{3,}/g, '\n\n');
}
