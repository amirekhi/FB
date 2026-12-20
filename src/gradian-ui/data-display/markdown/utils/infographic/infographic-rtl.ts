import { containsRtlScript } from '../markdown-direction';
import { makeInfographicSvgBackgroundTransparent } from './infographic-svg-fit';
import {
  applyInfographicUniversalTextFit,
  repositionInfographicTextOverlaps,
  repositionInfographicTitleDesc,
} from './infographic-text-fit';

export {
  applyInfographicUniversalTextFit,
  repositionInfographicTextOverlaps,
  repositionInfographicTitleDesc,
};

/** Host `dir` for AntV SVG geometry — always LTR so fit/transformOrigin stay correct.
 *  Persian text is shaped per-span in {@link finalizeInfographicSvg}. */
export function resolveInfographicHostDir(_syntax: string): 'ltr' {
  return 'ltr';
}

/** Whether syntax contains RTL script (for CSS class / content flags). */
export function infographicSyntaxHasRtl(syntax: string): boolean {
  return containsRtlScript(syntax);
}

export const INFOGRAPHIC_RTL_TEXT_MARK = 'data-gradian-rtl';

/** Minimal surface shared by real spans and unit-test doubles. */
export type InfographicRtlTextNode = {
  innerText?: string;
  textContent?: string | null;
  style: {
    direction: string;
    unicodeBidi: string;
    textAlign: string;
    justifyContent: string;
  };
  setAttribute: (name: string, value: string) => void;
};

/** Apply RTL bidi/alignment on one AntV foreignObject text node. */
export function applyRtlToInfographicTextNode(node: InfographicRtlTextNode): boolean {
  const text = node.innerText || node.textContent || '';
  if (!containsRtlScript(text)) return false;

  node.setAttribute(INFOGRAPHIC_RTL_TEXT_MARK, '');
  node.style.direction = 'rtl';
  // Isolate keeps Latin islands (e.g. "AI") from colliding with surrounding Persian.
  node.style.unicodeBidi = 'isolate';

  if (node.style.textAlign === 'left' || node.style.textAlign === 'start') {
    node.style.textAlign = 'right';
    node.style.justifyContent = 'flex-end';
  }
  return true;
}

/** Apply RTL bidi and alignment on AntV foreignObject text spans after render. */
export function applyInfographicSvgRtlText(svg: SVGSVGElement): void {
  svg.querySelectorAll('foreignObject span').forEach((node) => {
    if (!(node instanceof HTMLSpanElement)) return;
    applyRtlToInfographicTextNode(node);
  });
}

/** @deprecated Use {@link applyInfographicUniversalTextFit} via {@link finalizeInfographicSvg}. */
export function applyInfographicTitleDescTextFit(svg: SVGSVGElement): void {
  applyInfographicUniversalTextFit(svg);
  repositionInfographicTextOverlaps(svg);
}

/** @deprecated Use {@link applyInfographicUniversalTextFit} via {@link finalizeInfographicSvg}. */
export function applyInfographicItemTextFit(svg: SVGSVGElement): void {
  applyInfographicUniversalTextFit(svg);
}

/** Transparent canvas + RTL text shaping + universal line-height/crop fix (after every render). */
export function finalizeInfographicSvg(svg: SVGSVGElement): void {
  makeInfographicSvgBackgroundTransparent(svg);
  applyInfographicSvgRtlText(svg);
  applyInfographicUniversalTextFit(svg);
  repositionInfographicTextOverlaps(svg);
}
