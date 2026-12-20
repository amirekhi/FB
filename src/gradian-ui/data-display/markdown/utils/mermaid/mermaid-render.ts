import mermaid from 'mermaid';

import { ensureDomJsonSafeForMermaid } from '../ensure-dom-json-safe.util';
import { ensureUnicodeSafeBtoa } from '../ensure-unicode-safe-btoa.util';
import { stripMermaidSubgraphs } from '../markdownComponentUtils';
import {
  improveIshikawaSvgLayout,
  ISHIKAWA_ALIGN_LABEL_GAP,
  ISHIKAWA_HEAD_MIN_WIDTH,
  ISHIKAWA_HEAD_PAD_X,
  ISHIKAWA_HEAD_PAD_Y,
  ISHIKAWA_HEAD_RADIUS,
  ISHIKAWA_PAIR_GAP,
} from './mermaid-ishikawa-layout';
import { isMermaidFlowchartBody } from './mermaid-registry';
import { MERMAID_EXPORT_QUADRANT_THEME, buildPdfMermaidQuadrantFixScript } from './mermaid-quadrant-export';

/** Fixed layout width for off-screen Mermaid measurement hosts. */
export const MERMAID_RENDER_HOST_WIDTH_PX = 1400;
export const MERMAID_RENDER_HOST_HEIGHT_PX = 900;

export const MERMAID_EMBED_FLOWCHART_OPTIONS = {
  htmlLabels: false,
  nodeSpacing: 80,
  rankSpacing: 90,
  wrappingWidth: 240,
  curve: 'basis' as const,
};

/**
 * Gantt reads `elem.parentElement.offsetWidth` for layout. When that is `0`
 * (collapsed host / timing), Mermaid emits `viewBox="0 0 0 …"` and
 * `max-width: 0px` — an invisible chart. `useWidth` overrides that measurement.
 */
export const MERMAID_EMBED_GANTT_OPTIONS = {
  useWidth: MERMAID_RENDER_HOST_WIDTH_PX,
  useMaxWidth: false,
};

export const MERMAID_EMBED_BASE_OPTIONS = {
  startOnLoad: false,
  securityLevel: 'loose' as const,
  logLevel: 'fatal' as const,
  flowchart: MERMAID_EMBED_FLOWCHART_OPTIONS,
  gantt: MERMAID_EMBED_GANTT_OPTIONS,
  ishikawa: {
    diagramPadding: 40,
    useMaxWidth: false,
  },
};

export function buildMermaidInitOptions(
  theme: 'default' | 'dark' = 'default',
  extraThemeVariables: Record<string, string> = {},
) {
  const isDark = theme === 'dark';
  const fontFamily = "'Estedad', system-ui, sans-serif";
  const baseVariables = isDark
      ? {
          primaryColor: '#8b5cf6',
          primaryTextColor: '#e9d5ff',
          primaryBorderColor: '#a78bfa',
          lineColor: '#c4b5fd',
          secondaryColor: '#a78bfa',
          tertiaryColor: '#c4b5fd',
          background: '#1f2937',
          mainBkgColor: '#1f2937',
          secondBkgColor: '#374151',
          textColor: '#f3f4f6',
          edgeLabelBackground: '#374151',
          fontFamily,
          fontSize: '14px',
          nodeBorder: '#a78bfa',
          nodeBkg: '#1f2937',
          defaultLinkColor: '#a78bfa',
        }
      : {
          primaryColor: '#7c3aed',
          primaryTextColor: '#4c1d95',
          primaryBorderColor: '#6d28d9',
          lineColor: '#6d28d9',
          secondaryColor: '#8b5cf6',
          tertiaryColor: '#a78bfa',
          background: '#ffffff',
          mainBkgColor: '#ffffff',
          secondBkgColor: '#f9fafb',
          textColor: '#1f2937',
          edgeLabelBackground: '#f3f4f6',
          fontFamily,
          fontSize: '14px',
          nodeBorder: '#7c3aed',
          nodeBkg: '#ffffff',
          defaultLinkColor: '#7c3aed',
        };

  return {
    ...MERMAID_EMBED_BASE_OPTIONS,
    theme,
    themeVariables: {
      ...baseVariables,
      ...extraThemeVariables,
    },
  };
}

/** Print/PDF Mermaid init — light theme with readable quadrant palette. */
export function buildMermaidExportInitOptions() {
  return buildMermaidInitOptions('default', { ...MERMAID_EXPORT_QUADRANT_THEME });
}

