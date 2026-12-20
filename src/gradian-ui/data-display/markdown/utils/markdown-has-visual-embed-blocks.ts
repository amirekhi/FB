/** True when markdown contains fences that must be rendered visually for export (not raw YAML/code). */
export function markdownHasVisualEmbedBlocks(content: string): boolean {
  const text = content.trim();
  if (!text) return false;

  if (/```analytics\b/im.test(text)) return true;
  if (/```dashboard\b/im.test(text)) return true;
  if (/```ui(?:\s|-|$)/im.test(text)) return true;
  if (/```infographic\b/im.test(text)) return true;
  if (/```(?:mermaid|flowchart|graph|cytoscape)\b/im.test(text)) return true;
  if (/```(?:floor-map|floormap|ui\s+floor-map)\b/im.test(text)) return true;
  // Plain YAML floor plans (optimizer input/output) that auto-embed as maps
  if (
    /```(?:ya?ml)\b/im.test(text) &&
    /\bbuilding\s*:/i.test(text) &&
    /\bareas\s*:/i.test(text) &&
    (/\bbbox\s*:/i.test(text) ||
      /\boptimization\s*:/i.test(text) ||
      /\badjacency\s*:/i.test(text) ||
      /\bdimensions\s*:/i.test(text))
  ) {
    return true;
  }
  if (/^infographic[\s-]/im.test(text)) return true;

  return false;
}

const REACT_ONLY_CHART_TYPE =
  /(?:kpiGallery|kpi-gallery|metricCards|metric-cards|visual-legend|visualLegend|duration-bars|durationBars|styled-table|styledTable|horizontalBar|horizontal-bar|segmentBar|segment-bar|trendCard|trend-card|indicator|leaderboard|bar|line|area|donut|pie|radar|heatmap|sankey|funnel|waterfall|pareto|scatter|quadrant|gauge|insight|table|globeMap|flowGraph|horizontalTimeline|horizontal-timeline|ranking|barRace|controlChart|distributionChart|boxPlot|candlestick|parallel|3dScatter|chord|network|treemap|tree|calendar)\b/;

/**
 * Embeds that only exist as React in the live preview.
 * markdown→PDF cannot render them (they become raw code fences) — HTML snapshot is required
 * even when `preferMarkdownPdfExport` is set to avoid host-page hangs on Mermaid-heavy docs.
 */
export function markdownNeedsHtmlPdfForReactEmbeds(content: string): boolean {
  const text = content.trim();
  if (!text) return false;

  if (/```analytics\b/im.test(text)) return true;
  if (/```dashboard\b/im.test(text)) return true;
  if (/```ui(?:\s|-|$)/im.test(text)) return true;
  if (/```infographic\b/im.test(text)) return true;
  if (/```(?:floor-map|floormap)\b/im.test(text)) return true;
  if (/```genora-form\b/im.test(text)) return true;

  // Mislabeled ```yaml / unlabeled fences that still carry analytics chart YAML.
  if (
    /```/.test(text) &&
    new RegExp(`^type\\s*:\\s*${REACT_ONLY_CHART_TYPE.source}`, 'im').test(text)
  ) {
    return true;
  }

  return false;
}
