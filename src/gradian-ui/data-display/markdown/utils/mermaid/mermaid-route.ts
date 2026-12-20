import type { MermaidFlowchartConvertResult } from '../mermaid-flowchart-to-graph';
import { convertMermaidFlowchartToGraph } from '../mermaid-flowchart-to-graph';
import { stripMermaidSubgraphs } from '../markdownComponentUtils';
import { prepareMermaidSource } from './mermaid-prepare';
import { shouldConvertMermaidFlowchartToGraph } from './mermaid-registry';

export type MermaidRenderMode = 'graph' | 'svg';

export interface MermaidRenderPlanGraph {
  mode: 'graph';
  prepared: string;
  conversion: Extract<MermaidFlowchartConvertResult, { ok: true }>;
}

export interface MermaidRenderPlanSvg {
  mode: 'svg';
  prepared: string;
  mermaidDiagram: string;
  conversion: MermaidFlowchartConvertResult | null;
}

export type MermaidRenderPlan = MermaidRenderPlanGraph | MermaidRenderPlanSvg;

/** Decide graph vs SVG rendering and prepare source once. */
export function resolveMermaidRenderPlan(raw: string): MermaidRenderPlan | null {
  const prepared = prepareMermaidSource(raw);
  if (!prepared) return null;

  if (shouldConvertMermaidFlowchartToGraph(prepared)) {
    const conversion = convertMermaidFlowchartToGraph(prepared);
    if (conversion.ok && conversion.nodes.length > 0) {
      return { mode: 'graph', prepared, conversion };
    }
    return {
      mode: 'svg',
      prepared,
      mermaidDiagram: stripMermaidSubgraphs(prepared),
      conversion,
    };
  }

  return {
    mode: 'svg',
    prepared,
    mermaidDiagram: prepared,
    conversion: null,
  };
}
