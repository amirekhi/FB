import type { RefObject } from 'react';

function isMermaidReady(root: HTMLElement): boolean {
  const mermaidBlocks = root.querySelectorAll('.markdown-mermaid-wrap .mermaid');
  return (
    mermaidBlocks.length === 0 ||
    Array.from(mermaidBlocks).every((el) => el.querySelector('svg'))
  );
}

function isInfographicReady(root: HTMLElement): boolean {
  const wraps = root.querySelectorAll('.markdown-infographic-wrap');
  const reactEmbeds = root.querySelectorAll('[data-infographic]');
  if (wraps.length === 0 && reactEmbeds.length === 0) return true;

  // React infographic-components mark readiness with [data-infographic].
  if (reactEmbeds.length > 0) {
    return Array.from(reactEmbeds).every((el) => (el as HTMLElement).offsetHeight > 0);
  }

  // Legacy wraps (if any) may still host an SVG.
  return Array.from(wraps).every(
    (el) => el.querySelector('[data-infographic], svg') != null,
  );
}

/** Cytoscape GraphViewer embeds used for Mermaid flowcharts / cytoscape fences. */
function isGraphViewerReady(root: HTMLElement): boolean {
  const hosts = root.querySelectorAll('[data-gradian-graph-host]');
  if (hosts.length === 0) return true;
  return Array.from(hosts).every((host) => host.getAttribute('data-gradian-graph-ready') === 'true');
}

function isAnalyticsReady(root: HTMLElement): boolean {
  const embeds = root.querySelectorAll('[data-gradian-analytics-embed]');
  if (embeds.length === 0) return true;

  return Array.from(embeds).every((embed) => {
    if (embed.getAttribute('data-gradian-analytics-ready') !== 'true') return false;

    const canvases = embed.querySelectorAll('canvas');
    if (canvases.length === 0) return true;

    return Array.from(canvases).every((canvas) => canvas.width > 0 && canvas.height > 0);
  });
}

/**
 * Wait until the markdown preview article has rendered before printing / PDF snapshot.
 * Includes Mermaid SVG, React infographic embeds, analytics embeds, and GraphViewer (Cytoscape) canvases.
 * Also expands ```text / ```tree hierarchy embeds so collapsed branches appear in PDF.
 */
export async function waitForMarkdownPreviewReady(
  contentRootRef?: RefObject<HTMLElement | null>,
  timeoutMs = 10_000,
): Promise<HTMLElement | null> {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event('gradian:expand-print-trees'));
    // Allow React to commit expanded tree nodes before cloning.
    await new Promise<void>((resolve) => {
      requestAnimationFrame(() => {
        requestAnimationFrame(() => resolve());
      });
    });
  }

  const start = Date.now();

  while (Date.now() - start < timeoutMs) {
    const root =
      contentRootRef?.current ?? document.querySelector<HTMLElement>('article.prose');
    if (root) {
      if (isMermaidReady(root) && isInfographicReady(root) && isGraphViewerReady(root) && isAnalyticsReady(root)) {
        await new Promise<void>((resolve) => {
          requestAnimationFrame(() => {
            requestAnimationFrame(() => resolve());
          });
        });
        return root;
      }
    }
    await new Promise((resolve) => setTimeout(resolve, 50));
  }

  return contentRootRef?.current ?? document.querySelector<HTMLElement>('article.prose');
}