/** @deprecated Use buildMermaidInitOptions */
export const buildMermaidEmbedInitOptions = buildMermaidInitOptions;

let initializedTheme: string | null = null;
/** Bump when MERMAID_EMBED_BASE_OPTIONS change so HMR/clients re-apply gantt.useWidth etc. */
const MERMAID_INIT_OPTIONS_VERSION = 2;

/** Serialize mermaid.run/render — concurrent calls corrupt layout for beta diagram types. */
let renderChain: Promise<unknown> = Promise.resolve();

function enqueueMermaidRender<T>(fn: () => Promise<T>): Promise<T> {
  const run = renderChain.then(fn, fn);
  renderChain = run.then(
    () => undefined,
    () => undefined,
  );
  return run;
}

/** Off-screen host: must stay layout-visible; visibility:hidden breaks mermaid measurement. */
export function createMermaidRenderHost(): HTMLDivElement {
  const host = document.createElement('div');
  host.setAttribute('aria-hidden', 'true');
  host.style.cssText = [
    'position:fixed',
    'left:-10000px',
    'top:0',
    `width:${MERMAID_RENDER_HOST_WIDTH_PX}px`,
    `min-width:${MERMAID_RENDER_HOST_WIDTH_PX}px`,
    `height:${MERMAID_RENDER_HOST_HEIGHT_PX}px`,
    `min-height:${MERMAID_RENDER_HOST_HEIGHT_PX}px`,
    'overflow:hidden',
    'pointer-events:none',
    'opacity:0',
    'z-index:-1',
  ].join(';');
  document.body.appendChild(host);
  return host;
}

function ensureSvgViewBoxFromContent(svg: SVGSVGElement): void {
  const vb = svg.viewBox?.baseVal;
  if (vb && vb.width > 0 && vb.height > 0) return;

  try {
    const bbox = svg.getBBox();
    if (bbox.width > 0 && bbox.height > 0) {
      svg.setAttribute('viewBox', `${bbox.x} ${bbox.y} ${bbox.width} ${bbox.height}`);
      if (!svg.getAttribute('width')) svg.setAttribute('width', String(Math.ceil(bbox.width)));
      if (!svg.getAttribute('height')) svg.setAttribute('height', String(Math.ceil(bbox.height)));
    }
  } catch {
    // getBBox can fail before the SVG is attached
  }
}

export function isKnownMermaidLayoutError(message: string): boolean {
  return (
    message.includes('Could not find a suitable point for the given distance') ||
    message.includes('calcLabelPosition') ||
    message.includes('positionEdgeLabel') ||
    message.includes('Unable to render this Mermaid layout')
  );
}

/** Shared mermaid.js init for markdown viewer + PDF-aligned rendering. */
export function initializeMermaid(isDark: boolean): void {
  ensureUnicodeSafeBtoa();
  ensureDomJsonSafeForMermaid();
  const theme = isDark ? 'dark' : 'default';
  const initKey = `${theme}:v${MERMAID_INIT_OPTIONS_VERSION}`;
  if (initializedTheme === initKey) return;
  mermaid.initialize(buildMermaidInitOptions(theme));
  initializedTheme = initKey;
}

const BENIGN_MERMAID_CONSOLE =
  /has invalid endpoints and so it is impossible to draw|Could not find a suitable point for the given distance|calcLabelPosition|positionEdgeLabel|Unable to render this Mermaid layout|Error parsing/i;

function isBenignMermaidConsoleMessage(args: unknown[]): boolean {
  const msg = args.map(String).join(' ');
  return BENIGN_MERMAID_CONSOLE.test(msg);
}

/** @deprecated Use initializeMermaid */
export const initializeMermaidForMarkdown = initializeMermaid;

export function readMermaidSvgIntrinsicSize(svg: SVGSVGElement): { width: number; height: number } {
  const vb = svg.viewBox?.baseVal;
  const attrW = parseFloat(svg.getAttribute('width') || '');
  const attrH = parseFloat(svg.getAttribute('height') || '');

  let width = (vb && vb.width > 0 ? vb.width : 0) || (Number.isFinite(attrW) ? attrW : 0);
  let height = (vb && vb.height > 0 ? vb.height : 0) || (Number.isFinite(attrH) ? attrH : 0);

  if (!width || !height) {
    width = width || svg.scrollWidth || 0;
    height = height || svg.scrollHeight || 0;
  }

  if (!width || !height) {
    try {
      const box = svg.getBBox();
      width = width || box.width || 0;
      height = height || box.height || 0;
    } catch {
      // getBBox can fail before layout
    }
  }

  if (!width || !height) {
    const rect = svg.getBoundingClientRect();
    width = width || rect.width || 800;
    height = height || rect.height || 600;
  }

  return { width: Math.max(width, 1), height: Math.max(height, 1) };
}

