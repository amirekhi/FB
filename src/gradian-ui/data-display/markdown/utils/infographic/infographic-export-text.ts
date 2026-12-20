/** Readable dark-gray body text for infographic PDF / print export. */
export const INFOGRAPHIC_EXPORT_TEXT_COLOR = '#334155';

/** Secondary labels and descriptions in exported infographics. */
export const INFOGRAPHIC_EXPORT_TEXT_SECONDARY = '#475569';

const INFOGRAPHIC_EXPORT_HOST_SELECTORS = [
  '.markdown-infographic-wrap',
  '.pdf-infographic-host',
].join(', ');

function parseRgb(fill: string): { r: number; g: number; b: number } | null {
  const value = fill.trim().toLowerCase();
  if (!value || value === 'none' || value === 'transparent' || value === 'currentcolor') {
    return null;
  }

  const hex = value.match(/^#([0-9a-f]{3,8})$/);
  if (hex) {
    const h = hex[1];
    if (h.length === 3) {
      return {
        r: parseInt(h[0] + h[0], 16),
        g: parseInt(h[1] + h[1], 16),
        b: parseInt(h[2] + h[2], 16),
      };
    }
    return {
      r: parseInt(h.slice(0, 2), 16),
      g: parseInt(h.slice(2, 4), 16),
      b: parseInt(h.slice(4, 6), 16),
    };
  }

  const rgb = value.match(/rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)/);
  if (!rgb) return null;
  return { r: Number(rgb[1]), g: Number(rgb[2]), b: Number(rgb[3]) };
}

/** True when a fill is very light (e.g. dark-mode theme text baked into export). */
export function isLightInfographicFill(fill: string | null | undefined): boolean {
  const rgb = fill ? parseRgb(fill) : null;
  if (!rgb) return false;
  const luminance = (0.299 * rgb.r + 0.587 * rgb.g + 0.114 * rgb.b) / 255;
  return luminance > 0.72;
}

/**
 * Force readable dark-gray text on infographic body copy before HTML/PDF snapshot.
 * Targets foreignObject HTML text (SWOT bullets, list items) without recoloring
 * white header glyphs on saturated template bands.
 */
export function applyInfographicExportTextColors(root: ParentNode): void {
  root
    .querySelectorAll(
      `${INFOGRAPHIC_EXPORT_HOST_SELECTORS} foreignObject span, ${INFOGRAPHIC_EXPORT_HOST_SELECTORS} foreignObject div`,
    )
    .forEach((el) => {
      const node = el as HTMLElement;
      node.style.setProperty('color', INFOGRAPHIC_EXPORT_TEXT_COLOR, 'important');
    });

  root
    .querySelectorAll(
      `${INFOGRAPHIC_EXPORT_HOST_SELECTORS} foreignObject p, ${INFOGRAPHIC_EXPORT_HOST_SELECTORS} foreignObject li`,
    )
    .forEach((el) => {
      const node = el as HTMLElement;
      node.style.setProperty('color', INFOGRAPHIC_EXPORT_TEXT_COLOR, 'important');
    });
}

export function buildInfographicExportTextCss(scopeSelector: string): string {
  const hosts = `${scopeSelector} .markdown-infographic-wrap, ${scopeSelector} .pdf-infographic-host, ${scopeSelector} [data-infographic]`;
  return `
${hosts} foreignObject span,
${hosts} foreignObject div,
${hosts} foreignObject p,
${hosts} foreignObject li {
  color: ${INFOGRAPHIC_EXPORT_TEXT_COLOR} !important;
}
${scopeSelector} [data-infographic-print] p,
${scopeSelector} [data-infographic-print] span {
  color: ${INFOGRAPHIC_EXPORT_TEXT_COLOR} !important;
}
${scopeSelector} [data-infographic-print] p.text-slate-700,
${scopeSelector} [data-infographic-print] .text-slate-700 {
  color: ${INFOGRAPHIC_EXPORT_TEXT_SECONDARY} !important;
}
`;
}
