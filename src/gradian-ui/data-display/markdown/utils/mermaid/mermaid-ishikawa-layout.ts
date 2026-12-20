/**
 * Post-render layout for Mermaid ishikawa (fishbone) diagrams.
 * Mermaid packs branch pairs with no margin and wraps labels tightly — spread pairs,
 * reshape the head into a wide rounded rectangle, and refresh the viewBox.
 * RTL cause labels (Persian/Arabic) use text-anchor=end at the bone tip, which draws
 * text into the arrow; flip those anchors so labels sit clear of the bones.
 */

export const ISHIKAWA_PAIR_GAP = 148;
export const ISHIKAWA_HEAD_MIN_WIDTH = 200;
export const ISHIKAWA_HEAD_PAD_X = 32;
export const ISHIKAWA_HEAD_PAD_Y = 20;
export const ISHIKAWA_HEAD_RADIUS = 14;
export const ISHIKAWA_LAYOUT_MARK = 'data-gradian-ishikawa-layout';
/** Horizontal gap between an align-label and its sub-branch tip (px). */
export const ISHIKAWA_ALIGN_LABEL_GAP = 10;

/** Hebrew / Arabic / Syriac / Thaana / Arabic presentation forms. */
export function hasRtlScript(text: string): boolean {
  return /[\u0591-\u07FF\uFB1D-\uFDFD\uFE70-\uFEFC]/.test(text);
}

function parseTranslateX(transform: string | null): number {
  if (!transform) return 0;
  const m = /translate\(\s*([-.\d]+)[\s,]+([-.\d]+)\s*\)/.exec(transform);
  return m ? parseFloat(m[1]!) || 0 : 0;
}

function parseTranslate(transform: string | null): { x: number; y: number } {
  if (!transform) return { x: 0, y: 0 };
  const m = /translate\(\s*([-.\d]+)[\s,]+([-.\d]+)\s*\)/.exec(transform);
  return {
    x: m ? parseFloat(m[1]!) || 0 : 0,
    y: m ? parseFloat(m[2]!) || 0 : 0,
  };
}

export function roundedRectPath(x: number, y: number, w: number, h: number, r: number): string {
  const radius = Math.min(r, w / 2, h / 2);
  return [
    `M ${x + radius} ${y}`,
    `H ${x + w - radius}`,
    `Q ${x + w} ${y} ${x + w} ${y + radius}`,
    `V ${y + h - radius}`,
    `Q ${x + w} ${y + h} ${x + w - radius} ${y + h}`,
    `H ${x + radius}`,
    `Q ${x} ${y + h} ${x} ${y + h - radius}`,
    `V ${y + radius}`,
    `Q ${x} ${y} ${x + radius} ${y}`,
    'Z',
  ].join(' ');
}

function refreshIshikawaViewBox(svg: SVGSVGElement, pad = 28): void {
  try {
    const bbox = svg.getBBox();
    if (!(bbox.width > 0 && bbox.height > 0)) return;
    const x = bbox.x - pad;
    const y = bbox.y - pad;
    const w = bbox.width + pad * 2;
    const h = bbox.height + pad * 2;
    svg.setAttribute('viewBox', `${x} ${y} ${w} ${h}`);
    svg.setAttribute('width', String(Math.ceil(w)));
    svg.setAttribute('height', String(Math.ceil(h)));
  } catch {
    // getBBox can fail before layout
  }
}

/**
 * Mermaid anchors horizontal cause labels (`text-anchor=end`) at the left tip of the
 * bone. For RTL scripts that draws the run into the bone — flip to start + rtl so
 * the label sits left of the tip. Then nudge any remaining overlap clear.
 */
export function repositionIshikawaAlignLabels(
  root: SVGGElement,
  gap = ISHIKAWA_ALIGN_LABEL_GAP,
): boolean {
  const groups = Array.from(root.querySelectorAll('g.ishikawa-sub-group'));
  let changed = false;

  for (const group of groups) {
    const label = group.querySelector('text.ishikawa-label.align') as SVGTextElement | null;
    const line = group.querySelector('line.ishikawa-sub-branch') as SVGLineElement | null;
    if (!label || !line) continue;

    const content = label.textContent ?? '';
    if (!hasRtlScript(content)) continue;

    if (label.getAttribute('text-anchor') !== 'start') {
      label.setAttribute('text-anchor', 'start');
      label.setAttribute('direction', 'rtl');
      label.setAttribute('unicode-bidi', 'plaintext');
      changed = true;
    }

    try {
      const lb = label.getBBox();
      const x1 = parseFloat(line.getAttribute('x1') || '0');
      const x2 = parseFloat(line.getAttribute('x2') || '0');
      if (!Number.isFinite(x1) || !Number.isFinite(x2)) continue;
      const boneLeft = Math.min(x1, x2);
      const labelRight = lb.x + lb.width;
      const overflow = labelRight - (boneLeft - gap);
      if (overflow > 0.5) {
        const prev = parseTranslate(label.getAttribute('transform'));
        label.setAttribute('transform', `translate(${prev.x - overflow}, ${prev.y})`);
        changed = true;
      }
    } catch {
      // getBBox unavailable
    }
  }

  return changed;
}

