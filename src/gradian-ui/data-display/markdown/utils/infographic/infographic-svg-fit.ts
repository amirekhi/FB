export type InfographicSvgContentBounds = {
  svgW: number;
  svgH: number;
  contentX: number;
  contentY: number;
  contentW: number;
  contentH: number;
};

/** Extra inset so strokes, labels, and glyphs are not clipped on fit / export. */
export const INFOGRAPHIC_SVG_FIT_PADDING = 32;

/**
 * Minimum share of the canvas a bbox must cover on **either** axis before we trust it.
 * Horizontal strips (e.g. `list-row-simple-horizontal-arrow`) are short vs a square canvas —
 * requiring both axes caused full-viewBox fit and left the diagram shifted right.
 */
const INFOGRAPHIC_BBOX_MIN_CANVAS_RATIO = 0.18;
/** Reject incomplete AntV layout slices that are still tiny on both axes. */
const INFOGRAPHIC_BBOX_MIN_PX = 48;

function isFullCanvasBackgroundRect(
  el: Element,
  canvasW: number,
  canvasH: number,
): boolean {
  if (!canvasW || !canvasH) return false;
  const tag = el.tagName?.toLowerCase?.() ?? '';
  if (tag !== 'rect') return false;
  const w = parseFloat(el.getAttribute('width') ?? '');
  const h = parseFloat(el.getAttribute('height') ?? '');
  const x = parseFloat(el.getAttribute('x') ?? '0');
  const y = parseFloat(el.getAttribute('y') ?? '0');
  const tolerance = Math.max(canvasW, canvasH) * 0.02;
  return (
    Number.isFinite(w) &&
    Number.isFinite(h) &&
    Math.abs(w - canvasW) <= tolerance &&
    Math.abs(h - canvasH) <= tolerance &&
    Math.abs(x) <= tolerance &&
    Math.abs(y) <= tolerance
  );
}

type SvgBox = { x: number; y: number; width: number; height: number };

function unionSvgBox(
  a: SvgBox | null,
  b: SvgBox | null,
): SvgBox | null {
  if (!a) return b;
  if (!b) return a;
  const minX = Math.min(a.x, b.x);
  const minY = Math.min(a.y, b.y);
  const maxX = Math.max(a.x + a.width, b.x + b.width);
  const maxY = Math.max(a.y + a.height, b.y + b.height);
  return { x: minX, y: minY, width: maxX - minX, height: maxY - minY };
}

/**
 * AntV titles/labels live in `foreignObject`. `getBBox()` often returns only the
 * declared FO size, while real text paints wider — that under-estimate makes
 * viewport fit scale too large and crops mid-word in webpages.
 */