const MERMAID_MIN_FIT_SCALE = 0.2;
/** Smallest scale allowed when fitting diagrams for PDF (tall flowcharts must shrink). */
const MERMAID_PRINT_MIN_FIT_SCALE = 0.02;

export type MermaidViewportFitLayout = 'screen' | 'print';

export interface MermaidViewportFitOptions {
  /**
   * `print` sizes the SVG directly (no CSS transform) so PDF pagination uses the
   * scaled box — transforms keep the pre-scale layout height and split diagrams.
   */
  layout?: MermaidViewportFitLayout;
}

/** Pure fit math shared by screen + print layout (unit-tested without DOM). */
export function computeMermaidViewportFitScale(
  intrinsicW: number,
  intrinsicH: number,
  maxWidth: number,
  maxHeight: number | undefined,
  userZoomPercent: number,
  layout: MermaidViewportFitLayout = 'screen',
): { fitScale: number; scale: number; scaledW: number; scaledH: number } {
  const isPrintLayout = layout === 'print';
  const padding = 24;
  const contentMaxWidth = Math.max(maxWidth - padding, 200);
  const contentMaxHeight = maxHeight ? Math.max(maxHeight - padding, 120) : undefined;

  const zoom = userZoomPercent / 100;
  let fitScale = Math.min(contentMaxWidth / intrinsicW, isPrintLayout ? Infinity : 1);
  if (contentMaxHeight) {
    fitScale = Math.min(fitScale, contentMaxHeight / intrinsicH, isPrintLayout ? Infinity : 1);
  }
  const minFitScale = isPrintLayout ? MERMAID_PRINT_MIN_FIT_SCALE : MERMAID_MIN_FIT_SCALE;
  if (fitScale < minFitScale) {
    fitScale = minFitScale;
  }

  const scale = fitScale * zoom;
  return {
    fitScale,
    scale,
    scaledW: intrinsicW * scale,
    scaledH: intrinsicH * scale,
  };
}

export function applyMermaidSvgViewportFit(
  svg: SVGSVGElement,
  inner: HTMLElement,
  host: HTMLElement,
  viewportWidth: number,
  userZoomPercent: number,
  viewportHeight?: number,
  options: MermaidViewportFitOptions = {},
): { width: number; height: number } {
  const isPrintLayout = options.layout === 'print';

  inner.style.transform = '';
  inner.style.height = '';
  inner.style.margin = '';
  inner.style.overflow = '';

  svg.style.transform = '';
  svg.style.maxWidth = 'none';
  svg.style.margin = '0 auto';
  svg.style.display = 'block';

  ensureSvgViewBoxFromContent(svg);

  let intrinsicW = 0;
  let intrinsicH = 0;
  const intrinsic = readMermaidSvgIntrinsicSize(svg);
  intrinsicW = intrinsic.width;
  intrinsicH = intrinsic.height;

  try {
    const bbox = svg.getBBox();
    if (bbox.width > 0 && bbox.height > 0) {
      intrinsicW = Math.max(intrinsicW, bbox.width);
      intrinsicH = Math.max(intrinsicH, bbox.height);
    }
  } catch {
    // ignore
  }

  const { scaledW, scaledH } = computeMermaidViewportFitScale(
    intrinsicW,
    intrinsicH,
    viewportWidth,
    viewportHeight,
    userZoomPercent,
    isPrintLayout ? 'print' : 'screen',
  );
  const scale = scaledH / intrinsicH;

  if (isPrintLayout) {
    inner.style.width = `${scaledW}px`;
    inner.style.height = `${scaledH}px`;
    inner.style.margin = '0 auto';
    inner.style.overflow = 'hidden';

    svg.style.width = `${scaledW}px`;
    svg.style.height = `${scaledH}px`;
    svg.style.maxWidth = `${scaledW}px`;
    svg.style.maxHeight = `${scaledH}px`;
    svg.style.transform = '';
    svg.style.transformOrigin = '';

    host.style.width = '100%';
    host.style.textAlign = 'center';
    host.style.minHeight = '0';
    host.style.height = `${Math.max(Math.ceil(scaledH), 1)}px`;
    host.style.maxHeight = viewportHeight ? `${viewportHeight}px` : '';
    host.style.overflow = 'hidden';
    host.style.pageBreakInside = 'avoid';
    host.style.breakInside = 'avoid';
  } else {
    inner.style.width = `${scaledW}px`;
    inner.style.height = `${scaledH}px`;
    inner.style.margin = '0 auto';
    inner.style.overflow = 'visible';

    svg.style.width = `${intrinsicW}px`;
    svg.style.height = `${intrinsicH}px`;
    svg.style.transform = `scale(${scale})`;
    svg.style.transformOrigin = '0 0';

    host.style.width = '100%';
    host.style.textAlign = 'center';
    host.style.minHeight = '120px';
    host.style.height = `${Math.max(Math.ceil(scaledH), 120)}px`;
    host.style.overflow = 'visible';
  }

  return { width: scaledW, height: scaledH };
}

