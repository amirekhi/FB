'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useTheme } from 'next-themes';
import { DiagramZoomToolbar } from './DiagramZoomToolbar';
import { CopyContent } from '@/gradian-ui/form-builder/form-elements/components/CopyContent';
import { sanitizeMermaidSvg } from '@/gradian-ui/shared/utils/html-sanitizer';
import { useLanguageStore } from '@/stores/language.store';
import { getDefaultLanguage, getT } from '@/gradian-ui/shared/utils/translation-utils';
import { TRANSLATION_KEYS } from '@/gradian-ui/shared/translations';
import { cn } from '@/gradian-ui/shared/utils';
import {
  applyMermaidSvgViewportFit,
  createMermaidRenderHost,
  initializeMermaid,
  isKnownMermaidLayoutError,
  prepareMermaidSource,
  renderMermaidToSvg,
} from '../../utils/mermaid';
import { useInfographicViewportInteraction } from '@/gradian-ui/data-display/markdown/hooks/use-infographic-viewport-interaction';
import { MermaidMarkdownExpandable } from './MermaidMarkdownExpandable';
import { MermaidMarkdownToolbar } from './MermaidMarkdownToolbar';

export interface MarkdownMermaidEmbedProps {
  diagram: string;
  className?: string;
  /** When true, render diagram body only (used inside maximize modal). */
  embedOnly?: boolean;
  /** When true, render only the SVG viewport — no toolbar, expand, or chrome (e.g. presentation slides). */
  contentOnly?: boolean;
  /** Enable pinch zoom and drag pan (e.g. presentation slides). */
  interactive?: boolean;
  userZoom?: number;
  onUserZoomChange?: (zoom: number) => void;
  /** Increment to reset pan (e.g. presentation reset button). */
  viewResetToken?: number;
}

function MermaidZoomToolbar({
  userZoom,
  onZoomChange,
  onResetZoom,
  onSavePng,
}: {
  userZoom: number;
  onZoomChange: (value: number) => void;
  onResetZoom: () => void;
  onSavePng: () => void;
}) {
  return (
    <DiagramZoomToolbar
      userZoom={userZoom}
      onZoomChange={onZoomChange}
      onResetZoom={onResetZoom}
      onSavePng={onSavePng}
    />
  );
}

function createOffscreenRenderHost(): HTMLDivElement {
  return createMermaidRenderHost();
}

