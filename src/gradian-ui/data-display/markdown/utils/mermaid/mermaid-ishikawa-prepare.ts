import { scanMermaidSourceLines } from './mermaid-registry';
import { quoteMermaidLabel, unquoteMermaidLabel } from './mermaid-label-quote';

/** Mermaid ishikawa wraps child labels at 15 chars; force wider visual lines via NBSP chunks. */
export const ISHIKAWA_LABEL_WRAP_CHARS = 44;

function stripLineComment(line: string): { code: string; comment: string } {
  const idx = line.indexOf('%%');
  if (idx < 0) return { code: line, comment: '' };
  return { code: line.slice(0, idx), comment: line.slice(idx) };
}

export function isMermaidIshikawaBody(diagram: string): boolean {
  for (const { trimmed, kind } of scanMermaidSourceLines(diagram)) {
    if (kind === 'skip') continue;
    return /^ishikawa(?:-beta)?\b/i.test(trimmed);
  }
  return false;
}

/**
 * Join words with NBSP into chunks of ~maxChars so Mermaid's wrapText(15) keeps
 * each chunk as one wide line (it never splits mid-word).
 */
export function widenIshikawaLabelForMermaidWrap(
  label: string,
  maxChars = ISHIKAWA_LABEL_WRAP_CHARS,
): string {
  const text = unquoteMermaidLabel(label).replace(/\u00A0/g, ' ').replace(/\s+/g, ' ').trim();
  if (!text) return text;

  const words = text.split(' ').filter(Boolean);
  if (words.length <= 1) return text;

  const chunks: string[] = [];
  let current: string[] = [];
  let len = 0;

  for (const word of words) {
    const add = current.length ? 1 + word.length : word.length;
    if (current.length && len + add > maxChars) {
      chunks.push(current.join('\u00A0'));
      current = [word];
      len = word.length;
    } else {
      current.push(word);
      len += add;
    }
  }
  if (current.length) chunks.push(current.join('\u00A0'));

  return chunks.join(' ');
}

function processIshikawaLine(line: string): string {
  const { code, comment } = stripLineComment(line);
  const trimmed = code.trim();
  if (!trimmed) return line;
  if (/^ishikawa(?:-beta)?\b/i.test(trimmed)) return line;
  if (/^---\s*$/.test(trimmed) || /^config\s*:/i.test(trimmed)) return line;

  const indent = code.slice(0, code.length - code.trimStart().length);
  const widened = widenIshikawaLabelForMermaidWrap(trimmed);
  if (!widened || widened === unquoteMermaidLabel(trimmed)) {
    // Still quote when needed so spaces / NBSP parse safely.
    if (/\s|\u00A0/.test(unquoteMermaidLabel(trimmed)) && !/^["']/.test(trimmed)) {
      return `${indent}${quoteMermaidLabel(unquoteMermaidLabel(trimmed))}${comment}`;
    }
    return line;
  }
  return `${indent}${quoteMermaidLabel(widened)}${comment}`;
}

/** Widen ishikawa cause labels so Mermaid does not wrap every ~15 characters. */
export function preprocessMermaidIshikawaSource(diagram: string): string {
  return diagram
    .replace(/\r\n/g, '\n')
    .split('\n')
    .map(processIshikawaLine)
    .join('\n');
}