function ensureRenderContainerSize(container: HTMLElement): void {
  container.style.width = `${MERMAID_RENDER_HOST_WIDTH_PX}px`;
  container.style.height = `${MERMAID_RENDER_HOST_HEIGHT_PX}px`;
  container.style.minWidth = `${MERMAID_RENDER_HOST_WIDTH_PX}px`;
  container.style.minHeight = `${MERMAID_RENDER_HOST_HEIGHT_PX}px`;
}

/** True when Mermaid gantt (or similar) measured a zero-width parent and produced an empty viewBox. */
export function isCollapsedMermaidSvg(svgMarkup: string): boolean {
  const viewBox = /viewBox\s*=\s*"([^"]+)"/i.exec(svgMarkup)?.[1];
  if (viewBox) {
    const parts = viewBox.trim().split(/[\s,]+/).map(Number);
    if (parts.length === 4 && Number.isFinite(parts[2]) && parts[2]! <= 0) {
      return true;
    }
  }
  return /max-width:\s*0(?:\.0+)?px/i.test(svgMarkup);
}

function withBenignConsoleSuppressed<T>(fn: () => Promise<T>): Promise<T> {
  const prevWarn = console.warn;
  const prevError = console.error;
  console.warn = (...args: unknown[]) => {
    if (isBenignMermaidConsoleMessage(args)) return;
    prevWarn.apply(console, args);
  };
  console.error = (...args: unknown[]) => {
    if (isBenignMermaidConsoleMessage(args)) return;
    prevError.apply(console, args);
  };
  return fn().finally(() => {
    console.warn = prevWarn;
    console.error = prevError;
  });
}

function assertNonCollapsedMermaidSvg(svgMarkup: string): void {
  if (isCollapsedMermaidSvg(svgMarkup)) {
    throw new Error(
      'Unable to render this Mermaid layout (zero-width diagram). Retrying with a fixed measurement host.',
    );
  }
}

async function renderMermaidWithRun(
  diagram: string,
  container: HTMLElement,
): Promise<{ svg: string }> {
  ensureRenderContainerSize(container);
  container.innerHTML = '';

  const node = document.createElement('div');
  node.className = 'mermaid';
  node.style.cssText = `width:${MERMAID_RENDER_HOST_WIDTH_PX}px;min-width:${MERMAID_RENDER_HOST_WIDTH_PX}px;height:100%;`;
  node.textContent = diagram;
  container.appendChild(node);

  await withBenignConsoleSuppressed(async () => {
    await mermaid.run({ nodes: [node], suppressErrors: false });
  });

  const svg = node.querySelector('svg');
  if (!svg) {
    throw new Error('Mermaid produced no SVG output');
  }

  improveIshikawaSvgLayout(svg);
  const markup = new XMLSerializer().serializeToString(svg);
  assertNonCollapsedMermaidSvg(markup);
  return { svg: markup };
}

async function renderMermaidWithRenderApi(
  id: string,
  diagram: string,
  container: HTMLElement,
): Promise<{ svg: string }> {
  ensureRenderContainerSize(container);
  const result = await withBenignConsoleSuppressed(() => mermaid.render(id, diagram, container));
  const svgEl = container.querySelector('svg');
  const markup = svgEl
    ? (() => {
        improveIshikawaSvgLayout(svgEl);
        return new XMLSerializer().serializeToString(svgEl);
      })()
    : result.svg || '';
  assertNonCollapsedMermaidSvg(markup);
  return { svg: markup };
}