export function expandInfographicBoundsWithForeignObjects(
  svg: SVGSVGElement,
  base: SvgBox,
): SvgBox {
  let next: SvgBox = base;
  const svgRect = svg.getBoundingClientRect();
  const vb = svg.viewBox?.baseVal;
  const vbX = vb && Number.isFinite(vb.x) ? vb.x : 0;
  const vbY = vb && Number.isFinite(vb.y) ? vb.y : 0;
  const vbW = vb && vb.width > 0 ? vb.width : 0;
  const vbH = vb && vb.height > 0 ? vb.height : 0;
  const cssW = svgRect.width || 0;
  const cssH = svgRect.height || 0;
  const sx = vbW > 0 && cssW > 0 ? cssW / vbW : 0;
  const sy = vbH > 0 && cssH > 0 ? cssH / vbH : 0;
  const canMapScreen = sx > 0.01 && sy > 0.01;

  const includeUserBox = (box: SvgBox) => {
    if (!(box.width > 0 && box.height > 0)) return;
    next = unionSvgBox(next, box) ?? next;
  };

  svg.querySelectorAll('foreignObject').forEach((node) => {
    const fo = node as SVGForeignObjectElement;
    const foX = parseFloat(fo.getAttribute('x') ?? '0');
    const foY = parseFloat(fo.getAttribute('y') ?? '0');
    const foW = parseFloat(fo.getAttribute('width') ?? '0');
    const foH = parseFloat(fo.getAttribute('height') ?? '0');
    const attrX = Number.isFinite(foX) ? foX : 0;
    const attrY = Number.isFinite(foY) ? foY : 0;
    const attrW = Number.isFinite(foW) && foW > 0 ? foW : 0;
    const attrH = Number.isFinite(foH) && foH > 0 ? foH : 0;

    if (attrW > 0 && attrH > 0) {
      includeUserBox({ x: attrX, y: attrY, width: attrW, height: attrH });
    }

    const inner = fo.firstElementChild as HTMLElement | null;
    const scrollW = Math.max(
      fo.scrollWidth || 0,
      inner?.scrollWidth || 0,
      inner?.offsetWidth || 0,
      attrW,
    );
    const scrollH = Math.max(
      fo.scrollHeight || 0,
      inner?.scrollHeight || 0,
      inner?.offsetHeight || 0,
      attrH,
    );
    if (scrollW > attrW + 0.5 || scrollH > attrH + 0.5) {
      // scroll* is CSS px; when SVG CSS size ≈ viewBox, treat as user units.
      const unitW = canMapScreen ? scrollW / sx : scrollW;
      const unitH = canMapScreen ? scrollH / sy : scrollH;
      includeUserBox({
        x: attrX,
        y: attrY,
        width: Math.max(attrW, unitW),
        height: Math.max(attrH, unitH),
      });
    }

    if (!canMapScreen) return;

    try {
      let left = Infinity;
      let top = Infinity;
      let right = -Infinity;
      let bottom = -Infinity;
      let hit = false;
      const sample = (el: Element) => {
        const r = el.getBoundingClientRect();
        if (!(r.width > 0 || r.height > 0)) return;
        left = Math.min(left, r.left);
        top = Math.min(top, r.top);
        right = Math.max(right, r.right);
        bottom = Math.max(bottom, r.bottom);
        hit = true;
      };
      sample(fo);
      fo.querySelectorAll('span, div, p, strong, em, b, i').forEach(sample);
      if (!hit) return;
      includeUserBox({
        x: (left - svgRect.left) / sx + vbX,
        y: (top - svgRect.top) / sy + vbY,
        width: (right - left) / sx,
        height: (bottom - top) / sy,
      });
    } catch {
      // FO may not be measurable yet
    }
  });

  return next;
}

/**
 * Tight content box for AntV SVGs.
 * Full-canvas background rects (even with fill none) inflate `svg.getBBox()` and leave
 * off-center drawings shifted when maximized — skip those and union direct children instead.
 */
export function getInfographicTightContentBBox(
  svg: SVGSVGElement,
  canvasW: number,
  canvasH: number,
): SvgBox | null {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  let found = false;

  const includeBox = (box: SvgBox) => {
    if (!(box.width > 0 && box.height > 0)) return;
    minX = Math.min(minX, box.x);
    minY = Math.min(minY, box.y);
    maxX = Math.max(maxX, box.x + box.width);
    maxY = Math.max(maxY, box.y + box.height);
    found = true;
  };

  for (const child of Array.from(svg.children)) {
    if (isFullCanvasBackgroundRect(child, canvasW, canvasH)) {
      continue;
    }
    try {
      if (typeof (child as SVGGraphicsElement).getBBox === 'function') {
        includeBox((child as SVGGraphicsElement).getBBox());
      }
    } catch {
      // Child may not be ready for layout measurement
    }
  }

  if (!found) {
    try {
      const bbox = svg.getBBox();
      if (bbox.width > 0 && bbox.height > 0) {
        return expandInfographicBoundsWithForeignObjects(svg, {
          x: bbox.x,
          y: bbox.y,
          width: bbox.width,
          height: bbox.height,
        });
      }
    } catch {
      return null;
    }
    return null;
  }

  let result = expandInfographicBoundsWithForeignObjects(svg, {
    x: minX,
    y: minY,
    width: maxX - minX,
    height: maxY - minY,
  });

  // Union with root bbox when it is tighter than full canvas — catches title/desc FO
  // that paint outside a single AntV root group's reported box.
  try {
    const full = svg.getBBox();
    if (full.width > 0 && full.height > 0) {
      const isFullCanvas =
        full.width >= canvasW * 0.95 && full.height >= canvasH * 0.95;
      if (!isFullCanvas) {
        result = unionSvgBox(result, full) ?? result;
        result = expandInfographicBoundsWithForeignObjects(svg, result);
      }
    }
  } catch {
    // Root bbox may not be ready yet
  }

  return result;
}

