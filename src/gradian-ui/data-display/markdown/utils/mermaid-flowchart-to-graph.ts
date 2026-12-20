import type { GraphEdgeData, GraphLayout, GraphNodeData } from '@/domains/graph-designer/types';

import {
  decodeCommonHtmlEntities,
  isMermaidFlowchartBody,
  stripBom,
} from './mermaid/mermaid-registry';
import {
  quotedMermaidLabelHasUnescapedInnerQuotes,
  unquoteMermaidLabel,
  wrapMermaidQuotedLabel,
} from './mermaid/mermaid-label-quote';

// Re-export detection APIs for backward compatibility
export {
  isMermaidFlowchartBody,
  isOtherMermaidDiagramBody,
  isMermaidDiagramCodeBlock,
  isMermaidFlowchartCodeBlock,
  shouldConvertMermaidFlowchartToGraph,
} from './mermaid/mermaid-registry';

const MERMAID_LEAF_SCHEMA = 'markdown-mermaid';
const MERMAID_RELATION = 'mermaid-edge';

/** Mermaid node id (allows dotted ids such as `ADMN.DWObject`). */
const MERMAID_NODE_ID = '[A-Za-z_][\\w.]*';

/** Embedded GraphViewer height from node count (markdown on-screen preview). */
export function estimateMermaidGraphEmbedHeight(
  nodeCount: number,
  layout: GraphLayout = 'dagre',
): string {
  // Prefer a tall viewport for TD/TB flowcharts so Cytoscape fit() keeps labels readable.
  // PDF export clamps diagram hosts separately and is unaffected by this screen sizing.
  const isHorizontal = layout === 'dagre-lr';
  const perNode = isHorizontal ? 40 : 72;
  const base = isHorizontal ? 300 : 560;
  const maxPx = isHorizontal ? 760 : 1200;
  const px = Math.min(maxPx, Math.max(base, Math.ceil(nodeCount * perNode + (isHorizontal ? 140 : 220))));
  return `${px}px`;
}

type EdgeOp = '-->' | '---' | '-.->' | '==>' | '<-->';

export type MermaidFlowchartConvertOk = {
  ok: true;
  nodes: GraphNodeData[];
  edges: GraphEdgeData[];
  layout: GraphLayout;
};

export type MermaidFlowchartConvertFail = {
  ok: false;
  error: string;
};

export type MermaidFlowchartConvertResult = MermaidFlowchartConvertOk | MermaidFlowchartConvertFail;

/** TDs / TBs … — LLM often merges "TD" + "s" from the next English sentence. */
function normalizeDirectionToken(raw: string): string {
  const w = raw.trim();
  const m = /^(TD|TB|BT|LR|RL)(s+)$/i.exec(w);
  if (m) return m[1].toUpperCase();
  return w;
}