function buildMermaidRenderAttempts(diagram: string): string[] {
  const trimmed = diagram.trim();
  const attempts = [trimmed];
  if (isMermaidFlowchartBody(trimmed)) {
    const flat = stripMermaidSubgraphs(trimmed);
    if (flat && flat !== trimmed) attempts.push(flat);
  }
  return [...new Set(attempts)];
}

export interface MermaidRenderResult {
  svg: string;
}

export interface MermaidRenderOptions {
  isDark?: boolean;
}

/** Render with mermaid.run (preferred) and retries for flowchart layout failures. */
export async function renderMermaidToSvg(
  id: string,
  diagram: string,
  container: HTMLElement,
  options?: MermaidRenderOptions,
): Promise<MermaidRenderResult> {
  return enqueueMermaidRender(async () => {
    ensureUnicodeSafeBtoa();
    ensureDomJsonSafeForMermaid();
    if (options?.isDark !== undefined) {
      initializeMermaid(options.isDark);
    }

    const attempts = buildMermaidRenderAttempts(diagram);
    let lastError: unknown;

    for (let i = 0; i < attempts.length; i++) {
      const source = attempts[i];
      const renderId = i === 0 ? id : `${id}-r${i}`;
      try {
        try {
          return await renderMermaidWithRun(source, container);
        } catch {
          return await renderMermaidWithRenderApi(renderId, source, container);
        }
      } catch (err) {
        lastError = err;
        const message = err instanceof Error ? err.message : String(err);
        if (!isKnownMermaidLayoutError(message) || i === attempts.length - 1) {
          throw err;
        }
      }
    }

    throw lastError instanceof Error ? lastError : new Error(String(lastError ?? 'Mermaid render failed'));
  });
}

/** @deprecated Use renderMermaidToSvg */
export async function renderMermaidDiagram(
  id: string,
  diagram: string,
  container: HTMLElement,
): Promise<{ svg: string }> {
  return renderMermaidToSvg(id, diagram, container);
}