/** Resolve SVG canvas size and tight content bounds for fit / export. */
export function getInfographicSvgContentBounds(
  svg: SVGSVGElement,
  padding = INFOGRAPHIC_SVG_FIT_PADDING,
): InfographicSvgContentBounds {
  const vb = svg.viewBox?.baseVal;
  const attrW = parseFloat(svg.getAttribute('width') ?? '');
  const attrH = parseFloat(svg.getAttribute('height') ?? '');

  let svgW = (vb && vb.width > 0 ? vb.width : 0) || (Number.isFinite(attrW) && attrW > 0 ? attrW : 0) || svg.scrollWidth;
  let svgH =
    (vb && vb.height > 0 ? vb.height : 0) || (Number.isFinite(attrH) && attrH > 0 ? attrH : 0) || svg.scrollHeight;

  if (!svgW || !svgH) {
    const rect = svg.getBoundingClientRect();
    svgW = rect.width || 800;
    svgH = rect.height || 600;
  }

  let contentX = 0;
  let contentY = 0;
  let contentW = svgW;
  let contentH = svgH;

  if (vb && vb.width > 0 && vb.height > 0) {
    contentX = vb.x;
    contentY = vb.y;
    contentW = vb.width;
    contentH = vb.height;
  }

  const tight = getInfographicTightContentBBox(svg, svgW, svgH);
  if (tight) {
    // Prefer settled tight bounds; ignore tiny partial slices from incomplete AntV layout.
    const coversAxis =
      tight.width >= svgW * INFOGRAPHIC_BBOX_MIN_CANVAS_RATIO ||
      tight.height >= svgH * INFOGRAPHIC_BBOX_MIN_CANVAS_RATIO;
    const largeEnough =
      tight.width >= INFOGRAPHIC_BBOX_MIN_PX && tight.height >= INFOGRAPHIC_BBOX_MIN_PX;
    if (coversAxis && largeEnough) {
      contentX = tight.x;
      contentY = tight.y;
      contentW = tight.width;
      contentH = tight.height;
    }
  }

  if (padding > 0) {
    contentX -= padding;
    contentY -= padding;
    contentW += padding * 2;
    contentH += padding * 2;
  }

  return { svgW, svgH, contentX, contentY, contentW, contentH };
}

function clearInfographicBackgroundRect(rect: SVGRectElement): void {
  rect.setAttribute('fill', 'none');
  rect.setAttribute('fill-opacity', '0');
  rect.style.fill = 'none';
}