function tailLooksLikeMermaidSyntax(tail: string): boolean {
  if (!tail?.trim()) return false;
  if (/(?:-->|---|-\.->|==>|<-->|&|subgraph\s|\bend\b)/i.test(tail)) return true;
  if (/^\s*[A-Za-z_][\w.]*\s*[\[({<]/.test(tail)) return true;
  return false;
}

/** True when flowchart node inner text must be wrapped / re-normalized for mermaid.js. */
function mermaidNodeLabelNeedsQuoting(label: string): boolean {
  const t = label.trim();
  if (!t) return false;
  if (quotedMermaidLabelHasUnescapedInnerQuotes(t)) return true;
  if ((t.startsWith('"') && t.endsWith('"')) || (t.startsWith("'") && t.endsWith("'"))) {
    return false;
  }
  if (/\s/.test(t)) return true;
  if (/^\d/.test(t)) return true;
  if (/[():&#%]/.test(t)) return true;
  return false;
}

function quoteMermaidNodeLabel(label: string): string {
  if (!mermaidNodeLabelNeedsQuoting(label)) return label;
  return wrapMermaidQuotedLabel(label);
}

/** Shape delimiters from most specific to least — avoids partial `[` matches inside `[[`. */
const FLOWCHART_SHAPE_QUOTE_DELIMS: Array<{ open: string; close: string; openRe: string }> = [
  { open: '[[', close: ']]', openRe: '\\[\\[' },
  { open: '[(', close: ')]', openRe: '\\[\\(' },
  { open: '([', close: '])', openRe: '\\(\\[' },
  { open: '{{', close: '}}', openRe: '\\{\\{' },
  { open: '((', close: '))', openRe: '\\(\\(' },
  { open: '[', close: ']', openRe: '\\[(?!\\[|\\()' },
  { open: '{', close: '}', openRe: '\\{(?!\\{)' },
  { open: '(', close: ')', openRe: '\\((?!\\(|\\[)' },
];

function quoteFlowchartNodeLabelsInLine(line: string): string {
  const commentIdx = line.indexOf('%%');
  const code = commentIdx >= 0 ? line.slice(0, commentIdx) : line;
  const comment = commentIdx >= 0 ? line.slice(commentIdx) : '';
  const trimmed = code.trim();
  if (!trimmed) return line;
  if (/^(style|classDef|class|linkStyle|click)\b/i.test(trimmed)) return line;

  let out = code;
  for (const { close, openRe } of FLOWCHART_SHAPE_QUOTE_DELIMS) {
    const closeEsc = close.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const re = new RegExp(
      `(\\b${MERMAID_NODE_ID}\\s*${openRe}\\s*)([\\s\\S]*?)(\\s*${closeEsc})`,
      'g',
    );
    out = out.replace(re, (full, prefix: string, label: string, suffix: string) => {
      if (!mermaidNodeLabelNeedsQuoting(label)) return full;
      return `${prefix}${quoteMermaidNodeLabel(label)}${suffix}`;
    });
  }
  return out + comment;
}

function quoteFlowchartNodeLabels(lines: string[], headerIdx: number): string[] {
  return lines.map((line, i) => {
    if (i <= headerIdx) return line;
    const stripped = line.replace(/%%.*$/, '').trim();
    if (!stripped) return line;
    if (/^#{1,6}\s/.test(stripped)) return line;
    if (/^subgraph\b/i.test(stripped) || /^end\s*$/i.test(stripped)) return line;
    return quoteFlowchartNodeLabelsInLine(line);
  });
}

/** Edge labels with spaces/colons in `A -- label --> B` break dagre; pipe form is more reliable. */
function edgeLabelNeedsQuoting(label: string): boolean {
  const t = label.trim();
  if (!t) return false;
  if ((t.startsWith('"') && t.endsWith('"')) || (t.startsWith("'") && t.endsWith("'"))) return false;
  if (/\s/.test(t)) return true;
  if (/[:&#%|]/.test(t)) return true;
  if (/^\d/.test(t)) return true;
  if (/[^\u0000-\u00ff]/.test(t)) return true;
  return false;
}

function formatMermaidPipeEdgeLabel(label: string): string {
  const trimmed = label.trim();
  if (quotedMermaidLabelHasUnescapedInnerQuotes(trimmed)) {
    return wrapMermaidQuotedLabel(trimmed);
  }
  if (!edgeLabelNeedsQuoting(trimmed)) return trimmed;
  return wrapMermaidQuotedLabel(trimmed);
}

/** Convert text-style edge labels to pipe form for mermaid.js / dagre stability. */
function normalizeTextStyleEdgeLabelsInLine(line: string): string {
  const commentIdx = line.indexOf('%%');
  const code = commentIdx >= 0 ? line.slice(0, commentIdx) : line;
  const comment = commentIdx >= 0 ? line.slice(commentIdx) : '';
  const trimmed = code.trim();
  if (!trimmed) return line;
  if (/^(style|classDef|class|linkStyle|click)\b/i.test(trimmed)) return line;

  const hasSolidText = /\s--\s+/.test(code) && /\s-->/.test(code);
  const hasDottedText = /\s-\.\s+/.test(code) && /\s\.->/.test(code);
  const hasThickText = /\s==\s+/.test(code) && /==>/.test(code);
  if (!hasSolidText && !hasDottedText && !hasThickText) return line;

  let normalized = code;
  // `A -- label --> B`
  normalized = normalized.replace(
    /\s+--\s+((?:[^-]|-(?!>))+?)\s+-->/g,
    (_match, label: string) => ` -->|${formatMermaidPipeEdgeLabel(label)}|`,
  );
  // `A -. label .-> B` (Mermaid dotted text link; not contiguous `-.->`)
  normalized = normalized.replace(
    /\s+-\.\s+((?:[^.|]|\.(?!->))+?)\s+\.->/g,
    (_match, label: string) => ` -.->|${formatMermaidPipeEdgeLabel(label)}|`,
  );
  // `A == label ==> B`
  normalized = normalized.replace(
    /\s+==\s+((?:[^=]|=(?!>))+?)\s+==>/g,
    (_match, label: string) => ` ==>|${formatMermaidPipeEdgeLabel(label)}|`,
  );
  return normalized + comment;
}

/** Quote `A -->|label|` pipe labels when they contain spaces or non-Latin1 text. */
function quotePipeEdgeLabelsInLine(line: string): string {
  const commentIdx = line.indexOf('%%');
  const code = commentIdx >= 0 ? line.slice(0, commentIdx) : line;
  const comment = commentIdx >= 0 ? line.slice(commentIdx) : '';
  const trimmed = code.trim();
  if (!trimmed) return line;
  if (/^(style|classDef|class|linkStyle|click)\b/i.test(trimmed)) return line;

  const normalized = code.replace(
    /((?:-->|---|-\.->|==>|<-->))\|([^|]+)\|/g,
    (_match, op: string, label: string) => `${op}|${formatMermaidPipeEdgeLabel(label)}|`,
  );
  return normalized + comment;
}

function quotePipeEdgeLabels(lines: string[], headerIdx: number): string[] {
  return lines.map((line, i) => {
    if (i <= headerIdx) return line;
    const stripped = line.replace(/%%.*$/, '').trim();
    if (!stripped) return line;
    if (/^#{1,6}\s/.test(stripped)) return line;
    if (/^subgraph\b/i.test(stripped) || /^end\s*$/i.test(stripped)) return line;
    return quotePipeEdgeLabelsInLine(line);
  });
}

function normalizeTextStyleEdgeLabels(lines: string[], headerIdx: number): string[] {
  return lines.map((line, i) => {
    if (i <= headerIdx) return line;
    const stripped = line.replace(/%%.*$/, '').trim();
    if (!stripped) return line;
    if (/^#{1,6}\s/.test(stripped)) return line;
    if (/^subgraph\b/i.test(stripped) || /^end\s*$/i.test(stripped)) return line;
    return normalizeTextStyleEdgeLabelsInLine(line);
  });
}

/**
 * Fixes common LLM corruption before parse or Mermaid SVG fallback:
 * - `flowchart TDs prose…` → `flowchart TD` (drops merged prose when it is not Mermaid syntax)
 * - `flowchart TDs A-->B` → `flowchart TD A-->B`
 * - Markdown table rows (`| a | b |`) → `%% | a | b |` so our line parser and Mermaid ignore them
 */
export function preprocessMermaidFlowchartSource(diagram: string): string {
  const text = decodeCommonHtmlEntities(stripBom(diagram ?? ''));
  const lines = text.split(/\r?\n/);
  let headerIdx = -1;
  for (let i = 0; i < lines.length; i++) {
    const t = lines[i].replace(/%%.*$/, '').trim();
    if (!t) continue;
    if (/^#{1,6}\s/.test(t)) continue;
    if (/^(flowchart|graph)\b/i.test(t)) {
      headerIdx = i;
      break;
    }
  }
  if (headerIdx < 0) return text;

  const rawHeader = lines[headerIdx];
  const indent = rawHeader.match(/^\s*/)?.[0] ?? '';
  let line = rawHeader.replace(/%%.*$/, '').trim();

  line = line.replace(
    /^(flowchart|graph)(\s+)(TD|TB|BT|LR|RL)(s*)(\s*)([\s\S]*)$/i,
    (full, g1: string, g2: string, dir: string, extraS: string, _ws: string, tail: string) => {
      const tailTrim = (tail || '').trim();
      if (extraS && tailTrim && !tailLooksLikeMermaidSyntax(tailTrim)) {
        return `${g1}${g2}${dir}`;
      }
      if (extraS) {
        return `${g1}${g2}${dir}${tail ? (/\s/.test(tail[0] ?? '') ? '' : ' ') + tail : ''}`;
      }
      return full.trim();
    },
  );

  lines[headerIdx] = `${indent}${line.trim()}`;

  for (let i = headerIdx + 1; i < lines.length; i++) {
    const raw = lines[i];
    const t = raw.trim();
    if (t.startsWith('|')) {
      const pipes = (t.match(/\|/g) || []).length;
      if (pipes >= 2) {
        const ind = raw.match(/^\s*/)?.[0] ?? '';
        lines[i] = `${ind}%% ${t}`;
      }
    }
  }

  const bridged = bridgeIndentedOrphanBranches(lines, headerIdx);
  const quoted = quoteFlowchartNodeLabels(bridged, headerIdx);
  const pipeQuoted = quotePipeEdgeLabels(quoted, headerIdx);
  return normalizeTextStyleEdgeLabels(pipeQuoted, headerIdx).join('\n');
}

/**
 * LLMs often indent a continuation branch without an explicit edge from the prior step
 * (e.g. `Schedule_Task --> …` then indented `Trigger_Job{…}`). Bridge with `A --> B`.
 */
function bridgeIndentedOrphanBranches(lines: string[], headerIdx: number): string[] {
  const out = [...lines];
  let prevIndent = 0;
  let prevAnchor: string | null = null;

  for (let i = headerIdx + 1; i < out.length; i++) {
    const raw = out[i];
    const stripped = raw.replace(/%%.*$/, '').trim();
    if (!stripped) continue;
    if (/^#{1,6}\s/.test(stripped)) continue;
    if (/^subgraph\b/i.test(stripped) || /^end\s*$/i.test(stripped)) continue;

    const indent = raw.match(/^\s*/)?.[0].length ?? 0;
    const leading = parseLeadingNodeIdFromStatement(stripped);

    if (prevAnchor && leading && indent > prevIndent && leading !== prevAnchor) {
      const alreadyLinked = out.some((l) => {
        const t = l.replace(/%%.*$/, '').trim();
        return (
          new RegExp(`\\b${prevAnchor}\\b\\s*(?:-->|---|-\\.->|==>|<-->)`).test(t) &&
          new RegExp(`\\b${leading}\\b`).test(t)
        );
      });
      if (!alreadyLinked) {
        const bridgeIndent = raw.match(/^\s*/)?.[0] ?? '';
        out.splice(i, 0, `${bridgeIndent}${prevAnchor} --> ${leading}`);
        i += 1;
      }
    }

    const trailing = parseTrailingNodeIdFromStatement(stripped);
    if (trailing) {
      prevAnchor = trailing;
      prevIndent = indent;
    }
  }

  return out;
}

function parseTrailingNodeIdFromStatement(stmt: string): string | null {
  const chain = parseEdgeChain(stmt);
  if (chain && chain.nodeExprs.length > 0) {
    const last = chain.nodeExprs[chain.nodeExprs.length - 1];
    return parseMermaidNodeExpression(last)?.id ?? null;
  }
  return parseMermaidNodeExpression(stmt)?.id ?? null;
}

function parseLeadingNodeIdFromStatement(stmt: string): string | null {
  const chain = parseEdgeChain(stmt);
  if (chain && chain.nodeExprs.length > 0) {
    return parseMermaidNodeExpression(chain.nodeExprs[0])?.id ?? null;
  }
  return parseMermaidNodeExpression(stmt)?.id ?? null;
}

function layoutFromDirection(dir: string): GraphLayout {
  const d = dir.trim().toUpperCase();
  if (d === 'LR' || d === 'RL') return 'dagre-lr';
  return 'dagre';
}

function parseFlowchartHeader(line: string): GraphLayout {
  const m = /^(?:flowchart|graph)\s+(\S+)/i.exec(line.trim());
  if (m?.[1]) return layoutFromDirection(normalizeDirectionToken(m[1]));
  return 'dagre';
}

interface ParsedNode {
  id: string;
  title: string;
  shape?: string;
}

/** Cytoscape shapes via graph-shape-utils (`circle`, `round-rectangle`, `diamond`, …). */
const MERMAID_SHAPE_DELIMITERS: Array<{ open: string; close: string; shape: string }> = [
  { open: '[[', close: ']]', shape: 'cut-rectangle' },
  { open: '[(', close: ')]', shape: 'barrel' },
  { open: '([', close: '])', shape: 'circle' },
  { open: '{{', close: '}}', shape: 'hexagon' },
  { open: '((', close: '))', shape: 'circle' },
  { open: '[/', close: '/]', shape: 'rhomboid' },
  { open: '[\\', close: '\\]', shape: 'cut-rectangle' },
  { open: '[/', close: '\\]', shape: 'cut-rectangle' },
  { open: '[\\', close: '/]', shape: 'cut-rectangle' },
  { open: '{', close: '}', shape: 'diamond' },
  { open: '(', close: ')', shape: 'round-rectangle' },
  { open: '[', close: ']', shape: 'round-rectangle' },
];

function cleanInnerLabel(raw: string): string {
  let s = raw.replace(/<br\s*\/?>/gi, '\n').replace(/\s+/g, ' ').trim();
  const quotePairs: Array<[string, string]> = [
    ['"', '"'],
    ["'", "'"],
    ['\u201c', '\u201d'],
    ['\u2018', '\u2019'],
  ];
  for (const [open, close] of quotePairs) {
    if (s.startsWith(open) && s.endsWith(close)) {
      s = s.slice(open.length, -close.length);
      break;
    }
  }
  return s
    .replace(/\\"/g, '"')
    .replace(/\\'/g, "'")
    .replace(/\\\\/g, '\\')
    .replace(/#quot;/gi, '"');
}

/** Extract label between shape delimiters, respecting nested brackets and quoted strings. */
function extractDelimitedLabel(source: string, openLen: number, close: string): string | null {
  let depth = 0;
  let quote: string | null = null;
  for (let i = openLen; i < source.length; i++) {
    const ch = source[i];
    const prev = i > 0 ? source[i - 1] : '';
    if (quote) {
      if (ch === quote && prev !== '\\') quote = null;
      continue;
    }
    if (ch === '"' || ch === "'") {
      quote = ch;
      continue;
    }
    if (ch === '[' || ch === '{' || ch === '(') {
      depth += 1;
      continue;
    }
    if (ch === ']' || ch === '}' || ch === ')') {
      if (depth > 0) {
        depth -= 1;
        continue;
      }
    }
    if (depth === 0 && source.startsWith(close, i)) {
      return source.slice(openLen, i);
    }
  }
  return null;
}

function parseMermaidShapedNode(trimmed: string): ParsedNode | null {
  const idMatch = new RegExp(`^(${MERMAID_NODE_ID})\\s*(.+)$`, 'i').exec(trimmed);
  if (!idMatch) return null;
  const id = idMatch[1];
  const suffix = idMatch[2].trim();
  if (!suffix) return null;

  for (const { open, close, shape } of MERMAID_SHAPE_DELIMITERS) {
    if (!suffix.startsWith(open)) continue;
    const labelRaw = extractDelimitedLabel(suffix, open.length, close);
    if (labelRaw == null) continue;
    const rest = suffix.slice(open.length + labelRaw.length + close.length).trim();
    if (rest) continue;
    const title = cleanInnerLabel(labelRaw) || id;
    return { id, title, shape };
  }
  return null;
}

export function parseMermaidNodeExpression(expr: string): ParsedNode | null {
  const trimmed = expr.trim();
  if (!trimmed) return null;
  // `end` is case-sensitive in Mermaid (subgraph close only); do not block node ids like `End`.
  if (/^(subgraph|flowchart|graph)\b/i.test(trimmed) || /^end\b/.test(trimmed)) return null;

  const shaped = parseMermaidShapedNode(trimmed);
  if (shaped) return shaped;

  const bare = new RegExp(`^\\s*(${MERMAID_NODE_ID})\\s*$`, 'i').exec(trimmed);
  if (bare) {
    const id = bare[1];
    return { id, title: id };
  }

  return null;
}

function findFirstEdgeOp(s: string): { index: number; op: EdgeOp; matchLen: number } | null {
  type Hit = { index: number; op: EdgeOp; matchLen: number };
  const candidates: Hit[] = [];
  const search: Array<{ op: EdgeOp }> = [
    { op: '-.->' },
    { op: '<-->' },
    { op: '-->' },
    { op: '==>' },
    { op: '---' },
  ];
  for (const { op } of search) {
    const idx = s.indexOf(op);
    if (idx >= 0) candidates.push({ index: idx, op, matchLen: op.length });
  }
  // Text-labeled dotted links: `A -. label .-> B` close with `.->` (not contiguous `-.->`).
  const dottedTextRe = /-\.\s+[\s\S]+?\s+\.->/g;
  let dm: RegExpExecArray | null;
  while ((dm = dottedTextRe.exec(s)) !== null) {
    const closeIdx = dm.index + dm[0].length - 3;
    candidates.push({ index: closeIdx, op: '-.->', matchLen: 3 });
  }
  if (candidates.length === 0) return null;
  candidates.sort((a, b) => a.index - b.index || b.matchLen - a.matchLen);
  return candidates[0] ?? null;
}

/** Mermaid text links: `A -- L --> B`, `A -. L .-> B`, `A == L ==> B` (vs pipe `A -->|L| B`). */
function splitTextLabeledLinkLeft(left: string, edgeOp: EdgeOp): { nodeExpr: string; label: string } | null {
  let m: RegExpExecArray | null = null;
  if (edgeOp === '-->') {
    m = /^([\s\S]+?)\s+--\s+([\s\S]+?)\s*$/.exec(left.trim());
  } else if (edgeOp === '-.->') {
    m = /^([\s\S]+?)\s+-\.\s+([\s\S]+?)\s*$/.exec(left.trim());
  } else if (edgeOp === '==>') {
    m = /^([\s\S]+?)\s+==\s+([\s\S]+?)\s*$/.exec(left.trim());
  }
  if (!m) return null;
  const nodeExpr = m[1].trim();
  const label = unquoteMermaidLabel(m[2].trim());
  if (!nodeExpr || !label) return null;
  if (/(?:-->|---|-\.->|==>|<-->|\.->)/.test(nodeExpr)) return null;
  return { nodeExpr, label };
}

/**
 * Split on top-level `&` (Mermaid parallel links). Ignores `&` inside `[]`, `{}`, `()`.
 * `A[Analysis & URS] & B` → `['A[Analysis & URS]', 'B']`
 */
function splitTopLevelAmpersand(s: string): string[] {
  const parts: string[] = [];
  let current = '';
  let depth = 0;
  let quote: string | null = null;
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    const prev = i > 0 ? s[i - 1] : '';
    if (quote) {
      current += ch;
      if (ch === quote && prev !== '\\') quote = null;
      continue;
    }
    if (ch === '"' || ch === "'") {
      quote = ch;
      current += ch;
      continue;
    }
    if (ch === '&' && depth === 0) {
      const t = current.trim();
      if (t) parts.push(t);
      current = '';
      continue;
    }
    current += ch;
    if (ch === '[' || ch === '{' || ch === '(') depth += 1;
    else if (ch === ']' || ch === '}' || ch === ')') depth = Math.max(0, depth - 1);
  }
  const t = current.trim();
  if (t) parts.push(t);
  return parts.length > 0 ? parts : [s.trim()];
}

/** Left side of an edge, splitting `A & B -- label` on node ids only. */
function splitLeftForAmpersand(leftRaw: string, edgeOp: EdgeOp): string[] {
  const patterns: Array<{ op: EdgeOp; re: RegExp; join: (n: string, label: string) => string }> = [
    { op: '-->', re: /^([\s\S]+?)\s+--\s+([\s\S]+?)\s*$/, join: (n, label) => `${n} -- ${label} ` },
    { op: '-.->', re: /^([\s\S]+?)\s+-\.\s+([\s\S]+?)\s*$/, join: (n, label) => `${n} -. ${label} ` },
    { op: '==>', re: /^([\s\S]+?)\s+==\s+([\s\S]+?)\s*$/, join: (n, label) => `${n} == ${label} ` },
  ];
  for (const { op, re, join } of patterns) {
    if (edgeOp !== op) continue;
    const textLink = re.exec(leftRaw);
    if (!textLink) continue;
    const nodeParts = splitTopLevelAmpersand(textLink[1].trim());
    if (nodeParts.length > 1) {
      const labelPart = textLink[2].trim();
      return nodeParts.map((n) => join(n, labelPart));
    }
  }
  return splitTopLevelAmpersand(leftRaw);
}

/**
 * Expands Mermaid `&` parallel links into individual edge statements.
 * `D & E & F --> G[x]` → three statements; `A --> B & C` → two statements.
 */
function expandAmpersandStatement(stmt: string): string[] {
  const trimmed = stmt.trim();
  if (!trimmed.includes('&')) return [trimmed];

  const hit = findFirstEdgeOp(trimmed);
  if (!hit) return [trimmed];

  let after = trimmed.slice(hit.index + hit.matchLen);
  let labelSuffix = '';
  const lbl = after.match(/^\s*\|([^|]*)\|/);
  if (lbl) {
    labelSuffix = lbl[0];
    after = after.slice(lbl[0].length);
  }

  const leftRaw = trimmed.slice(0, hit.index).trim();
  const rightRaw = after.trim();
  const leftParts = splitLeftForAmpersand(leftRaw, hit.op);
  const rightParts = splitTopLevelAmpersand(rightRaw);

  if (leftParts.length === 1 && rightParts.length === 1) return [trimmed];

  const expanded: string[] = [];
  const arrowToken = hit.matchLen === 3 && hit.op === '-.->' ? '.->' : hit.op;
  for (const left of leftParts) {
    for (const right of rightParts) {
      expanded.push(`${left} ${arrowToken}${labelSuffix} ${right}`.replace(/\s+/g, ' ').trim());
    }
  }
  return expanded;
}

function parseEdgeChain(stmt: string): { nodeExprs: string[]; ops: EdgeOp[]; labels: (string | undefined)[] } | null {
  const nodeExprs: string[] = [];
  const ops: EdgeOp[] = [];
  const labels: (string | undefined)[] = [];
  let remaining = stmt.trim();
  while (remaining) {
    const hit = findFirstEdgeOp(remaining);
    if (!hit) {
      nodeExprs.push(remaining);
      break;
    }
    const leftRaw = remaining.slice(0, hit.index).trim();
    if (!leftRaw) return null;
    let after = remaining.slice(hit.index + hit.matchLen);
    let label: string | undefined;
    let nodeExpr = leftRaw;
    const lbl = after.match(/^\s*\|([^|]*)\|/);
    if (lbl) {
      const t = unquoteMermaidLabel(lbl[1]);
      label = t === '' ? undefined : t;
      after = after.slice(lbl[0].length);
    } else {
      const textLink = splitTextLabeledLinkLeft(leftRaw, hit.op);
      if (textLink) {
        nodeExpr = textLink.nodeExpr;
        label = textLink.label;
      }
    }
    nodeExprs.push(nodeExpr);
    ops.push(hit.op);
    labels.push(label);
    remaining = after.trim();
  }
  if (ops.length > 0 && nodeExprs.length !== ops.length + 1) return null;
  return { nodeExprs, ops, labels };
}

function makeEdge(
  sourceId: string,
  targetId: string,
  idx: number,
  op: EdgeOp,
  label: string | undefined,
): GraphEdgeData {
  const id = `mmd_e_${sourceId}_${targetId}_${idx}`;
  const undirected = op === '---' || op === '<-->';
  return {
    id,
    source: sourceId,
    target: targetId,
    sourceSchema: MERMAID_LEAF_SCHEMA,
    sourceId,
    targetSchema: MERMAID_LEAF_SCHEMA,
    targetId,
    relationTypeId: MERMAID_RELATION,
    optional: op === '-.->',
    payload: {
      ...(label ? { label } : {}),
      ...(undirected ? { undirected: true } : {}),
    },
  };
}

function parseSubgraphOpen(
  rest: string,
  usedIds: Set<string>,
  syntheticIdx: { n: number },
): { compoundId: string; title: string } | null {
  const t = rest.trim();
  if (!t) return null;
  const bracketed = /^(\w+)\s*\[([\s\S]*)\]\s*$/i.exec(t);
  if (bracketed) {
    let id = bracketed[1];
    const title = cleanInnerLabel(bracketed[2]) || id;
    if (usedIds.has(id)) id = `__sg_${id}`;
    return { compoundId: id, title };
  }
  const single = /^(\w+)\s*$/i.exec(t);
  if (single) {
    const id = single[1];
    return { compoundId: usedIds.has(id) ? `__sg_${id}` : id, title: id };
  }
  syntheticIdx.n += 1;
  return { compoundId: `sg_${syntheticIdx.n}`, title: t };
}

function leafNode(parsed: ParsedNode, parentId: string | null): GraphNodeData {
  const entityTypeEntry = {
    id: parsed.id,
    label: parsed.id,
    ...(parsed.shape ? { shape: parsed.shape } : {}),
  };
  return {
    id: parsed.id,
    schemaId: MERMAID_LEAF_SCHEMA,
    /** Inner bracket/stadium text — shown as the main node label in GraphViewer. */
    title: parsed.title,
    incomplete: false,
    parentId: parentId ?? undefined,
    payload: {
      ...(parsed.shape ? { shape: parsed.shape } : {}),
      /** Node id on the top badge; body uses `title` (Mermaid inner label). */
      entityType: [entityTypeEntry],
    },
  };
}

function mergeMermaidNodePayload(
  existingPayload: Record<string, unknown>,
  incomingPayload: Record<string, unknown>,
): Record<string, unknown> {
  const merged = { ...existingPayload, ...incomingPayload };
  const shape =
    (typeof incomingPayload.shape === 'string' && incomingPayload.shape.trim()
      ? incomingPayload.shape
      : undefined) ??
    (typeof existingPayload.shape === 'string' && existingPayload.shape.trim()
      ? existingPayload.shape
      : undefined);
  if (shape) merged.shape = shape;

  const incomingEt = Array.isArray(incomingPayload.entityType) ? incomingPayload.entityType[0] : null;
  const existingEt = Array.isArray(existingPayload.entityType) ? existingPayload.entityType[0] : null;
  if (incomingEt && typeof incomingEt === 'object') {
    const etShape =
      (typeof (incomingEt as { shape?: unknown }).shape === 'string'
        ? (incomingEt as { shape: string }).shape
        : undefined) ??
      (typeof (existingEt as { shape?: unknown } | undefined)?.shape === 'string'
        ? (existingEt as { shape: string }).shape
        : undefined) ??
      shape;
    merged.entityType = [
      {
        ...(typeof existingEt === 'object' && existingEt ? existingEt : {}),
        ...incomingEt,
        ...(etShape ? { shape: etShape } : {}),
      },
    ];
  } else if (existingEt && shape) {
    merged.entityType = [
      {
        ...(typeof existingEt === 'object' ? existingEt : {}),
        shape,
      },
    ];
  }
  return merged;
}

function compoundNode(id: string, title: string, parentId: string | null): GraphNodeData {
  return {
    id,
    schemaId: 'parent',
    graphNodeType: 'compound',
    title,
    incomplete: false,
    parentId: parentId ?? undefined,
  };
}

type MermaidStyleProps = Record<string, string>;

/** `fill:#f96,stroke:#333` pairs from Mermaid `style` / `classDef` lines. */
function parseMermaidStyleProps(raw: string): MermaidStyleProps {
  const props: MermaidStyleProps = {};
  for (const part of raw.split(',')) {
    const m = /^\s*([A-Za-z-]+)\s*:\s*(.+?)\s*$/.exec(part);
    if (m) props[m[1].toLowerCase()] = m[2].trim();
  }
  return props;
}

function mergeMermaidStyleIntoNode(node: GraphNodeData, props: MermaidStyleProps): void {
  const payload = { ...(node.payload ?? {}) } as Record<string, unknown>;
  if (props.fill) payload.mermaidFill = props.fill;
  if (props.stroke) payload.mermaidStroke = props.stroke;
  if (props.color) payload.mermaidColor = props.color;
  node.payload = payload;
}

/**
 * Converts a Mermaid `flowchart` / `graph` source string into graph-designer node/edge rows.
 * On structural failure returns `{ ok: false, error }` (caller may fall back to SVG Mermaid).
 */
export function convertMermaidFlowchartToGraph(diagram: string): MermaidFlowchartConvertResult {
  const raw = preprocessMermaidFlowchartSource(diagram.replace(/\n$/, '').trim());
  if (!raw) return { ok: false, error: 'Empty diagram' };
  if (!isMermaidFlowchartBody(raw)) return { ok: false, error: 'Not a flowchart or graph diagram' };

  const nodes: GraphNodeData[] = [];
  const edges: GraphEdgeData[] = [];
  const usedIds = new Set<string>();
  const subgraphStack: Array<{ compoundId: string }> = [];
  const classDefs = new Map<string, MermaidStyleProps>();
  const pendingNodeStyles = new Map<string, MermaidStyleProps>();
  let edgeCounter = 0;
  const syntheticSubIdx = { n: 0 };

  const applyNodeStyle = (nodeId: string, props: MermaidStyleProps) => {
    if (!nodeId || Object.keys(props).length === 0) return;
    const existing = nodes.find((x) => x.id === nodeId);
    if (existing) {
      mergeMermaidStyleIntoNode(existing, props);
      return;
    }
    pendingNodeStyles.set(nodeId, { ...(pendingNodeStyles.get(nodeId) ?? {}), ...props });
  };

  const flushPendingStyles = (node: GraphNodeData) => {
    const pending = pendingNodeStyles.get(node.id);
    if (!pending) return;
    mergeMermaidStyleIntoNode(node, pending);
    pendingNodeStyles.delete(node.id);
  };

  const registerCompound = (n: GraphNodeData) => {
    nodes.push(n);
    usedIds.add(n.id);
  };

  const registerLeaf = (n: GraphNodeData): MermaidFlowchartConvertFail | null => {
    const existing = nodes.find((x) => x.id === n.id);
    if (existing) {
      if (existing.graphNodeType === 'compound') {
        return { ok: false, error: `Node id conflicts with subgraph: ${n.id}` };
      }
      // Mermaid allows the same node to be referenced from multiple subgraphs / outside.
      // Keep the first parent when set; adopt a subgraph parent when the node was only
      // introduced via an edge outside a subgraph (parentId unset).
      const existingParent = existing.parentId ?? null;
      const nextParent = n.parentId ?? null;
      if (existingParent == null && nextParent != null) {
        existing.parentId = nextParent;
      }
      if (n.title && existing.title !== n.title) {
        const existingIsIdOnly = !existing.title || existing.title === existing.id;
        const newIsDescriptive = n.title !== n.id;
        if (existingIsIdOnly && newIsDescriptive) {
          existing.title = n.title;
        } else if (n.title.length > (existing.title?.length ?? 0)) {
          existing.title = n.title;
        }
      }
      if (n.payload && Object.keys(n.payload).length) {
        existing.payload = mergeMermaidNodePayload(
          (existing.payload ?? {}) as Record<string, unknown>,
          n.payload as Record<string, unknown>,
        );
      }
      return null;
    }
    nodes.push(n);
    usedIds.add(n.id);
    flushPendingStyles(n);
    return null;
  };

  const ensureParsed = (parsed: ParsedNode | null, parentId: string | null): MermaidFlowchartConvertFail | null => {
    if (!parsed) return { ok: false, error: 'Invalid node expression' };
    const existing = nodes.find((x) => x.id === parsed.id);
    if (existing?.graphNodeType === 'compound') {
      return { ok: false, error: `Node id reserved by subgraph: ${parsed.id}` };
    }
    return registerLeaf(leafNode(parsed, parentId));
  };

  const lines = raw.split(/\r?\n/);
  let layout: GraphLayout = 'dagre';
  let headerSeen = false;

  for (const rawLine of lines) {
    const line = rawLine.replace(/%%.*$/, '').trim();
    if (!line) continue;

    if (!headerSeen) {
      if (/^(flowchart|graph)\b/i.test(line)) {
        layout = parseFlowchartHeader(line);
        headerSeen = true;
      }
      continue;
    }

    if (/^#{1,6}\s/.test(line)) continue;
    if (/^-{3,}\s*$/.test(line)) continue;
    if (line.length > 180 && !/(?:-->|---|-\.->|==>|<-->|\[[^\n]+\]|\{[^}\n]+\}|subgraph\b|\bend\b)/i.test(line)) {
      continue;
    }

    const parentForChildren = subgraphStack.length ? subgraphStack[subgraphStack.length - 1].compoundId : null;

    if (/^subgraph\b/i.test(line)) {
      const rest = line.replace(/^subgraph\b/i, '').trim();
      const parsed = parseSubgraphOpen(rest, usedIds, syntheticSubIdx);
      if (!parsed) return { ok: false, error: 'Invalid subgraph declaration' };
      registerCompound(compoundNode(parsed.compoundId, parsed.title, parentForChildren));
      subgraphStack.push({ compoundId: parsed.compoundId });
      continue;
    }

    if (/^end\s*$/.test(line)) {
      if (subgraphStack.length === 0) return { ok: false, error: 'Unexpected end (no open subgraph)' };
      subgraphStack.pop();
      continue;
    }

    const styleLine = /^style\s+(\S+)\s+(.+)$/i.exec(line);
    if (styleLine) {
      applyNodeStyle(styleLine[1], parseMermaidStyleProps(styleLine[2]));
      continue;
    }

    const classDefLine = /^classDef\s+(\S+)\s+(.+)$/i.exec(line);
    if (classDefLine) {
      classDefs.set(classDefLine[1], parseMermaidStyleProps(classDefLine[2]));
      continue;
    }

    const classLine = /^class\s+(.+?)\s+(\S+)\s*$/i.exec(line);
    if (classLine) {
      const props = classDefs.get(classLine[2]);
      if (props) {
        for (const id of classLine[1].split(',').map((s) => s.trim()).filter(Boolean)) {
          applyNodeStyle(id, props);
        }
      }
      continue;
    }

    if (/^(linkStyle|click)\b/i.test(line)) continue;

    const parts = line.split(';').map((p) => p.trim()).filter(Boolean);
    for (const stmt of parts) {
      const expandedStmts = expandAmpersandStatement(stmt);
      for (const expanded of expandedStmts) {
        const chain = parseEdgeChain(expanded);
        if (chain && chain.ops.length > 0) {
          const parsedNodes: ParsedNode[] = [];
          for (const ex of chain.nodeExprs) {
            const p = parseMermaidNodeExpression(ex);
            if (!p) return { ok: false, error: `Could not parse node: ${ex}` };
            parsedNodes.push(p);
          }
          for (const p of parsedNodes) {
            const err = ensureParsed(p, parentForChildren);
            if (err) return err;
          }
          for (let i = 0; i < chain.ops.length; i++) {
            const a = parsedNodes[i].id;
            const b = parsedNodes[i + 1].id;
            edges.push(makeEdge(a, b, edgeCounter++, chain.ops[i], chain.labels[i]));
          }
          continue;
        }

        const single = parseMermaidNodeExpression(expanded);
        if (single) {
          const err = ensureParsed(single, parentForChildren);
          if (err) return err;
          continue;
        }

        return { ok: false, error: `Unsupported statement: ${expanded}` };
      }
    }
  }

  if (subgraphStack.length > 0) return { ok: false, error: 'Unclosed subgraph (missing end)' };

  return { ok: true, nodes, edges, layout };
}