/** Inline script for headless Chromium PDF export (bundled `node_modules/mermaid`). */
export function buildPdfMermaidInitScript(): string {
  const init = JSON.stringify(buildMermaidExportInitOptions());
  const quadrantFix = buildPdfMermaidQuadrantFixScript();
  return `
${quadrantFix}
(function () {
  if (typeof mermaid === 'undefined') return;
  mermaid.initialize(${init});
  function layoutIshikawa(svg) {
    if (!svg || svg.getAttribute('data-gradian-ishikawa-layout') === '1') return;
    var root = svg.querySelector('g.ishikawa') || svg.querySelector('.ishikawa');
    if (!root) return;
    var pairs = root.querySelectorAll(':scope > g.ishikawa-pair');
    var gap = ${ISHIKAWA_PAIR_GAP};
    var shift = 0;
    for (var i = 0; i < pairs.length; i++) {
      if (i > 0) shift += gap;
      if (!shift) continue;
      var prev = pairs[i].getAttribute('transform') || '';
      var m = /translate\\(\\s*([-\\.\\d]+)[\\s,]+([-\\.\\d]+)\\s*\\)/.exec(prev);
      var tx = m ? parseFloat(m[1]) || 0 : 0;
      pairs[i].setAttribute('transform', 'translate(' + (tx - shift) + ', 0)');
    }
    if (shift > 0) {
      var spine = root.querySelector('line.ishikawa-spine');
      if (spine) {
        var x1 = parseFloat(spine.getAttribute('x1') || '0');
        if (isFinite(x1)) spine.setAttribute('x1', String(x1 - shift));
      }
    }
    var headGroup = root.querySelector('.ishikawa-head-group');
    if (headGroup) {
      var label = headGroup.querySelector('.ishikawa-head-label');
      var headShape = headGroup.querySelector('.ishikawa-head');
      if (label && headShape) {
        try {
          var tb = label.getBBox();
          var minW = ${ISHIKAWA_HEAD_MIN_WIDTH};
          var padX = ${ISHIKAWA_HEAD_PAD_X};
          var padY = ${ISHIKAWA_HEAD_PAD_Y};
          var radius = ${ISHIKAWA_HEAD_RADIUS};
          var width = Math.max(minW, tb.width + padX * 2);
          var height = Math.max(tb.height + padY * 2, 48);
          var x = 0;
          var y = -height / 2;
          var r = Math.min(radius, width / 2, height / 2);
          var pathD = 'M ' + (x + r) + ' ' + y + ' H ' + (x + width - r) + ' Q ' + (x + width) + ' ' + y + ' ' + (x + width) + ' ' + (y + r) + ' V ' + (y + height - r) + ' Q ' + (x + width) + ' ' + (y + height) + ' ' + (x + width - r) + ' ' + (y + height) + ' H ' + (x + r) + ' Q ' + x + ' ' + (y + height) + ' ' + x + ' ' + (y + height - r) + ' V ' + (y + r) + ' Q ' + x + ' ' + y + ' ' + (x + r) + ' ' + y + ' Z';
          var existingPath = headShape.tagName === 'path' ? headShape : headShape.querySelector('path');
          if (existingPath) existingPath.setAttribute('d', pathD);
          var labelX = x + (width - tb.width) / 2 - tb.x;
          var labelY = -tb.y - tb.height / 2;
          label.setAttribute('transform', 'translate(' + labelX + ', ' + labelY + ')');
        } catch (e) {}
      }
    }
    // RTL cause labels: Mermaid uses text-anchor=end at the bone tip, which draws
    // Persian/Arabic into the arrow. Flip to start+rtl and nudge clear of the bone.
    var rtlRe = /[\\u0591-\\u07FF\\uFB1D-\\uFDFD\\uFE70-\\uFEFC]/;
    var alignGap = ${ISHIKAWA_ALIGN_LABEL_GAP};
    root.querySelectorAll('g.ishikawa-sub-group').forEach(function (group) {
      var alignLabel = group.querySelector('text.ishikawa-label.align');
      var bone = group.querySelector('line.ishikawa-sub-branch');
      if (!alignLabel || !bone) return;
      var content = alignLabel.textContent || '';
      if (!rtlRe.test(content)) return;
      alignLabel.setAttribute('text-anchor', 'start');
      alignLabel.setAttribute('direction', 'rtl');
      alignLabel.setAttribute('unicode-bidi', 'plaintext');
      try {
        var lb = alignLabel.getBBox();
        var bx1 = parseFloat(bone.getAttribute('x1') || '0');
        var bx2 = parseFloat(bone.getAttribute('x2') || '0');
        if (!isFinite(bx1) || !isFinite(bx2)) return;
        var boneLeft = Math.min(bx1, bx2);
        var overflow = lb.x + lb.width - (boneLeft - alignGap);
        if (overflow > 0.5) {
          var tm = /translate\\(\\s*([-\\.\\d]+)[\\s,]+([-\\.\\d]+)\\s*\\)/.exec(alignLabel.getAttribute('transform') || '');
          var tx = tm ? parseFloat(tm[1]) || 0 : 0;
          var ty = tm ? parseFloat(tm[2]) || 0 : 0;
          alignLabel.setAttribute('transform', 'translate(' + (tx - overflow) + ', ' + ty + ')');
        }
      } catch (e) {}
    });
    try {
      var bbox = svg.getBBox();
      if (bbox.width > 0 && bbox.height > 0) {
        var pad = 28;
        var x = bbox.x - pad, y = bbox.y - pad, w = bbox.width + pad * 2, h = bbox.height + pad * 2;
        svg.setAttribute('viewBox', x + ' ' + y + ' ' + w + ' ' + h);
        svg.setAttribute('width', String(Math.ceil(w)));
        svg.setAttribute('height', String(Math.ceil(h)));
      }
    } catch (e) {}
    svg.setAttribute('data-gradian-ishikawa-layout', '1');
  }
  function afterMermaid() {
    document.querySelectorAll('.mermaid svg, .markdown-mermaid-wrap svg').forEach(layoutIshikawa);
    fixAllMermaidQuadrantExportStyles();
  }
  var blocks = document.querySelectorAll('.mermaid');
  if (blocks.length) {
    var run = mermaid.run({ querySelector: '.mermaid', suppressErrors: false });
    if (run && typeof run.then === 'function') run.then(afterMermaid).catch(afterMermaid);
    else afterMermaid();
  }
})();
`;
}

/** Escape diagram text for safe HTML embedding in PDF marked renderer. */
export function escapeMermaidForHtmlEmbed(code: string): string {
  return code
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}
