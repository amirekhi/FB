/** Readable dark-gray type for Mermaid quadrant charts in PDF / print export. */
export const MERMAID_EXPORT_TEXT_COLOR = '#334155';

/** Axis and secondary labels in exported quadrant charts. */
export const MERMAID_EXPORT_AXIS_TEXT_COLOR = '#475569';

/** Pastel quadrant fills for readable print output (distinct bands). */
export const MERMAID_EXPORT_QUADRANT_FILLS = [
  '#dbeafe',
  '#dcfce7',
  '#fef3c7',
  '#ede9fe',
] as const;

/** Theme overrides for headless Mermaid PDF re-render. */
export const MERMAID_EXPORT_QUADRANT_THEME = {
  quadrantTitleFill: MERMAID_EXPORT_TEXT_COLOR,
  quadrantXAxisTextFill: MERMAID_EXPORT_AXIS_TEXT_COLOR,
  quadrantYAxisTextFill: MERMAID_EXPORT_AXIS_TEXT_COLOR,
  quadrant1Fill: MERMAID_EXPORT_QUADRANT_FILLS[0],
  quadrant2Fill: MERMAID_EXPORT_QUADRANT_FILLS[1],
  quadrant3Fill: MERMAID_EXPORT_QUADRANT_FILLS[2],
  quadrant4Fill: MERMAID_EXPORT_QUADRANT_FILLS[3],
  quadrant1TextFill: MERMAID_EXPORT_TEXT_COLOR,
  quadrant2TextFill: MERMAID_EXPORT_TEXT_COLOR,
  quadrant3TextFill: MERMAID_EXPORT_TEXT_COLOR,
  quadrant4TextFill: MERMAID_EXPORT_TEXT_COLOR,
  quadrantPointFill: '#7c3aed',
  quadrantPointTextFill: MERMAID_EXPORT_TEXT_COLOR,
  quadrantInternalBorderStrokeFill: '#cbd5e1',
  quadrantExternalBorderStrokeFill: '#94a3b8',
} as const;

function setSvgTextFill(node: Element, color: string): void {
  const el = node as SVGTextElement;
  el.setAttribute('fill', color);
  el.style.fill = color;
}

export function isMermaidQuadrantChartSvg(svg: SVGSVGElement): boolean {
  return Boolean(svg.querySelector('g.quadrants'));
}

/**
 * Normalize quadrantChart SVG for print/PDF:
 * pastel quadrant bands, dark-gray title/axis/point labels.
 */
export function applyMermaidQuadrantExportStyles(svg: SVGSVGElement): void {
  if (!isMermaidQuadrantChartSvg(svg)) return;

  svg.querySelectorAll('g.title text').forEach((node) => {
    setSvgTextFill(node, MERMAID_EXPORT_TEXT_COLOR);
  });

  svg.querySelectorAll('g.labels text').forEach((node) => {
    setSvgTextFill(node, MERMAID_EXPORT_AXIS_TEXT_COLOR);
  });

  svg.querySelectorAll('g.data-point text').forEach((node) => {
    setSvgTextFill(node, MERMAID_EXPORT_TEXT_COLOR);
  });

  svg.querySelectorAll('g.quadrant').forEach((group, index) => {
    const fill = MERMAID_EXPORT_QUADRANT_FILLS[index % MERMAID_EXPORT_QUADRANT_FILLS.length];
    const rect = group.querySelector('rect');
    if (rect) {
      rect.setAttribute('fill', fill);
      rect.style.fill = fill;
    }
    const label = group.querySelector('text');
    if (label) {
      setSvgTextFill(label, MERMAID_EXPORT_TEXT_COLOR);
    }
  });
}

export function applyMermaidQuadrantExportStylesInRoot(root: ParentNode): void {
  root.querySelectorAll('.markdown-mermaid-wrap svg, .pdf-mermaid-wrap svg, .mermaid svg').forEach((svg) => {
    applyMermaidQuadrantExportStyles(svg as SVGSVGElement);
  });
}

export function buildMermaidQuadrantExportTextCss(scopeSelector: string): string {
  const hosts = `${scopeSelector} .markdown-mermaid-wrap, ${scopeSelector} .pdf-mermaid-wrap`;
  return `
${hosts} svg g.title text,
${hosts} svg g.labels text,
${hosts} svg g.data-point text,
${hosts} svg g.quadrant text {
  fill: ${MERMAID_EXPORT_TEXT_COLOR} !important;
}
${hosts} svg g.labels text {
  fill: ${MERMAID_EXPORT_AXIS_TEXT_COLOR} !important;
}
`;
}

/** Inline quadrant export fix for headless Chromium PDF scripts. */
export function buildPdfMermaidQuadrantFixScript(): string {
  const fills = JSON.stringify([...MERMAID_EXPORT_QUADRANT_FILLS]);
  const textColor = JSON.stringify(MERMAID_EXPORT_TEXT_COLOR);
  const axisColor = JSON.stringify(MERMAID_EXPORT_AXIS_TEXT_COLOR);

  return `
function fixMermaidQuadrantExportStyles(svg) {
  if (!svg || !svg.querySelector('g.quadrants')) return;
  var fills = ${fills};
  var textColor = ${textColor};
  var axisColor = ${axisColor};
  function setFill(node, color) {
    if (!node) return;
    node.setAttribute('fill', color);
    node.style.fill = color;
  }
  svg.querySelectorAll('g.title text').forEach(function (node) { setFill(node, textColor); });
  svg.querySelectorAll('g.labels text').forEach(function (node) { setFill(node, axisColor); });
  svg.querySelectorAll('g.data-point text').forEach(function (node) { setFill(node, textColor); });
  var quadrants = svg.querySelectorAll('g.quadrant');
  for (var i = 0; i < quadrants.length; i++) {
    var group = quadrants[i];
    var fill = fills[i % fills.length];
    var rect = group.querySelector('rect');
    if (rect) {
      rect.setAttribute('fill', fill);
      rect.style.fill = fill;
    }
    var label = group.querySelector('text');
    if (label) setFill(label, textColor);
  }
}
function fixAllMermaidQuadrantExportStyles() {
  document.querySelectorAll('.mermaid svg, .markdown-mermaid-wrap svg, .pdf-mermaid-wrap svg').forEach(fixMermaidQuadrantExportStyles);
}
`;
}
