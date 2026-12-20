/**
 * React-markdown passes HAST elements to custom components.
 * Figure caption metadata is attached on mdast via remark and forwarded as hProperties.
 */
export function getFigureCaptionFromNode(node: unknown): {
  figureNumber?: number;
  figureLabel?: string;
} {
  if (!node || typeof node !== 'object') {
    return {};
  }

  const n = node as {
    data?: { figureNumber?: number; figureLabel?: string; hProperties?: Record<string, unknown> };
    properties?: Record<string, unknown>;
  };

  const props = n.properties ?? {};
  const data = n.data ?? {};
  const hProps = data.hProperties ?? {};

  const numRaw =
    props.dataFigureNumber ??
    hProps.dataFigureNumber ??
    data.figureNumber ??
    props.figureNumber;

  const labelRaw =
    props.dataFigureLabel ??
    hProps.dataFigureLabel ??
    data.figureLabel ??
    props.figureLabel;

  const figureNumber =
    numRaw != null && numRaw !== '' ? Number(numRaw) : undefined;
  const figureLabel =
    typeof labelRaw === 'string' && labelRaw.trim() ? labelRaw.trim() : undefined;

  return {
    figureNumber: Number.isFinite(figureNumber) ? figureNumber : undefined,
    figureLabel,
  };
}
