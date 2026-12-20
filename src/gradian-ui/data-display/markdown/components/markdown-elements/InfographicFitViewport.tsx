'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { InfographicRenderer } from '@/app/(app)/ui/components/infographic-viewer/InfographicRenderer';
import { useInfographicViewportInteraction } from '@/gradian-ui/data-display/markdown/hooks/use-infographic-viewport-interaction';
import {
  finalizeInfographicSvg,
  infographicSyntaxHasRtl,
  resolveInfographicHostDir,
} from '@/gradian-ui/data-display/markdown/utils/infographic/infographic-rtl';
import { resolveInfographicLayoutVariant } from '@/gradian-ui/data-display/markdown/utils/infographic';
import {
  INFOGRAPHIC_COMPACT_SHELL_CLASS,
  resolveWebpageInfographicMaxAutoHeight,
} from '@/gradian-ui/data-display/markdown/utils/infographic/infographic-theme';
import {
  applyInfographicSvgFluidWidthFit,
  applyInfographicSvgViewportFit,
} from '@/gradian-ui/data-display/markdown/utils/infographic/infographic-svg-fit';
import { cn } from '@/gradian-ui/shared/utils';

export interface InfographicFitViewportProps {
  syntax: string;
  stream?: boolean;
  /** Fixed pixel height, `auto` to grow with content, or `fill` to use the parent flex area. */
  height?: number | 'fill' | 'auto';
  className?: string;
  hostRef?: React.RefObject<HTMLDivElement | null>;
  editable?: boolean;
  /** When set, fit content inside the viewport and apply user zoom (Mermaid-style). */
  userZoom?: number;
  onUserZoomChange?: (zoom: number) => void;
  /** Increment to reset pan (e.g. toolbar reset). */
  viewResetToken?: number;
  /** Fired after the infographic SVG is ready; also triggers layout refit. */
  onLoaded?: () => void;
  /** When false, content is clipped to the viewport instead of scrolling. */
  scrollable?: boolean;
  /** Enable pinch zoom and drag pan. Default true when `userZoom` is set. */
  interactive?: boolean;
  /** Clip fitted SVG to the host box (use in tight parents / presentation). */
  clipContent?: boolean;
  /** When true, syntax already includes theme configuration. */
  syntaxPreThemed?: boolean;
  /** Shell width; defaults to compact via InfographicRenderer. */
  variant?: 'default' | 'compact';
  fenceMeta?: string;
  fenceLanguage?: string;
  /**
   * Cap auto-height embeds so tall flow/sequence infographics do not dominate webpage scroll.
   * Uses viewport-relative max height (see `resolveWebpageInfographicMaxAutoHeight`).
   */
  capAutoHeight?: boolean;
  /**
   * Chat / tight embeds: avoid renderKey churn and aggressive resize reflow
   * that makes animated infographics flicker inside scroll containers.
   */
  stableEmbed?: boolean;
}

/**
 * Bounded container for markdown / dialog infographics.
 * With `userZoom`, scales SVG to fit the viewport like the Mermaid embed.
 * Always centers content horizontally and vertically in the viewport.
 */
