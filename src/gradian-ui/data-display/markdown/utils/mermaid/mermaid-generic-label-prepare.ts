import { scanMermaidSourceLines } from './mermaid-registry';
import { quoteMermaidLabel } from './mermaid-label-quote';

const GANTT_DIRECTIVE_RE =
  /^(title|section|dateFormat|axisFormat|tickInterval|excludes|includes|todayMarker|weekday|weekend|inclusiveEndDates|topAxis)\b/i;

/** Known status tags that may appear first in gantt task metadata. */
const GANTT_TAGS = 'active|done|crit|milestone|vert';

/**
 * Match the metadata suffix of a gantt task line (from the separator colon).
 * Mermaid's lexer treats the first `:` as metadata start (`[^:\\n]+` then `:[^#\\n;]+`),
 * so colons inside the task title must be removed before render.
 */
const GANTT_METADATA_SUFFIX_RE = new RegExp(
  `\\s+:(?:(?:${GANTT_TAGS})\\s*,\\s*)*(?:after\\s+)?[^\\s,:]+(?:\\s*,\\s*.+)?$`,
  'i',
);

function stripLineComment(line: string): { code: string; comment: string } {
  const idx = line.indexOf('%%');
  if (idx < 0) return { code: line, comment: '' };
  return { code: line.slice(0, idx), comment: line.slice(idx) };
}

function detectGenericDiagramKind(diagram: string): 'pie' | 'timeline' | 'journey' | 'gantt' | null {
  for (const { trimmed, kind } of scanMermaidSourceLines(diagram)) {
    if (kind === 'skip') continue;
    if (/^pie\b/i.test(trimmed)) return 'pie';
    if (/^timeline\b/i.test(trimmed)) return 'timeline';
    if (/^journey\b/i.test(trimmed)) return 'journey';
    if (/^gantt\b/i.test(trimmed)) return 'gantt';
    return null;
  }
  return null;
}

/** Replace `:` in gantt task titles so Mermaid does not treat them as metadata. */
function sanitizeGanttTaskTitle(title: string): string {
  return title.replace(/:/g, ' - ').replace(/\s{2,}/g, ' ').trim();
}

function processGanttLine(line: string): string {
  const { code, comment } = stripLineComment(line);
  const trimmed = code.trim();
  if (!trimmed) return line;
  if (/^#{1,6}\s/.test(trimmed)) return line;
  if (/^---\s*$/.test(trimmed)) return line;
  if (/^config\s*:/i.test(trimmed)) return line;
  if (/^gantt\b/i.test(trimmed)) return line;

  const titleMatch = /^(\s*title\s+)(.+)$/i.exec(code);
  if (titleMatch) {
    return `${titleMatch[1]}${quoteMermaidLabel(titleMatch[2])}${comment}`;
  }

  if (GANTT_DIRECTIVE_RE.test(trimmed)) return line;

  const metaMatch = GANTT_METADATA_SUFFIX_RE.exec(code);
  if (!metaMatch || metaMatch.index == null) return line;

  const indent = code.slice(0, code.length - code.trimStart().length);
  const titleRaw = code.slice(indent.length, metaMatch.index).trim();
  const metaPart = code.slice(metaMatch.index);
  if (!titleRaw) return line;

  const safeTitle = sanitizeGanttTaskTitle(titleRaw);
  return `${indent}${quoteMermaidLabel(safeTitle)}${metaPart}${comment}`;
}

function processPieLine(line: string): string {
  const { code, comment } = stripLineComment(line);
  const trimmed = code.trim();
  if (!trimmed || /^pie\b/i.test(trimmed) || /^title\b/i.test(trimmed) || /^showData\b/i.test(trimmed)) {
    const titleMatch = /^(\s*title\s+)(.+)$/i.exec(code);
    if (titleMatch) return `${titleMatch[1]}${quoteMermaidLabel(titleMatch[2])}${comment}`;
    return line;
  }

  const match = /^(\s*)(.+?)(\s*:\s*-?\d[\d.]*)\s*$/i.exec(code);
  if (match) {
    return `${match[1]}${quoteMermaidLabel(match[2])}${match[3]}${comment}`;
  }
  return line;
}

function processTimelineLine(line: string): string {
  const { code, comment } = stripLineComment(line);
  const trimmed = code.trim();
  if (!trimmed) return line;
  if (/^(timeline|title|section)\b/i.test(trimmed)) {
    const titleMatch = /^(\s*title\s+)(.+)$/i.exec(code);
    if (titleMatch) return `${titleMatch[1]}${quoteMermaidLabel(titleMatch[2])}${comment}`;
    return line;
  }

  // timeline: 2002 : LinkedIn (IPO)
  const match = /^(\s*)(\S+)(\s*:\s*)(.+)$/i.exec(code);
  if (match) {
    return `${match[1]}${match[2]}${match[3]}${quoteMermaidLabel(match[4])}${comment}`;
  }
  return line;
}

function processJourneyLine(line: string): string {
  const { code, comment } = stripLineComment(line);
  const trimmed = code.trim();
  if (!trimmed) return line;
  if (/^(journey|title|section)\b/i.test(trimmed)) {
    const titleMatch = /^(\s*title\s+)(.+)$/i.exec(code);
    if (titleMatch) return `${titleMatch[1]}${quoteMermaidLabel(titleMatch[2])}${comment}`;
    return line;
  }

  // journey task line: Make tea (morning): 5: Me
  const match = /^(\s*)(.+?)(\s*:\s*\d[\d.]*\s*:\s*.+)$/i.exec(code);
  if (match) {
    return `${match[1]}${quoteMermaidLabel(match[2])}${match[3]}${comment}`;
  }
  return line;
}

export function isMermaidGenericLabelBody(diagram: string): boolean {
  return detectGenericDiagramKind(diagram) != null;
}

/** Auto-quote / sanitize labels for pie, timeline, journey, and gantt diagrams. */
export function preprocessMermaidGenericLabelSource(diagram: string): string {
  const kind = detectGenericDiagramKind(diagram);
  if (!kind) return diagram;

  const processLine =
    kind === 'gantt'
      ? processGanttLine
      : kind === 'pie'
        ? processPieLine
        : kind === 'timeline'
          ? processTimelineLine
          : processJourneyLine;

  return diagram.split(/\r?\n/).map(processLine).join('\n');
}