/** Remove AntV canvas background paint so the app surface shows through. */
export function makeInfographicSvgBackgroundTransparent(svg: SVGSVGElement): void {
  svg.style.background = 'transparent';
  svg.style.backgroundColor = 'transparent';

  const vb = svg.viewBox?.baseVal;
  const attrW = parseFloat(svg.getAttribute('width') ?? '');
  const attrH = parseFloat(svg.getAttribute('height') ?? '');
  const canvasW =
    (vb && vb.width > 0 ? vb.width : 0) ||
    (Number.isFinite(attrW) && attrW > 0 ? attrW : 0) ||
    svg.clientWidth;
  const canvasH =
    (vb && vb.height > 0 ? vb.height : 0) ||
    (Number.isFinite(attrH) && attrH > 0 ? attrH : 0) ||
    svg.clientHeight;

  // Clear the very first rect if it looks like a background (AntV always emits it first).
  const firstRect = svg.querySelector('rect');
  if (firstRect) {
    clearInfographicBackgroundRect(firstRect);
  }

  if (!canvasW || !canvasH) return;

  const canvasArea = canvasW * canvasH;
  const tolerance = Math.max(canvasW, canvasH) * 0.02;

  const isFullCanvasRect = (rect: SVGRectElement) => {
    const w = parseFloat(rect.getAttribute('width') ?? '');
    const h = parseFloat(rect.getAttribute('height') ?? '');
    const x = parseFloat(rect.getAttribute('x') ?? '0');
    const y = parseFloat(rect.getAttribute('y') ?? '0');
    return (
      Number.isFinite(w) &&
      Number.isFinite(h) &&
      Math.abs(w - canvasW) <= tolerance &&
      Math.abs(h - canvasH) <= tolerance &&
      Math.abs(x) <= tolerance &&
      Math.abs(y) <= tolerance
    );
  };

  svg.querySelectorAll('rect').forEach((rect) => {
    if (isFullCanvasRect(rect)) {
      clearInfographicBackgroundRect(rect);
    }
  });

  let largestRect: SVGRectElement | null = null;
  let largestArea = 0;
  svg.querySelectorAll('rect').forEach((rect) => {
    const w = parseFloat(rect.getAttribute('width') ?? '0');
    const h = parseFloat(rect.getAttribute('height') ?? '0');
    if (!Number.isFinite(w) || !Number.isFinite(h) || w <= 0 || h <= 0) return;
    const area = w * h;
    if (canvasArea > 0 && area / canvasArea >= 0.85 && area > largestArea) {
      largestArea = area;
      largestRect = rect;
    }
  });
  if (largestRect) {
    clearInfographicBackgroundRect(largestRect);
  }
}

export type InfographicSvgViewportFitOptions = {
  /** When false, host overflow stays visible so tall diagrams are not clipped. */
  clipContent?: boolean;
  /**
   * For fluid-width embeds: when scaling to viewport width would exceed this height,
   * fall back to bounded viewport fit instead (webpage tall flow/sequence diagrams).
   */
  maxHeight?: number;
};

function resetInfographicHostLayout(host: HTMLElement): {
  rendererWrap: HTMLElement | null;
  renderContainer: HTMLElement | null;
} {
  host.style.transform = '';
  host.style.width = '';
  host.style.height = '';
  host.style.margin = '';
  host.style.overflow = '';
  host.style.maxWidth = '';
  host.removeAttribute?.('data-infographic-fitted');

  const rendererWrap = host.firstElementChild as HTMLElement | null;
  const renderContainer = rendererWrap?.firstElementChild as HTMLElement | null;

  for (const el of [rendererWrap, renderContainer]) {
    if (!el) continue;
    el.style.width = '';
    el.style.height = '';
    el.style.margin = '';
    el.style.overflow = '';
    el.style.maxWidth = '';
  }

  return { rendererWrap, renderContainer };
}

function applyInfographicScaledHostLayout(
  host: HTMLElement,
  rendererWrap: HTMLElement | null,
  renderContainer: HTMLElement | null,
  scaledW: number,
  scaledH: number,
  clipContent: boolean,
): void {
  const clipOverflow = clipContent ? 'hidden' : 'visible';

  host.style.width = `${scaledW}px`;
  host.style.height = `${scaledH}px`;
  // Explicit pixel size already matches the viewport budget — do not re-cap with 100%.
  host.style.maxWidth = 'none';
  host.style.margin = '0 auto';
  host.style.overflow = clipContent ? 'hidden' : 'visible';
  // Keep fit geometry LTR even when an ancestor webpage is `dir=rtl`.
  host.style.direction = 'ltr';
  host.setAttribute?.('data-infographic-fitted', 'true');

  for (const el of [rendererWrap, renderContainer]) {
    if (!el) continue;
    el.style.width = `${scaledW}px`;
    el.style.height = `${scaledH}px`;
    el.style.maxWidth = 'none';
    el.style.margin = '0 auto';
    el.style.overflow = clipOverflow;
    el.style.direction = 'ltr';
  }
}

/**
 * Document-flow fit for webpage / auto-height embeds: crop to content viewBox and
 * size with `width: 100%` so the SVG always stays inside the container (no transform
 * layout overflow that `overflow-x-clip` parents then chop mid-diagram).
 */
