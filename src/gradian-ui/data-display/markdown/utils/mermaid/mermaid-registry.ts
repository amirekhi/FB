/** Markdown fence languages that always route through the Mermaid pipeline. */
export const MERMAID_FENCE_LANGS = new Set(['mermaid', 'flowchart', 'graph']);

/**
 * Mermaid v11 diagram declaration keywords (first token on a line).
 * Longer / more specific keywords must appear before shorter prefixes (e.g. stateDiagram-v2 before stateDiagram).
 */
export const MERMAID_DIAGRAM_KEYWORDS = [
  'sequenceDiagram',
  'classDiagram',
  'stateDiagram-v2',
  'stateDiagram',
  'erDiagram',
  'journey',
  'gantt',
  'pie',
  'gitGraph',
  'mindmap',
  'timeline',
  'quadrantChart',
  'requirementDiagram',
  'sankey-beta',
  'packet-beta',
  'zenuml',
  'architecture-beta',
  'architecture',
  'block-beta',
  'block',
  'ishikawa-beta',
  'kanban',
  'treeView-beta',
  'treemap-beta',
  'treemap',
  'venn-beta',
  'wardley-beta',
  'xychart-beta',
  'radar-beta',
  'radar',
  'C4Context',
  'C4Container',
  'C4Component',
  'C4Dynamic',
  'C4Deployment',
] as const;

/** Case-insensitive line-start regex for non-flowchart Mermaid declarations. */
export const MERMAID_DECL_LINE_RE = new RegExp(
  `^(${MERMAID_DIAGRAM_KEYWORDS.join('|')})\\b`,
  'i',
);

export function stripBom(s: string): string {
  return s.replace(/^\uFEFF/, '');
}

/** Undo common HTML entities from CMS/rich-text storage so node labels and arrows parse. */
export function decodeCommonHtmlEntities(s: string): string {
  return s
    .replace(/&amp;/g, '&')
    .replace(/&nbsp;/gi, '\u00A0')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'");
}

export type MermaidScanLineKind = 'skip' | 'flowchart' | 'other' | 'unknown';

export interface MermaidScannedLine {
  trimmed: string;
  kind: MermaidScanLineKind;
}

/**
 * Scan meaningful lines in Mermaid source, skipping YAML frontmatter, comments, and headings.
 */
export function scanMermaidSourceLines(diagram: string): MermaidScannedLine[] {
  const text = stripBom(diagram ?? '');
  const rawLines = text.split(/\r?\n/);
  const result: MermaidScannedLine[] = [];
  let inFrontmatter = false;
  let frontmatterSeenOpen = false;

  for (const rawLine of rawLines) {
    const line = rawLine.replace(/%%.*$/, '').trim();
    if (!line) continue;

    if (inFrontmatter) {
      if (/^---\s*$/.test(line)) {
        inFrontmatter = false;
      }
      continue;
    }

    if (/^---\s*$/.test(line) && !frontmatterSeenOpen) {
      frontmatterSeenOpen = true;
      inFrontmatter = true;
      continue;
    }

    if (/^#{1,6}\s/.test(line)) {
      result.push({ trimmed: line, kind: 'skip' });
      continue;
    }

    if (/^(flowchart|graph)(\s|$)/i.test(line)) {
      result.push({ trimmed: line, kind: 'flowchart' });
      continue;
    }

    if (MERMAID_DECL_LINE_RE.test(line)) {
      result.push({ trimmed: line, kind: 'other' });
      continue;
    }

    result.push({ trimmed: line, kind: 'unknown' });
  }

  return result;
}

export function isMermaidFlowchartBody(diagram: string): boolean {
  for (const { kind } of scanMermaidSourceLines(diagram)) {
    if (kind === 'flowchart') return true;
    if (kind === 'other') return false;
  }
  return false;
}

export function isOtherMermaidDiagramBody(diagram: string): boolean {
  for (const { kind } of scanMermaidSourceLines(diagram)) {
    if (kind === 'other') return true;
    if (kind === 'flowchart') return false;
  }
  return false;
}

export function isMermaidFlowchartCodeBlock(language: string | undefined, diagram: string): boolean {
  const lang = (language ?? '').trim().toLowerCase();
  if (MERMAID_FENCE_LANGS.has(lang)) return true;
  return isMermaidFlowchartBody(diagram);
}

export function isMermaidDiagramCodeBlock(language: string | undefined, diagram: string): boolean {
  return isMermaidFlowchartCodeBlock(language, diagram) || isOtherMermaidDiagramBody(diagram);
}

export function shouldConvertMermaidFlowchartToGraph(diagram: string): boolean {
  return isMermaidFlowchartBody(diagram);
}

/** Regex source for md-to-pdf marked renderer (multiline, case-insensitive). */
export function buildMermaidDeclRegexSource(): string {
  return `^(${MERMAID_DIAGRAM_KEYWORDS.join('|')})\\b`;
}

/** Full multiline regex source used in PDF patch `isOtherMermaid` test. */
export function buildMermaidDeclMultilineRegexSource(): string {
  return `${buildMermaidDeclRegexSource()}im`;
}
