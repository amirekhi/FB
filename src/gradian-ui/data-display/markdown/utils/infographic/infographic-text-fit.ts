import { containsRtlScript } from '../markdown-direction';

export type InfographicFoBox = {
  x: number;
  y: number;
  width: number;
  height: number;
};

export type InfographicTextFitProfile = {
  maxLines: number;
  lineHeight: number;
  horizontalPadding: number;
  /** When true, leave FO geometry unchanged (hero letters, etc.). */
  skip: boolean;
};

export function readInfographicFoBox(fo: Element): InfographicFoBox {
  return {
    x: parseFloat(fo.getAttribute('x') || '') || 0,
    y: parseFloat(fo.getAttribute('y') || '') || 0,
    width: parseFloat(fo.getAttribute('width') || '') || 0,
    height: parseFloat(fo.getAttribute('height') || '') || 0,
  };
}

function parseFontSizePx(span: HTMLSpanElement): number {
  return parseFloat(span.style.fontSize || '') || 14;
}

function lineHeightPx(fontSize: number, lineHeight: number): number {
  return lineHeight > 4 ? lineHeight : fontSize * lineHeight;
}

/** Measure wrapped text height; prefers live layout when available. */
export function measureInfographicSpanHeight(
  span: HTMLSpanElement,
  foHeight: number,
  lineHeight = 1.3,
): number {
  const scroll = span.scrollHeight;
  if (Number.isFinite(scroll) && scroll > 0) return Math.ceil(scroll);
  const fontSize = parseFontSizePx(span);
  const lhPx = lineHeightPx(fontSize, lineHeight);
  const text = (span.innerText || span.textContent || '').trim();
  const charsPerLine = 26;
  const approxLines = Math.max(1, Math.ceil(text.length / charsPerLine));
  return Math.max(foHeight, Math.ceil(approxLines * lhPx));
}

function isHeroLetterLabel(span: HTMLSpanElement): boolean {
  const text = (span.innerText || span.textContent || '').trim();
  const fontSize = parseFontSizePx(span);
  return fontSize >= 28 || text.length <= 1;
}

export function resolveInfographicTextFitProfile(
  fo: Element,
  span: HTMLSpanElement,
): InfographicTextFitProfile {
  const elementType = fo.getAttribute('data-element-type') || '';
  const fontSize = parseFontSizePx(span);
  const isRtl = containsRtlScript(span.innerText || span.textContent || '');

  if (isHeroLetterLabel(span)) {
    return { maxLines: 1, lineHeight: 1, horizontalPadding: 0, skip: true };
  }

  switch (elementType) {
    case 'title':
      return {
        maxLines: isRtl ? 2 : 2,
        lineHeight: 1.25,
        horizontalPadding: 4,
        skip: false,
      };
    case 'desc':
      return {
        maxLines: isRtl ? 2 : 2,
        lineHeight: 1.3,
        horizontalPadding: 6,
        skip: false,
      };
    case 'item-desc':
      return {
        maxLines: isRtl ? 4 : 3,
        lineHeight: 1.35,
        horizontalPadding: 6,
        skip: false,
      };
    case 'item-value':
      return {
        maxLines: 2,
        lineHeight: 1.2,
        horizontalPadding: 4,
        skip: false,
      };
    case 'item-label':
    default:
      return {
        maxLines: fontSize >= 20 ? 2 : isRtl ? 3 : 3,
        lineHeight: fontSize >= 20 ? 1.2 : 1.3,
        horizontalPadding: fontSize >= 20 ? 8 : 6,
        skip: false,
      };
  }
}

function applySpanTextLayout(span: HTMLSpanElement, profile: InfographicTextFitProfile): void {
  span.style.lineHeight = String(profile.lineHeight);
  span.style.overflowWrap = 'anywhere';
  span.style.wordBreak = 'normal';
  span.style.whiteSpace = 'normal';
  span.style.boxSizing = 'border-box';
  span.style.width = '100%';
  span.style.maxWidth = '100%';
  span.style.padding = `0 ${profile.horizontalPadding}px`;
}

/**
 * Fit one AntV `foreignObject` to wrapped text height.
 * Grows when text overflows; shrinks reserved multi-line boxes (title/desc/item-*) so
 * stacked labels sit tighter. Returns true when height changed.
 */