export function applyInfographicSvgFluidWidthFit(
  svg: SVGSVGElement,
  host: HTMLElement,
  viewportWidth: number,
  userZoomPercent = 100,
  options?: InfographicSvgViewportFitOptions,
): { width: number; height: number } {
  const clipContent = options?.clipContent ?? true;
  const maxHeight = options?.maxHeight;
  const { rendererWrap, renderContainer } = resetInfographicHostLayout(host);

  svg.style.transform = '';
  svg.style.transformOrigin = '';

  const { contentX, contentY, contentW, contentH } = getInfographicSvgContentBounds(
    svg,
    INFOGRAPHIC_SVG_FIT_PADDING,
  );
  const safeW = Math.max(contentW, 1);
  const safeH = Math.max(contentH, 1);

  const zoom = Math.max(userZoomPercent, 1) / 100;
  const parentW = Math.max(viewportWidth, host.clientWidth, 1);
  const fluidWidth = parentW * Math.min(zoom, 1);
  const projectedHeight = (fluidWidth * safeH) / safeW;
  if (maxHeight && projectedHeight > maxHeight) {
    return applyInfographicSvgViewportFit(
      svg,
      host,
      viewportWidth,
      userZoomPercent,
      maxHeight,
      { clipContent },
    );
  }

  svg.setAttribute('viewBox', `${contentX} ${contentY} ${safeW} ${safeH}`);
  svg.setAttribute('preserveAspectRatio', 'xMidYMid meet');
  svg.setAttribute('width', String(Math.ceil(safeW)));
  svg.setAttribute('height', String(Math.ceil(safeH)));
  svg.setAttribute('data-infographic-fitted', 'true');

  const widthPct = `${Math.min(zoom, 1) * 100}%`;

  if (typeof svg.style.setProperty === 'function') {
    svg.style.setProperty('width', widthPct, 'important');
    svg.style.setProperty('height', 'auto', 'important');
    svg.style.setProperty('max-width', '100%', 'important');
    svg.style.setProperty('max-height', 'none', 'important');
  } else {
    svg.style.width = widthPct;
    svg.style.height = 'auto';
    svg.style.maxWidth = '100%';
    svg.style.maxHeight = 'none';
  }
  svg.style.display = 'block';
  svg.style.margin = '0 auto';

  const clipOverflow = clipContent ? 'hidden' : 'visible';
  host.style.width = '100%';
  host.style.maxWidth = '100%';
  host.style.height = 'auto';
  host.style.margin = '0 auto';
  host.style.overflow = clipOverflow;
  host.style.direction = 'ltr';
  host.setAttribute?.('data-infographic-fitted', 'true');

  for (const el of [rendererWrap, renderContainer]) {
    if (!el) continue;
    el.style.width = '100%';
    el.style.maxWidth = '100%';
    el.style.height = 'auto';
    el.style.margin = '0 auto';
    el.style.overflow = clipOverflow;
    el.style.direction = 'ltr';
  }

  let width = fluidWidth;
  let height = projectedHeight;

  if (typeof svg.getBoundingClientRect === 'function') {
    const rect = svg.getBoundingClientRect();
    if (rect.width > 1) width = rect.width;
    if (rect.height > 1) height = rect.height;
  }

  return { width, height };
}

