import {
  isMermaidDiagramCodeBlock,
  isMermaidFlowchartBody,
  isOtherMermaidDiagramBody,
} from './mermaid-registry';

const EXISTING_MERMAID_FENCE_RE = /^```(?:mermaid|flowchart|graph)\b/i;

/** True when the whole string is (or starts as) a Mermaid diagram source. */
export function isStandaloneMermaidSource(content: string): boolean {
  const trimmed = content.trim();
  if (!trimmed) return false;
  if (EXISTING_MERMAID_FENCE_RE.test(trimmed)) return true;
  return (
    isMermaidFlowchartBody(trimmed) ||
    isOtherMermaidDiagramBody(trimmed) ||
    isMermaidDiagramCodeBlock(undefined, trimmed)
  );
}

/**
 * Wrap bare Mermaid source in a ```mermaid fence so MarkdownViewer / CodeComponent
 * render the diagram (with toolbar copy). Idempotent if already fenced.
 */
export function ensureMermaidFencedMarkdown(content: string): string {
  const trimmed = content.trim();
  if (!trimmed) return trimmed;
  if (EXISTING_MERMAID_FENCE_RE.test(trimmed)) return trimmed;
  if (!isStandaloneMermaidSource(trimmed)) return trimmed;
  const body = trimmed.replace(/\n$/, '');
  return `\`\`\`mermaid\n${body}\n\`\`\``;
}