export function fitInfographicForeignObjectText(fo: Element): boolean {
  const span = fo.querySelector('span');
  if (!span || typeof (span as HTMLSpanElement).style === 'undefined') return false;
  const htmlSpan = span as HTMLSpanElement;

  const profile = resolveInfographicTextFitProfile(fo, htmlSpan);
  if (profile.skip) return false;

  const foEl = fo as SVGElement & { style: CSSStyleDeclaration };
  const box = readInfographicFoBox(fo);
  const fontSize = parseFontSizePx(htmlSpan);
  const isRtl = containsRtlScript(htmlSpan.innerText || htmlSpan.textContent || '');
  const elementType = fo.getAttribute('data-element-type') || '';

  if (elementType === 'title' && isRtl && fontSize >= 20) {
    htmlSpan.style.fontSize = `${Math.max(18, fontSize - 2)}px`;
  } else if (elementType === 'desc' && isRtl && fontSize > 14) {
    htmlSpan.style.fontSize = '14px';
  }

  applySpanTextLayout(htmlSpan, profile);

  const effectiveFontSize = parseFontSizePx(htmlSpan);
  const maxHeight = Math.ceil(
    effectiveFontSize * profile.lineHeight * profile.maxLines + profile.horizontalPadding,
  );
  const needed = Math.min(
    maxHeight,
    measureInfographicSpanHeight(
      htmlSpan,
      box.height || Math.ceil(effectiveFontSize * profile.lineHeight),
      profile.lineHeight,
    ),
  );
  const minHeight = Math.ceil(effectiveFontSize * profile.lineHeight);
  // Match content height (grow or shrink). AntV often reserves 2+ lines for desc.
  const nextHeight = Math.max(needed, minHeight);

  let changed = false;
  if (Math.abs(nextHeight - (box.height || 0)) > 0.5) {
    fo.setAttribute('height', String(nextHeight));
    changed = true;
  }

  if (foEl.style) foEl.style.overflow = 'hidden';
  htmlSpan.style.overflow = 'hidden';

  return changed;
}

/** Fit every text `foreignObject` in an AntV infographic SVG. */
export function applyInfographicUniversalTextFit(svg: SVGSVGElement): void {
  svg.querySelectorAll('foreignObject').forEach((fo) => {
    if (!fo.querySelector('span')) return;
    fitInfographicForeignObjectText(fo);
  });
}

const TITLE_DESC_GAP = 2;
const ITEM_TEXT_GAP = 4;
const HEADER_BODY_GAP = 12;
/** Max vertical search window when pairing stacked text blocks. */
const STACK_SEARCH_DY = 200;
/** Do not pull a "mate" from farther than this (avoids collapsing unrelated stacks). */
const MAX_TIGHTEN_GAP = 64;
/** AntV title/desc blocks can be spaced far apart — still tighten when paired. */
const MAX_TITLE_DESC_TIGHTEN_GAP = STACK_SEARCH_DY;

function boxesHorizontallyOverlap(a: InfographicFoBox, b: InfographicFoBox, pad = 12): boolean {
  return a.x < b.x + b.width + pad && b.x < a.x + a.width + pad;
}

/** Snap `lower` so its top is `gap` below `upper` (fixes overlap and excess reserved space). */
function snapFoBelow(
  upper: Element,
  lower: Element,
  gap: number,
  maxTightenGap = MAX_TIGHTEN_GAP,
): boolean {
  const upperBox = readInfographicFoBox(upper);
  const lowerBox = readInfographicFoBox(lower);
  const targetY = upperBox.y + upperBox.height + gap;
  const currentGap = lowerBox.y - (upperBox.y + upperBox.height);
  if (Math.abs(lowerBox.y - targetY) < 0.5) return false;
  // Excess empty space from multi-line reserves — pull closer. Farther pairs are unrelated.
  if (currentGap > maxTightenGap) return false;
  lower.setAttribute('y', String(targetY));
  return true;
}

function findStackedMate(
  upper: Element,
  candidates: Element[],
  used: Set<Element>,
  searchDy = STACK_SEARCH_DY,
): Element | undefined {
  const upperBox = readInfographicFoBox(upper);
  const indexes = upper.getAttribute('data-indexes');

  if (indexes) {
    const byIndex = candidates.find(
      (c) => !used.has(c) && c.getAttribute('data-indexes') === indexes,
    );
    if (byIndex) {
      const box = readInfographicFoBox(byIndex);
      // Same item but desc placed above the label (flipped layouts) — skip.
      if (box.y + box.height <= upperBox.y + 2) return undefined;
      // Too far below to be a stacked pair (e.g. alternate-side layouts).
      if (box.y > upperBox.y + upperBox.height + searchDy) return undefined;
      return byIndex;
    }
  }

  return candidates
    .filter((c) => !used.has(c))
    .map((c) => ({ c, box: readInfographicFoBox(c) }))
    .filter(
      ({ box }) =>
        box.y >= upperBox.y - 4 &&
        box.y <= upperBox.y + searchDy &&
        boxesHorizontallyOverlap(upperBox, box),
    )
    .sort((a, b) => a.box.y - b.box.y)[0]?.c;
}

