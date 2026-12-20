'use client';

import { toPng } from 'html-to-image';
import { getNodesBounds, getViewportForBounds, type Node } from 'reactflow';

const EXPORT_PADDING = 48;
const MIN_EXPORT_SIDE = 320;
const MAX_EXPORT_SIDE = 4096;

function sanitizeFileName(raw: string): string {
  const cleaned = raw
    .trim()
    .replace(/[<>:"/\\|?*\u0000-\u001f]/g, '-')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
  return cleaned || 'flow-graph';
}

function triggerBrowserDownload(blob: Blob, fileName: string): void {
  const href = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = href;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(href);
}

function isFlowGraphChrome(node: HTMLElement): boolean {
  if (node.classList.contains('flow-graph-export-ignore')) return true;
  if (node.classList.contains('flow-graph-toolbar')) return true;
  if (node.classList.contains('react-flow__controls')) return true;
  if (node.classList.contains('react-flow__minimap')) return true;
  if (node.classList.contains('react-flow__attribution')) return true;
  if (node.classList.contains('react-flow__panel')) return true;
  // Dot-grid / decorative canvas background host
  if (node.getAttribute('aria-hidden') === 'true' && node.classList.contains('pointer-events-none')) {
    return true;
  }
  return false;
}

function resolveFlowRoot(element: HTMLElement): HTMLElement | null {
  if (element.classList.contains('flow-graph-container')) return element;
  return element.querySelector('.flow-graph-container') as HTMLElement | null;
}

function resolveViewport(root: HTMLElement): HTMLElement | null {
  return root.querySelector('.react-flow__viewport') as HTMLElement | null;
}

function clampSide(value: number): number {
  return Math.max(MIN_EXPORT_SIDE, Math.min(MAX_EXPORT_SIDE, Math.round(value)));
}

/** Avoid `fetch(dataUrl)` — large data: URLs often throw TypeError: Failed to fetch. */
function dataUrlToBlob(dataUrl: string): Blob {
  const comma = dataUrl.indexOf(',');
  if (comma < 0) {
    throw new Error('Invalid PNG data URL from flow graph capture.');
  }
  const header = dataUrl.slice(0, comma);
  const payload = dataUrl.slice(comma + 1);
  const mime = header.match(/:(.*?);/)?.[1] ?? 'image/png';
  const isBase64 = /;base64/i.test(header);
  const binary = isBase64 ? atob(payload) : decodeURIComponent(payload);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  return new Blob([bytes], { type: mime });
}

function buildCaptureOptions(options: {
  root: HTMLElement;
  nodes?: Node[];
  pixelRatio?: number;
}): {
  viewport: HTMLElement;
  capture: Parameters<typeof toPng>[1];
} {
  const { root, nodes = [], pixelRatio = Math.max(2, window.devicePixelRatio || 1) } = options;
  const viewport = resolveViewport(root);
  if (!viewport) {
    throw new Error('Flow graph viewport is not ready for PNG export.');
  }

  let width: number;
  let height: number;
  let transform: string | undefined;

  if (nodes.length > 0) {
    const bounds = getNodesBounds(nodes);
    width = clampSide(bounds.width + EXPORT_PADDING * 2);
    height = clampSide(bounds.height + EXPORT_PADDING * 2);
    const viewportTransform = getViewportForBounds(
      bounds,
      width,
      height,
      0.2,
      2,
      0.12,
    );
    transform = `translate(${viewportTransform.x}px, ${viewportTransform.y}px) scale(${viewportTransform.zoom})`;
  } else {
    const rect = viewport.getBoundingClientRect();
    width = clampSide(rect.width || root.clientWidth || MIN_EXPORT_SIDE);
    height = clampSide(rect.height || root.clientHeight || MIN_EXPORT_SIDE);
  }

  return {
    viewport,
    capture: {
      cacheBust: true,
      pixelRatio,
      backgroundColor: 'transparent',
      width,
      height,
      style: {
        width: `${width}px`,
        height: `${height}px`,
        background: 'transparent',
        backgroundColor: 'transparent',
        ...(transform ? { transform, transformOrigin: '0 0' } : {}),
      },
      filter: (node) => {
        if (!(node instanceof HTMLElement)) return true;
        return !isFlowGraphChrome(node);
      },
    },
  };
}

/**
 * Capture only nodes + edges (React Flow viewport), transparent background —
 * no dot grid, toolbar, minimap, or controls.
 * @see https://reactflow.dev/examples/misc/download-image
 */
export async function captureFlowGraphPngDataUrl(options: {
  root: HTMLElement;
  nodes?: Node[];
  pixelRatio?: number;
}): Promise<string> {
  const { viewport, capture } = buildCaptureOptions(options);
  return toPng(viewport, capture);
}

/** Export flow graph PNG from a host that contains `.flow-graph-container`. */
export async function exportFlowGraphElementAsPng(options: {
  element: HTMLElement;
  fileName: string;
  nodes?: Node[];
}): Promise<void> {
  const root = resolveFlowRoot(options.element);
  if (!root) {
    throw new Error('Flow graph container not found for PNG export.');
  }
  const dataUrl = await captureFlowGraphPngDataUrl({
    root,
    nodes: options.nodes,
  });
  const blob = dataUrlToBlob(dataUrl);
  triggerBrowserDownload(blob, `${sanitizeFileName(options.fileName)}.png`);
}

export function elementContainsFlowGraph(element: HTMLElement): boolean {
  return Boolean(resolveFlowRoot(element));
}
