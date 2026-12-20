import { scanMermaidSourceLines } from './mermaid-registry';
import { quoteMermaidLabel, wrapMermaidQuotedLabel } from './mermaid-label-quote';

function stripLineComment(line: string): { code: string; comment: string } {
  const idx = line.indexOf('%%');
  if (idx < 0) return { code: line, comment: '' };
  return { code: line.slice(0, idx), comment: line.slice(idx) };
}

const AXIS_RANGE_SEPARATORS = [/\s+به\s+/u, /\s+to\s+/iu, /\s*→\s*/u, /\s*-->\s*/u, /\s+-\s+/u];

/**
 * Parse shorthand axis labels such as `پیچیدگی فنی (کم به زیاد)` or `(Low to High)`.
 * Mermaid quadrantChart requires `x-axis "low" --> "high"`, not a single free-text line.
 */
export function splitQuadrantAxisRange(text: string): { low: string; high: string } | null {
  const trimmed = text.trim();
  if (!trimmed) return null;

  const rangeMatch = /^(.*?)\s*\(([^)]+)\)\s*$/u.exec(trimmed);
  const inner = rangeMatch ? rangeMatch[2]!.trim() : trimmed;

  for (const sep of AXIS_RANGE_SEPARATORS) {
    const parts = inner.split(sep).map((p) => p.trim()).filter(Boolean);
    if (parts.length === 2) {
      return { low: parts[0]!, high: parts[1]! };
    }
  }

  return null;
}

function formatQuadrantAxisEndpoints(low: string, high: string): string {
  return `${wrapMermaidQuotedLabel(low)} --> ${wrapMermaidQuotedLabel(high)}`;
}

function processQuadrantLine(line: string): string {
  const { code, comment } = stripLineComment(line);
  const trimmed = code.trim();
  if (!trimmed) return line;

  let match = /^(\s*title\s+)(.+)$/i.exec(code);
  if (match) {
    return `${match[1]}${quoteMermaidLabel(match[2])}${comment}`;
  }

  match = /^(\s*(?:x|y)-axis\s+)(.+?)(\s+--+>\s+)(.+)$/i.exec(code);
  if (match) {
    return `${match[1]}${quoteMermaidLabel(match[2])}${match[3]}${quoteMermaidLabel(match[4])}${comment}`;
  }

  match = /^(\s*(?:x|y)-axis\s+)(.+)$/i.exec(code);
  if (match) {
    const range = splitQuadrantAxisRange(match[2]!);
    if (range) {
      return `${match[1]}${formatQuadrantAxisEndpoints(range.low, range.high)}${comment}`;
    }
    return `${match[1]}${quoteMermaidLabel(match[2]!)}${comment}`;
  }

  match = /^(\s*quadrant-[1-4]\s+)(.+)$/i.exec(code);
  if (match) {
    return `${match[1]}${quoteMermaidLabel(match[2])}${comment}`;
  }

  match = /^(\s*)(.+?)(\s*:\s*\[[\d\s.,]+\])\s*$/i.exec(code);
  if (
    match &&
    !/^quadrant-/i.test(trimmed) &&
    !/^(?:x|y)-axis\b/i.test(trimmed) &&
    !/^title\b/i.test(trimmed)
  ) {
    return `${match[1]}${quoteMermaidLabel(match[2])}${match[3]}${comment}`;
  }

  return line;
}

export function isMermaidQuadrantChartBody(diagram: string): boolean {
  for (const { trimmed, kind } of scanMermaidSourceLines(diagram)) {
    if (kind === 'skip') continue;
    return /^quadrantChart\b/i.test(trimmed);
  }
  return false;
}

/** Auto-quote quadrantChart labels that need double quotes for mermaid.js. */
export function preprocessMermaidQuadrantChartSource(diagram: string): string {
  return diagram.split(/\r?\n/).map(processQuadrantLine).join('\n');
}