/**
 * After universal fit, push desc blocks below grown titles so they do not overlap.
 */
export function repositionInfographicTitleDesc(svg: SVGSVGElement): void {
  const titles = Array.from(svg.querySelectorAll('foreignObject[data-element-type="title"]'));
  const descs = Array.from(svg.querySelectorAll('foreignObject[data-element-type="desc"]'));
  if (!titles.length || !descs.length) return;

  const usedDescs = new Set<Element>();

  for (const titleFo of titles) {
    const nearbyDesc = findStackedMate(titleFo, descs, usedDescs, 160);
    if (!nearbyDesc) continue;
    usedDescs.add(nearbyDesc);
    snapFoBelow(titleFo, nearbyDesc, TITLE_DESC_GAP, MAX_TITLE_DESC_TIGHTEN_GAP);
  }
}

/**
 * Push item-desc (and item-value) below grown item-label blocks.
 * Fixes wraps like "Service Satisfaction" overlaying its description.
 */
export function repositionInfographicItemLabelDesc(svg: SVGSVGElement): void {
  const labels = Array.from(
    svg.querySelectorAll('foreignObject[data-element-type="item-label"]'),
  );
  const values = Array.from(
    svg.querySelectorAll('foreignObject[data-element-type="item-value"]'),
  );
  const descs = Array.from(
    svg.querySelectorAll('foreignObject[data-element-type="item-desc"]'),
  );
  if (!labels.length || (!descs.length && !values.length)) return;

  const usedValues = new Set<Element>();
  const usedDescs = new Set<Element>();

  for (const labelFo of labels) {
    const valueFo = findStackedMate(labelFo, values, usedValues, 120);
    if (valueFo) {
      usedValues.add(valueFo);
      snapFoBelow(labelFo, valueFo, ITEM_TEXT_GAP);
    }

    const descFo = findStackedMate(labelFo, descs, usedDescs);
    if (!descFo) continue;
    usedDescs.add(descFo);
    const upper = valueFo ?? labelFo;
    snapFoBelow(upper, descFo, ITEM_TEXT_GAP);
  }
}

function parseTranslateY(transform: string | null): number {
  if (!transform) return 0;
  let total = 0;
  const re = /translate\(\s*([-.\d]+)[\s,]+([-.\d]+)\s*\)/g;
  let match: RegExpExecArray | null;
  while ((match = re.exec(transform)) !== null) {
    total += parseFloat(match[2]) || 0;
  }
  return total;
}

function readFoScreenBottom(fo: Element): number | null {
  if (typeof (fo as Element).getBoundingClientRect !== 'function') return null;
  const rect = (fo as Element).getBoundingClientRect();
  if (!(rect.width > 0 || rect.height > 0)) return null;
  return rect.bottom;
}

function readFoScreenTop(fo: Element): number | null {
  if (typeof (fo as Element).getBoundingClientRect !== 'function') return null;
  const rect = (fo as Element).getBoundingClientRect();
  if (!(rect.width > 0 || rect.height > 0)) return null;
  return rect.top;
}

function cumulativeTranslateY(from: Element | null, until: Element | null): number {
  let ty = 0;
  let node = from;
  while (node && node !== until) {
    ty += parseTranslateY(node.getAttribute('transform'));
    node = node.parentElement;
  }
  return ty;
}

function appendBodyTranslateY(el: Element, dy: number): void {
  if (Math.abs(dy) <= 0.5) return;
  const prev = parseFloat(el.getAttribute('data-gradian-body-dy') || '') || 0;
  const next = prev + dy;
  el.setAttribute('data-gradian-body-dy', String(next));

  let transform = el.getAttribute('transform') || '';
  if (prev !== 0) {
    const prevToken = `translate(0 ${prev})`;
    const prevTokenComma = `translate(0, ${prev})`;
    if (transform.endsWith(prevToken)) {
      transform = transform.slice(0, -prevToken.length).trim();
    } else if (transform.endsWith(prevTokenComma)) {
      transform = transform.slice(0, -prevTokenComma.length).trim();
    }
  }
  if (Math.abs(next) <= 0.5) {
    el.setAttribute('transform', transform);
    el.removeAttribute('data-gradian-body-dy');
    return;
  }
  const nextToken = `translate(0 ${next})`;
  el.setAttribute('transform', transform ? `${transform} ${nextToken}` : nextToken);
}

/**
 * After title/desc grow, push the chart body below the header so the main
 * description does not overlay step numbers, pyramid tips, cards, etc.
 */