export function InfographicFitViewport({
  syntax,
  stream = false,
  height = 500,
  className,
  hostRef: hostRefProp,
  editable = false,
  userZoom,
  onUserZoomChange,
  viewResetToken = 0,
  onLoaded,
  scrollable = false,
  interactive,
  clipContent = false,
  syntaxPreThemed = false,
  variant,
  fenceMeta,
  fenceLanguage,
  capAutoHeight = false,
  stableEmbed = false,
}: InfographicFitViewportProps) {
  const viewportRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const localHostRef = useRef<HTMLDivElement>(null);
  const hostRef = hostRefProp ?? localHostRef;
  const [renderKey, setRenderKey] = useState(0);
  const [contentHeight, setContentHeight] = useState<number | null>(null);
  const [internalZoom, setInternalZoom] = useState(userZoom ?? 100);
  const hostDir = resolveInfographicHostDir(syntax);
  const contentRtl = infographicSyntaxHasRtl(syntax);
  const autoHeight = height === 'auto';
  const fillHeight = height === 'fill';
  const zoomEnabled = userZoom !== undefined;
  const interactionEnabled = interactive ?? zoomEnabled;
  const effectiveZoom = onUserZoomChange ? (userZoom ?? 100) : internalZoom;
  /** Compact shell belongs on the viewport; renderer stays full-width of the fit host. */
  const shellVariant =
    variant ?? resolveInfographicLayoutVariant({ fenceMeta, fenceLanguage });

  useEffect(() => {
    if (userZoom !== undefined) {
      setInternalZoom(userZoom);
    }
  }, [userZoom]);

  const handleUserZoomChange = useCallback(
    (zoom: number) => {
      if (onUserZoomChange) {
        onUserZoomChange(zoom);
      } else {
        setInternalZoom(zoom);
      }
    },
    [onUserZoomChange],
  );

  const { pan, isPanning, bindViewport } = useInfographicViewportInteraction({
    enabled: interactionEnabled && zoomEnabled,
    editable,
    userZoom: effectiveZoom,
    onUserZoomChange: handleUserZoomChange,
    viewResetToken,
  });

  const viewportStyle: React.CSSProperties =
    height === 'fill'
      ? { height: '100%', minHeight: 0, flex: '1 1 0' }
      : height === 'auto'
        ? {
            height: contentHeight ?? 'auto',
            minHeight: contentHeight ?? 120,
          }
        : { height, minHeight: height };

  const applyLayout = useCallback(() => {
    if (!zoomEnabled) return;

    const viewport = viewportRef.current;
    const host = hostRef.current;
    if (!viewport || !host) return;

    const style = getComputedStyle(viewport);
    const padX = parseFloat(style.paddingLeft) + parseFloat(style.paddingRight);
    const padY = parseFloat(style.paddingTop) + parseFloat(style.paddingBottom);

    // Prefer layout width (unscaled). Do not inflate with getBoundingClientRect under CSS scale.
    const layoutW = viewport.clientWidth - padX;
    const viewportWidth = layoutW > 1 ? layoutW : Math.max(viewport.getBoundingClientRect().width - padX, 1);
    const measuredViewportHeight = Math.max(viewport.clientHeight - padY, 0);
    const viewportHeight =
      height === 'fill'
        ? Math.max(measuredViewportHeight, 120)
        : height === 'auto'
          ? undefined
          : typeof height === 'number'
            ? Math.max(measuredViewportHeight, height - padY, 120)
            : undefined;

    const reactRoot = host.querySelector<HTMLElement>('[data-infographic]');
    // Prefer React embeds even when they contain decorative nested SVGs
    // (venn, cylinders, mountains, dagre edges). Fitting those glyphs as if
    // they were an AntV canvas warps layout, overlaps nodes, and clips cards.
    if (reactRoot) {
      host.style.width = '100%';
      host.style.height = '';
      host.style.transformOrigin = 'top center';
      host.removeAttribute?.('data-infographic-fitted');

      // Use layout height (unscaled) so nested SVG transforms cannot inflate the measure.
      const measured = Math.ceil(
        Math.max(reactRoot.scrollHeight, reactRoot.offsetHeight) + padY,
      );

      const applyScaleToFit = (maxH: number) => {
        if (measured > maxH && measured > 0) {
          const scale = Math.max(0.45, maxH / measured);
          host.style.transform = `scale(${scale})`;
          host.style.width = `${100 / scale}%`;
        } else {
          host.style.transform = '';
        }
      };

      if (autoHeight) {
        const maxAutoHeight = capAutoHeight
          ? resolveWebpageInfographicMaxAutoHeight(
              typeof window !== 'undefined' ? window.innerHeight : undefined,
            )
          : undefined;
        const nextHeight =
          maxAutoHeight != null ? Math.min(measured, maxAutoHeight) : measured;
        // Scale down tall React embeds instead of clipping mid-card.
        if (maxAutoHeight != null) {
          applyScaleToFit(maxAutoHeight);
        } else {
          host.style.transform = '';
        }
        setContentHeight((prev) => {
          if (stableEmbed && prev != null && Math.abs(prev - nextHeight) <= 4) {
            return prev;
          }
          return nextHeight;
        });
      } else if (viewportHeight != null) {
        // Gallery / markdown fixed viewports: fit instead of truncating bottoms.
        applyScaleToFit(viewportHeight);
      } else {
        host.style.transform = '';
      }
      viewport.scrollLeft = 0;
      viewport.scrollTop = 0;
      return;
    }

    const svg = host.querySelector('svg');
    if (!svg) return;

    finalizeInfographicSvg(svg);

    // Auto-height + non-interactive (webpage embeds): fluid width avoids transform
    // layout overflow that parent overflow-x-clip then crops mid-card.
    const useFluidWidth = autoHeight && !interactionEnabled;
    const maxAutoHeight = capAutoHeight
      ? resolveWebpageInfographicMaxAutoHeight(
          typeof window !== 'undefined' ? window.innerHeight : undefined,
        )
      : undefined;
    const result = useFluidWidth
      ? applyInfographicSvgFluidWidthFit(svg, host, viewportWidth, effectiveZoom, {
          clipContent: true,
          maxHeight: maxAutoHeight,
        })
      : applyInfographicSvgViewportFit(
          svg,
          host,
          viewportWidth,
          effectiveZoom,
          viewportHeight,
          { clipContent },
        );
    if (autoHeight) {
      const nextHeight = Math.ceil(result.height + padY);
      setContentHeight((prev) => {
        if (stableEmbed && prev != null && Math.abs(prev - nextHeight) <= 4) {
          return prev;
        }
        return nextHeight;
      });
    }
    // Host geometry is always LTR — scroll origin is physical left.
    viewport.scrollLeft = 0;
    viewport.scrollTop = 0;
  }, [
    zoomEnabled,
    effectiveZoom,
    height,
    hostRef,
    autoHeight,
    clipContent,
    interactionEnabled,
    capAutoHeight,
    stableEmbed,
  ]);

  const handleLoaded = useCallback(() => {
    onLoaded?.();
    if (!stableEmbed) {
      setRenderKey((k) => k + 1);
    }
  }, [onLoaded, stableEmbed]);

  useEffect(() => {
    setContentHeight(null);
  }, [syntax]);

  useEffect(() => {
    if (!zoomEnabled) return;

    let cancelled = false;
    const runLayout = () => {
      if (!cancelled) applyLayout();
    };

    runLayout();
    const raf = window.requestAnimationFrame(runLayout);
    const t1 = window.setTimeout(runLayout, 50);
    const t2 = window.setTimeout(runLayout, stableEmbed ? 200 : 300);
    const t3 = stableEmbed ? undefined : window.setTimeout(runLayout, 800);
    const t4 = stableEmbed ? undefined : window.setTimeout(runLayout, 1600);

    const fontsReady = document.fonts?.ready;
    if (fontsReady) {
      fontsReady.then(runLayout).catch(() => undefined);
    }

    return () => {
      cancelled = true;
      window.cancelAnimationFrame(raf);
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      if (t3 !== undefined) window.clearTimeout(t3);
      if (t4 !== undefined) window.clearTimeout(t4);
    };
  }, [applyLayout, zoomEnabled, renderKey, stableEmbed]);

  useEffect(() => {
    if (!zoomEnabled) return;

    const viewport = viewportRef.current;
    if (!viewport) return;

    const onResize = () => applyLayout();
    window.addEventListener('resize', onResize);

    let resizeTimer: number | undefined;
    const observer =
      typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(() => {
            if (stableEmbed) {
              if (resizeTimer) window.clearTimeout(resizeTimer);
              resizeTimer = window.setTimeout(() => applyLayout(), 200);
              return;
            }
            applyLayout();
          })
        : null;
    observer?.observe(viewport);

    return () => {
      window.removeEventListener('resize', onResize);
      if (resizeTimer) window.clearTimeout(resizeTimer);
      observer?.disconnect();
    };
  }, [applyLayout, zoomEnabled, stableEmbed]);

  useEffect(() => {
    return bindViewport(viewportRef.current);
  }, [bindViewport, zoomEnabled, interactionEnabled]);

  return (
    <div
      ref={viewportRef}
      data-presentation-diagram-viewport={interactionEnabled ? '' : undefined}
      className={cn(
        'infographic-fit-viewport flex w-full min-h-0 min-w-0 max-w-full select-none items-center justify-center',
        shellVariant === 'compact' && INFOGRAPHIC_COMPACT_SHELL_CLASS,
        zoomEnabled
          ? cn(
              'relative touch-none px-2 py-3 sm:px-3 sm:py-4',
              clipContent || (autoHeight && !interactionEnabled)
                ? 'overflow-hidden'
                : scrollable
                  // Pair x-auto with y-hidden: CSS coerces overflow-y:visible → auto when x≠visible,
                  // which shows unwanted vertical scrollbars on webpage embeds.
                  ? 'overflow-x-auto overflow-y-hidden'
                  : autoHeight
                    ? 'overflow-visible'
                    : 'overflow-hidden',
              interactionEnabled && (isPanning ? 'cursor-grabbing' : 'cursor-grab'),
            )
          : 'overflow-hidden',
        stableEmbed
          ? 'infographic-stable-embed [contain:layout_paint]'
          : undefined,
        className,
      )}
      style={viewportStyle}
      title={
        interactionEnabled
          ? editable
            ? 'Drag to pan · Shift+drag on diagram · Pinch or use slider to zoom'
            : 'Drag to pan · Pinch or use slider to zoom'
          : undefined
      }
    >
      <div
        ref={stageRef}
        className={cn(
          'flex w-full max-w-full items-center justify-center',
          fillHeight || !clipContent ? 'min-h-full min-w-0' : 'min-h-0 min-w-0',
          fillHeight && 'h-full',
        )}
        style={
          zoomEnabled
            ? { transform: `translate(${pan.x}px, ${pan.y}px)` }
            : undefined
        }
      >
        <div
          ref={hostRef}
          className={cn(
            'markdown-infographic-wrap max-w-full font-sans',
            contentRtl && 'infographic-content-rtl',
            // Fluid auto-height embeds must fill width; shrink-0 is for transform/pan hosts.
            zoomEnabled && !(autoHeight && !interactionEnabled) ? 'shrink-0' : 'w-full min-w-0',
          )}
          dir={hostDir}
        >
          <InfographicRenderer
            syntax={syntax}
            stream={stream}
            editable={editable}
            onLoaded={handleLoaded}
            syntaxPreThemed={syntaxPreThemed}
            variant="default"
            fenceMeta={fenceMeta}
            fenceLanguage={fenceLanguage}
          />
        </div>
      </div>
    </div>
  );
}
