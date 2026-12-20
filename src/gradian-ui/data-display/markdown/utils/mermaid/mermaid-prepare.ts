import { preprocessMermaidFlowchartSource } from '../mermaid-flowchart-to-graph';
import {
  decodeCommonHtmlEntities,
  isMermaidFlowchartBody,
  MERMAID_DIAGRAM_KEYWORDS,
  stripBom,
} from './mermaid-registry';
import {
  isMermaidArchitectureBody,
  preprocessMermaidArchitectureSource,
} from './mermaid-architecture-prepare';
import {
  isMermaidGenericLabelBody,
  preprocessMermaidGenericLabelSource,
} from './mermaid-generic-label-prepare';
import {
  isMermaidIshikawaBody,
  preprocessMermaidIshikawaSource,
} from './mermaid-ishikawa-prepare';
import {
  isMermaidMindmapBody,
  preprocessMermaidMindmapSource,
} from './mermaid-mindmap-prepare';
import {
  isMermaidQuadrantChartBody,
  preprocessMermaidQuadrantChartSource,
} from './mermaid-quadrant-prepare';

export { decodeCommonHtmlEntities } from './mermaid-registry';

/** Diagram kind line: flowchart/graph + registry keywords (venn-beta, sankey-beta, …). */
const MERMAID_KIND_RE = new RegExp(
  `^(flowchart|graph|${MERMAID_DIAGRAM_KEYWORDS.join('|')})\\b`,
  'i',
);

/** Fence language leaked into the body (`\`\`\`mermaid` then another `mermaid` line). */
const EXTRA_MERMAID_LANG_LINE_RE = /^mermaid\s*$/i;

const LLM_MERMAID_NOISE_RE =
  /^\s*(?:\*{1,2})?(?:Wait[,.]?\s+|Let'?s\s+fix|Here(?:'s| is)\s+the\s+(?:fixed|corrected)|fix the (?:Gantt|Mermaid)|the Gantt syntax)/i;

/**
 * Strip fences, commentary, and typos (`gantt)`) so Mermaid gets a clean body.
 */
export function scrubMermaidSourceNoise(raw: string): string {
  let text = stripBom(raw ?? '').replace(/\r\n/g, '\n');
  text = text.replace(/^\uFEFF/, '').trim();

  // Unwrap a single fenced block if present.
  const fenced = text.match(/^```(?:mermaid)?[^\n]*\n([\s\S]*?)(?:\n```)\s*$/i);
  if (fenced) text = fenced[1]!.trim();

  const lines = text.split('\n');
  const kept: string[] = [];
  let started = false;

  for (const line of lines) {
    const trimmed = line.trim();
    if (/^```/.test(trimmed)) continue;
    if (LLM_MERMAID_NOISE_RE.test(trimmed)) continue;
    // Drop redundant `mermaid` before the real diagram type (double-wrapped fences).
    if (EXTRA_MERMAID_LANG_LINE_RE.test(trimmed)) continue;

    // Fix `gantt)` / `flowchart)` typos
    const candidate = line.replace(
      /^([ \t]*)(gantt|flowchart|graph|timeline|pie|journey|gitGraph|mindmap|quadrantChart)\)(\s*)$/i,
      '$1$2$3',
    );
    const candidateTrim = candidate.trim();

    if (!started) {
      if (!candidateTrim) continue;
      if (MERMAID_KIND_RE.test(candidateTrim)) {
        started = true;
        kept.push(candidate);
      }
      // Drop preamble prose before the diagram kind line.
      continue;
    }

    // Stop at trailing commentary about fixing syntax.
    if (LLM_MERMAID_NOISE_RE.test(candidateTrim)) break;
    kept.push(candidate);
  }

  return kept.join('\n').trim();
}

/** Normalize Mermaid source before render or graph conversion. */
export function prepareMermaidSource(raw: string): string {
  const scrubbed = scrubMermaidSourceNoise(raw);
  const trimmed = scrubbed.replace(/\n$/, '').trim();
  if (!trimmed) return '';

  const decoded = decodeCommonHtmlEntities(trimmed);
  if (isMermaidFlowchartBody(decoded)) {
    return preprocessMermaidFlowchartSource(decoded);
  }
  if (isMermaidQuadrantChartBody(decoded)) {
    return preprocessMermaidQuadrantChartSource(decoded);
  }
  if (isMermaidArchitectureBody(decoded)) {
    return preprocessMermaidArchitectureSource(decoded);
  }
  if (isMermaidMindmapBody(decoded)) {
    return preprocessMermaidMindmapSource(decoded);
  }
  if (isMermaidIshikawaBody(decoded)) {
    return preprocessMermaidIshikawaSource(decoded);
  }
  if (isMermaidGenericLabelBody(decoded)) {
    return preprocessMermaidGenericLabelSource(decoded);
  }
  return decoded;
}