export function separateInfographicHeaderFromBody(svg: SVGSVGElement): void {
  const titles = Array.from(svg.querySelectorAll('foreignObject[data-element-type="title"]'));
  const descs = Array.from(svg.querySelectorAll('foreignObject[data-element-type="desc"]'));
  const headerFos = [...titles, ...descs];
  if (!headerFos.length) return;

  const container =
    (typeof svg.querySelector === 'function'
      ? svg.querySelector('#infographic-container') ||
        svg.querySelector('[id="infographic-container"]')
      : null) ?? null;
  if (!container) return;

  const headerSet = new Set(headerFos);
  const kids = Array.from(container.children).filter((el) => {
    const tag = el.tagName.toLowerCase();
    return tag === 'g';
  });

  const headerGroups = kids.filter((g) => headerFos.some((fo) => g.contains(fo)));
  const bodyGroups = kids.filter((g) => !headerGroups.includes(g));
  if (!bodyGroups.length) return;

  let headerBottomSvg = -Infinity;
  for (const fo of headerFos) {
    const screenBottom = readFoScreenBottom(fo);
    if (screenBottom != null) {
      const svgRect = svg.getBoundingClientRect();
      const vb = svg.viewBox?.baseVal;
      const vbY = vb && Number.isFinite(vb.y) ? vb.y : 0;
      const vbH = vb && vb.height > 0 ? vb.height : 0;
      const cssH = svgRect.height || 0;
      if (vbH > 0 && cssH > 1) {
        headerBottomSvg = Math.max(
          headerBottomSvg,
          ((screenBottom - svgRect.top) / cssH) * vbH + vbY,
        );
        continue;
      }
    }
    // Attribute fallback (unit tests / no layout): walk group translates.
    const local = readInfographicFoBox(fo);
    const ty = cumulativeTranslateY(fo.parentElement, container);
    headerBottomSvg = Math.max(headerBottomSvg, ty + local.y + local.height);
  }
  if (!Number.isFinite(headerBottomSvg)) return;

  let bodyTopSvg = Infinity;
  for (const fo of Array.from(svg.querySelectorAll('foreignObject'))) {
    if (headerSet.has(fo)) continue;
    const type = fo.getAttribute('data-element-type') || '';
    if (type === 'title' || type === 'desc') continue;

    const screenTop = readFoScreenTop(fo);
    if (screenTop != null) {
      const svgRect = svg.getBoundingClientRect();
      const vb = svg.viewBox?.baseVal;
      const vbY = vb && Number.isFinite(vb.y) ? vb.y : 0;
      const vbH = vb && vb.height > 0 ? vb.height : 0;
      const cssH = svgRect.height || 0;
      if (vbH > 0 && cssH > 1) {
        bodyTopSvg = Math.min(
          bodyTopSvg,
          ((screenTop - svgRect.top) / cssH) * vbH + vbY,
        );
        continue;
      }
    }

    const local = readInfographicFoBox(fo);
    const ty = cumulativeTranslateY(fo.parentElement, container);
    bodyTopSvg = Math.min(bodyTopSvg, ty + local.y);
  }

  // Also consider body group origins (shapes with no FO near the top).
  for (const g of bodyGroups) {
    const ty = parseTranslateY(g.getAttribute('transform'));
    bodyTopSvg = Math.min(bodyTopSvg, ty);
    if (typeof (g as SVGGraphicsElement).getBBox === 'function') {
      try {
        const bbox = (g as SVGGraphicsElement).getBBox();
        bodyTopSvg = Math.min(bodyTopSvg, ty + bbox.y);
      } catch {
        /* empty group */
      }
    }
  }

  if (!Number.isFinite(bodyTopSvg)) return;

  const dy = headerBottomSvg + HEADER_BODY_GAP - bodyTopSvg;
  if (Math.abs(dy) <= 0.5) return;

  for (const g of bodyGroups) {
    appendBodyTranslateY(g, dy);
  }

  // Grow/shrink viewBox / height so shifted content stays framed.
  const vb = svg.viewBox?.baseVal;
  if (vb && vb.height > 0) {
    const nextH = Math.max(1, vb.height + dy);
    svg.setAttribute(
      'viewBox',
      `${vb.x} ${vb.y} ${vb.width} ${nextH}`,
    );
  }
  const heightAttr = parseFloat(svg.getAttribute('height') || '');
  if (Number.isFinite(heightAttr) && heightAttr > 0) {
    svg.setAttribute('height', String(Math.max(1, heightAttr + dy)));
  }
}

/** Reposition all stacked title/label/desc pairs and clear header collisions. */
export function repositionInfographicTextOverlaps(svg: SVGSVGElement): void {
  repositionInfographicTitleDesc(svg);
  repositionInfographicItemLabelDesc(svg);
  separateInfographicHeaderFromBody(svg);
}