/** Renders Mermaid via mermaid.js SVG (same engine as PDF export), with zoom toolbar. */
export function MarkdownMermaidEmbed({
  diagram,
  className,
  embedOnly = false,
  contentOnly = false,
  interactive = false,
  userZoom: userZoomProp,
  onUserZoomChange,
  viewResetToken = 0,
}: MarkdownMermaidEmbedProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const viewportRef = useRef<HTMLDivElement>(null);
  const renderGenerationRef = useRef(0);
  const { resolvedTheme } = useTheme();
  const language = useLanguageStore((s) => s.language) ?? getDefaultLanguage();
  const defaultLang = getDefaultLanguage();
  const [error, setError] = useState<string | null>(null);
  const [internalZoom, setInternalZoom] = useState(100);
  const [renderKey, setRenderKey] = useState(0);
  const isDark = resolvedTheme === 'dark';
  const userZoom = userZoomProp ?? internalZoom;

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
    enabled: interactive,
    userZoom,
    onUserZoomChange: handleUserZoomChange,
    viewResetToken,
  });

  const applyDiagramLayout = useCallback(() => {
    const host = containerRef.current;
    const viewport = viewportRef.current;
    const inner = host?.querySelector('.mermaid') as HTMLElement | null;
    const svg = inner?.querySelector('svg') as SVGSVGElement | null;
    if (!host || !viewport || !inner || !svg) return;

    const viewportWidth = Math.max(
      viewport.clientWidth,
      viewport.getBoundingClientRect().width,
      host.parentElement?.clientWidth ?? 0,
      320,
    );
    const viewportHeight = Math.max(
      viewport.clientHeight,
      viewport.getBoundingClientRect().height,
      host.parentElement?.clientHeight ?? 0,
      160,
    );

    applyMermaidSvgViewportFit(svg, inner, host, viewportWidth, userZoom, viewportHeight);
    viewport.scrollLeft = 0;
    viewport.scrollTop = 0;
  }, [userZoom]);

  useEffect(() => {
    initializeMermaid(isDark);
  }, [isDark]);

  useEffect(() => {
    if (!containerRef.current || !diagram.trim()) return;

    const generation = ++renderGenerationRef.current;
    let cancelled = false;
    setError(null);
    const host = containerRef.current;
    host.innerHTML = '';

    const offscreen = createOffscreenRenderHost();
    const id = `mermaid-md-${generation}-${Math.random().toString(36).slice(2, 7)}`;

    const prepared = prepareMermaidSource(diagram);

    renderMermaidToSvg(id, prepared, offscreen, { isDark })
      .then((result) => {
        if (cancelled || generation !== renderGenerationRef.current || !containerRef.current) {
          return;
        }
        const inner = document.createElement('div');
        inner.className = 'mermaid';
        inner.innerHTML = sanitizeMermaidSvg(result.svg || '');
        containerRef.current.innerHTML = '';
        containerRef.current.appendChild(inner);
        handleUserZoomChange(100);
        setRenderKey((k) => k + 1);
      })
      .catch((err: unknown) => {
        if (cancelled || generation !== renderGenerationRef.current) return;
        const message = err instanceof Error ? err.message : String(err);
        if (isKnownMermaidLayoutError(message)) {
          setError(getT(TRANSLATION_KEYS.MERMAID_LAYOUT_RENDER_FALLBACK_HINT, language, defaultLang));
        } else {
          setError(message || 'Failed to render diagram');
        }
        if (containerRef.current) {
          containerRef.current.innerHTML = '';
        }
      })
      .finally(() => {
        offscreen.remove();
      });

    return () => {
      cancelled = true;
    };
  }, [diagram, handleUserZoomChange, isDark, language, defaultLang]);

  useEffect(() => {
    if (error) return;

    let cancelled = false;
    const runLayout = () => {
      if (!cancelled) applyDiagramLayout();
    };

    runLayout();
    const raf = window.requestAnimationFrame(runLayout);
    const t1 = window.setTimeout(runLayout, 50);
    const t2 = window.setTimeout(runLayout, 300);

    const fontsReady = document.fonts?.ready;
    if (fontsReady) {
      fontsReady.then(runLayout).catch(() => undefined);
    }

    return () => {
      cancelled = true;
      window.cancelAnimationFrame(raf);
      window.clearTimeout(t1);
      window.clearTimeout(t2);
    };
  }, [applyDiagramLayout, error, renderKey]);

  useEffect(() => {
    if (error) return;
    const viewport = viewportRef.current;
    if (!viewport) return;

    const onResize = () => applyDiagramLayout();
    window.addEventListener('resize', onResize);

    const observer =
      typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(() => applyDiagramLayout())
        : null;
    observer?.observe(viewport);

    return () => {
      window.removeEventListener('resize', onResize);
      observer?.disconnect();
    };
  }, [applyDiagramLayout, error]);

  useEffect(() => {
    return bindViewport(viewportRef.current);
  }, [bindViewport, interactive]);

  const handleResetZoom = useCallback(() => {
    handleUserZoomChange(100);
  }, [handleUserZoomChange]);

  const handleSavePng = useCallback(() => {
    const svg = containerRef.current?.querySelector('svg');
    if (!svg) return;

    const clone = svg.cloneNode(true) as SVGSVGElement;
    const serializer = new XMLSerializer();
    const svgData = serializer.serializeToString(clone);
    const svgBlob = new Blob([svgData], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(svgBlob);
    const img = new Image();

    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = img.width || 800;
      canvas.height = img.height || 600;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        URL.revokeObjectURL(url);
        return;
      }
      ctx.fillStyle = isDark ? '#0f172a' : '#ffffff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0);
      URL.revokeObjectURL(url);
      canvas.toBlob((blob) => {
        if (!blob) return;
        const pngUrl = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = pngUrl;
        link.download = `Gradian_Diagram_${Date.now()}.png`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(pngUrl);
      }, 'image/png');
    };
    img.onerror = () => URL.revokeObjectURL(url);
    img.src = url;
  }, [isDark]);

  const zoomToolbar = (
    <MermaidZoomToolbar
      userZoom={userZoom}
      onZoomChange={handleUserZoomChange}
      onResetZoom={handleResetZoom}
      onSavePng={handleSavePng}
    />
  );

  const diagramViewport = (
    <div
      ref={viewportRef}
      data-presentation-diagram-viewport={interactive ? '' : undefined}
      className={cn(
        'relative w-full min-h-0 select-none',
        interactive
          ? cn(
              'h-full flex-1 touch-none overflow-hidden px-0 py-0',
              isPanning ? 'cursor-grabbing' : 'cursor-grab',
            )
          : 'overflow-x-auto px-3 py-4',
      )}
      title={interactive ? 'Drag to pan · Pinch or use slider to zoom' : undefined}
    >
      <div
        className={cn(
          'flex items-center justify-center',
          interactive && 'min-h-full min-w-full',
        )}
        style={interactive ? { transform: `translate(${pan.x}px, ${pan.y}px)` } : undefined}
      >
        <div
          ref={containerRef}
          className={cn('markdown-mermaid-wrap min-h-[120px]', interactive && 'shrink-0')}
          dir="ltr"
        />
      </div>
    </div>
  );

  if (error) {
    return (
      <div
        className={cn(
          'overflow-hidden rounded-xl border border-sky-200 dark:border-sky-800 bg-sky-50/80 dark:bg-sky-950/20 text-sky-700 dark:text-sky-300',
          className,
        )}
      >
        <div className="flex items-center justify-between gap-3 px-3 py-2" dir="ltr">
          <p className="text-sm font-medium">Mermaid: {error}</p>
          <CopyContent
            content={diagram}
            className="text-sky-700 hover:bg-sky-100 hover:text-sky-800 dark:text-sky-300 dark:hover:bg-sky-900/40 dark:hover:text-sky-200"
          />
        </div>
        <pre
          dir="ltr"
          className="font-mono border-t border-sky-200 dark:border-sky-800 bg-white/70 dark:bg-black/20 px-3 py-2 text-xs text-slate-800 dark:text-slate-200 whitespace-pre-wrap"
        >
          {diagram}
        </pre>
      </div>
    );
  }

  if (contentOnly) {
    return (
      <div className={cn('flex min-h-0 flex-1 flex-col', className)}>
        {diagramViewport}
      </div>
    );
  }

  if (embedOnly) {
    return (
      <div className={cn('flex flex-col', className)}>
        <MermaidMarkdownToolbar source={diagram}>{zoomToolbar}</MermaidMarkdownToolbar>
        {diagramViewport}
      </div>
    );
  }

  return (
    <MermaidMarkdownExpandable
      source={diagram}
      className={className}
      toolbarChildren={zoomToolbar}
      renderModalContent={() => <MarkdownMermaidEmbed diagram={diagram} embedOnly />}
    >
      {diagramViewport}
    </MermaidMarkdownExpandable>
  );
}