/** Replace Mermaid's teardrop head with a wider rounded rectangle and center the label. */
export function reshapeIshikawaHead(root: SVGGElement): boolean {
  const headGroup = root.querySelector('.ishikawa-head-group');
  if (!headGroup) return false;

  const label = headGroup.querySelector('.ishikawa-head-label') as SVGTextElement | null;
  const headShape = headGroup.querySelector('.ishikawa-head');
  if (!label || !headShape) return false;

  let textBox: DOMRect;
  try {
    textBox = label.getBBox();
  } catch {
    return false;
  }

  const width = Math.max(ISHIKAWA_HEAD_MIN_WIDTH, textBox.width + ISHIKAWA_HEAD_PAD_X * 2);
  const height = Math.max(textBox.height + ISHIKAWA_HEAD_PAD_Y * 2, 48);
  const x = 0;
  const y = -height / 2;
  const pathD = roundedRectPath(x, y, width, height, ISHIKAWA_HEAD_RADIUS);

  const existingPath =
    headShape.tagName?.toLowerCase() === 'path'
      ? (headShape as SVGPathElement)
      : (headShape.querySelector('path') as SVGPathElement | null);

  if (existingPath) {
    existingPath.setAttribute('d', pathD);
  } else {
    const replacement = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    replacement.setAttribute('class', 'ishikawa-head');
    replacement.setAttribute('d', pathD);
    headShape.replaceWith(replacement);
  }

  const labelX = x + (width - textBox.width) / 2 - textBox.x;
  const labelY = -textBox.y - textBox.height / 2;
  label.setAttribute('transform', `translate(${labelX}, ${labelY})`);
  return true;
}

/**
 * Spread fishbone branch pairs horizontally and extend the spine to match.
 * Idempotent via {@link ISHIKAWA_LAYOUT_MARK}.
 */
export function improveIshikawaSvgLayout(
  svg: SVGSVGElement,
  pairGap = ISHIKAWA_PAIR_GAP,
): boolean {
  if (svg.getAttribute(ISHIKAWA_LAYOUT_MARK) === '1') return false;

  const root = (svg.querySelector('g.ishikawa') ||
    svg.querySelector('.ishikawa')) as SVGGElement | null;
  if (!root || typeof root.querySelectorAll !== 'function') return false;

  const pairs = Array.from(root.querySelectorAll(':scope > g.ishikawa-pair'));

  if (pairs.length >= 2 && pairGap > 0) {
    // Mermaid draws pairs toward −X from the head; push later pairs further left.
    let shift = 0;
    for (let i = 0; i < pairs.length; i++) {
      if (i > 0) shift += pairGap;
      if (shift === 0) continue;
      const pair = pairs[i]!;
      const prevTx = parseTranslateX(pair.getAttribute('transform'));
      pair.setAttribute('transform', `translate(${prevTx - shift}, 0)`);
    }

    if (shift > 0) {
      const spine = root.querySelector('line.ishikawa-spine');
      if (spine) {
        const x1 = parseFloat(spine.getAttribute('x1') || '0');
        if (Number.isFinite(x1)) {
          spine.setAttribute('x1', String(x1 - shift));
        }
      }
    }
  }

  reshapeIshikawaHead(root);
  repositionIshikawaAlignLabels(root);
  refreshIshikawaViewBox(svg);
  svg.setAttribute(ISHIKAWA_LAYOUT_MARK, '1');
  return true;
}

/** Apply layout when the SVG string contains an ishikawa diagram. */
export function improveIshikawaSvgMarkup(svgMarkup: string, pairGap = ISHIKAWA_PAIR_GAP): string {
  if (!svgMarkup || !/ishikawa/i.test(svgMarkup)) return svgMarkup;
  if (typeof document === 'undefined') return svgMarkup;

  const host = document.createElement('div');
  host.style.cssText = 'position:fixed;left:-10000px;top:0;width:1px;height:1px;overflow:hidden;';
  host.innerHTML = svgMarkup;
  document.body.appendChild(host);
  try {
    const svg = host.querySelector('svg');
    if (!svg) return svgMarkup;
    improveIshikawaSvgLayout(svg, pairGap);
    return new XMLSerializer().serializeToString(svg);
  } finally {
    host.remove();
  }
}
