import { scanMermaidSourceLines } from './mermaid-registry';
import {
  quoteMermaidLabel,
  unquoteMermaidLabel,
  wrapMermaidQuotedLabel,
} from './mermaid-label-quote';

function stripLineComment(line: string): { code: string; comment: string } {
  const idx = line.indexOf('%%');
  if (idx < 0) return { code: line, comment: '' };
  return { code: line.slice(0, idx), comment: line.slice(idx) };
}

/** Longest-first so `((` / `{{` win over `(` / `{`. */
const SHAPE_WRAPPERS: ReadonlyArray<{ open: string; close: string }> = [
  { open: '((', close: '))' },
  { open: '{{', close: '}}' },
  { open: '(-', close: '-)' },
  { open: ')-', close: '-(' },
  { open: '(', close: ')' },
  { open: '[', close: ']' },
];

/**
 * Mindmap INITIAL lexer treats `(` / `[` / `{` as shape starts even inside quotes
 * (`[^\(\[\n\)\{\}]+` for NODE_ID). Replace ASCII parens in label text so
 * `"Label (p19)"` does not split into NODE_ID + NODE_DSTART.
 */
export function sanitizeMindmapLabelText(text: string): string {
  return text
    .replace(/&/g, ' and ')
    .replace(/\(/g, '（')
    .replace(/\)/g, '）')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

function matchShapedNode(
  rest: string,
): { id: string; open: string; descr: string; close: string } | null {
  let id = '';
  let afterId = rest;

  const idMatch = /^([A-Za-z_][\w-]*)/.exec(rest);
  if (idMatch) {
    const maybe = rest.slice(idMatch[0].length);
    if (SHAPE_WRAPPERS.some((w) => maybe.startsWith(w.open))) {
      id = idMatch[1]!;
      afterId = maybe;
    }
  }

  for (const { open, close } of SHAPE_WRAPPERS) {
    if (!afterId.startsWith(open) || !afterId.endsWith(close)) continue;
    if (afterId.length < open.length + close.length) continue;
    return {
      id,
      open,
      descr: afterId.slice(open.length, afterId.length - close.length),
      close,
    };
  }
  return null;
}

function processMindmapLine(line: string): string {
  const { code, comment } = stripLineComment(line);
  const trimmed = code.trim();
  if (!trimmed) return line;
  if (/^mindmap\b/i.test(trimmed)) return line;
  // ::icon(...) / :::class — leave alone (icon path uses its own lexer state)
  if (/^::/.test(trimmed)) return line;

  const indent = code.slice(0, code.length - code.trimStart().length);
  const shaped = matchShapedNode(trimmed);
  if (shaped) {
    const safeDescr = quoteMermaidLabel(sanitizeMindmapLabelText(unquoteMermaidLabel(shaped.descr)));
    return `${indent}${shaped.id}${shaped.open}${safeDescr}${shaped.close}${comment}`;
  }

  const rawLabel = unquoteMermaidLabel(trimmed);
  const safe = sanitizeMindmapLabelText(rawLabel);
  // Re-quote when spaces / fullwidth parens / former special chars remain.
  return `${indent}${wrapMermaidQuotedLabel(safe)}${comment}`;
}

export function isMermaidMindmapBody(diagram: string): boolean {
  for (const { trimmed, kind } of scanMermaidSourceLines(diagram)) {
    if (kind === 'skip') continue;
    return /^mindmap\b/i.test(trimmed);
  }
  return false;
}

/** Sanitize mindmap node labels so parentheses do not trigger shape tokens. */
export function preprocessMermaidMindmapSource(diagram: string): string {
  return diagram.split(/\r?\n/).map(processMindmapLine).join('\n');
}