/** Fit infographic SVG inside a bounded viewport with optional user zoom (markdown / viewer). */
export function applyInfographicSvgViewportFit(
  svg: SVGSVGElement,
  host: HTMLElement,
  viewportWidth: number,
  userZoomPercent: number,
  viewportHeight?: number,
  options?: InfographicSvgViewportFitOptions,
): { width: number; height: number } {
  const clipContent = options?.clipContent ?? false;
  const padding = 8;
  const maxWidth = Math.max(viewportWidth - padding, 200);
  const maxHeight = viewportHeight ? Math.max(viewportHeight - padding, 120) : undefined;

  const { rendererWrap, renderContainer } = resetInfographicHostLayout(host);

  svg.style.transform = '';
  // Clear prior fit paint size so FO → SVG unit mapping uses natural layout.
  svg.style.width = '';
  svg.style.height = '';
  // Beat presentation/global `svg { max-width: 100% }` which breaks paintScale math.
  if (typeof svg.style.setProperty === 'function') {
    svg.style.setProperty('max-width', 'none', 'important');
    svg.style.setProperty('max-height', 'none', 'important');
  } else {
    svg.style.maxWidth = 'none';
    svg.style.maxHeight = 'none';
  }
  svg.style.margin = '0 auto';
  svg.style.display = 'block';
  svg.setAttribute?.('data-infographic-fitted', 'true');

  const { contentX, contentY, contentW, contentH } = getInfographicSvgContentBounds(
    svg,
    INFOGRAPHIC_SVG_FIT_PADDING,
  );

  const zoom = userZoomPercent / 100;
  let fitScale = maxWidth / contentW;
  if (maxHeight) {
    fitScale = Math.min(fitScale, maxHeight / contentH);
  }

  // 100% = fit to viewport; above 100% magnifies (pan to explore); below 100% shrinks.
  const scale = fitScale * zoom;

  let scaledW = contentW * scale;
  let scaledH = contentH * scale;
  // Hard clamp so a bad bbox never paints past the viewport.
  if (scaledW > maxWidth) {
    const shrink = maxWidth / scaledW;
    scaledW = maxWidth;
    scaledH *= shrink;
  }
  if (maxHeight && scaledH > maxHeight) {
    const shrink = maxHeight / scaledH;
    scaledH = maxHeight;
    scaledW *= shrink;
  }

  applyInfographicScaledHostLayout(host, rendererWrap, renderContainer, scaledW, scaledH, clipContent);

  const safeW = Math.max(contentW, 1);
  const safeH = Math.max(contentH, 1);

  svg.setAttribute('viewBox', `${contentX} ${contentY} ${safeW} ${safeH}`);
  svg.setAttribute('preserveAspectRatio', 'xMidYMid meet');
  svg.setAttribute('width', String(Math.ceil(scaledW)));
  svg.setAttribute('height', String(Math.ceil(scaledH)));
  svg.style.transform = '';
  svg.style.transformOrigin = '';
  svg.style.width = `${scaledW}px`;
  svg.style.height = `${scaledH}px`;
  svg.style.display = 'block';
  svg.style.margin = '0 auto';

  return { width: scaledW, height: scaledH };
}

function triggerInfographicDownload(blob: Blob, fileName: string): void {
  const href = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = href;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(href);
}

/** Fallback when canvas/PNG capture is blocked (e.g. tainted canvas from embedded SVG assets). */
export function saveInfographicHostAsSvg(host: HTMLElement | null): void {
  const svg = host?.querySelector('svg');
  if (!svg) return;

  const { contentX, contentY, contentW, contentH } = getInfographicSvgContentBounds(svg);

  const clone = svg.cloneNode(true) as SVGSVGElement;
  clone.style.transform = '';
  clone.setAttribute('viewBox', `${contentX} ${contentY} ${contentW} ${contentH}`);
  clone.setAttribute('width', String(Math.ceil(contentW)));
  clone.setAttribute('height', String(Math.ceil(contentH)));

  const svgData = new XMLSerializer().serializeToString(clone);
  const blob = new Blob([svgData], { type: 'image/svg+xml;charset=utf-8' });
  triggerInfographicDownload(blob, `Gradian_Infographic_${Date.now()}.svg`);
}

/** Download the infographic inside `host` as a PNG file (SVG fallback if PNG capture fails). */
export async function saveInfographicHostAsPng(
  host: HTMLElement | null,
  backgroundColor = '#ffffff',
): Promise<'png' | 'svg' | null> {
  if (!host || !host.querySelector('svg')) return null;

  const fileName = `Gradian_Infographic_${Date.now()}.png`;

  try {
    const { toBlob } = await import('html-to-image');
    const blob = await toBlob(host, {
      pixelRatio: Math.max(2, window.devicePixelRatio || 1),
      cacheBust: true,
      backgroundColor,
      // AntV infographics use foreignObject + icons; ignore decode failures so capture can continue.
      onImageErrorHandler: () => undefined,
    });
    if (blob) {
      triggerInfographicDownload(blob, fileName);
      return 'png';
    }
  } catch {
    // Fall through to SVG export.
  }

  saveInfographicHostAsSvg(host);
  return 'svg';
}
