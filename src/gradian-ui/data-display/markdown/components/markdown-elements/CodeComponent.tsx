'use client';

import React, { useState, useEffect } from 'react';
import dynamic from 'next/dynamic';
import { extractLanguage, extractLanguageFromNode, getCodeContent, isMarkdownFencedCodeBlock } from '../../utils/markdownComponentUtils';
import {
  estimateMermaidGraphEmbedHeight,
  isMermaidDiagramCodeBlock,
} from '../../utils/mermaid-flowchart-to-graph';
import { resolveMermaidRenderPlan } from '../../utils/mermaid/mermaid-route';
import {
  extractInfographicFenceMeta,
  isInfographicCodeBlock,
} from '../../utils/infographic/infographic-registry';
import { toInfographicComponentSource } from '@/gradian-ui/infographic-components';
import { sanitizeHtml, shouldPreviewHtmlDocument } from '@/gradian-ui/shared/utils/html-sanitizer';
import type { GraphNodeData, GraphEdgeData, GraphRecord } from '@/domains/graph-designer/types';
import type { MarkdownCodeBlockPrintMode } from '../MarkdownComponents';
import { resolveProgrammingLanguageFromFence } from '../../utils/programming-language-metadata';
import {
  extractGenoraFormFenceMeta,
  isGenoraFormCodeBlock,
} from '@/gradian-ui/schema-manager/utils/genora';
import { extractWebpageFenceMeta } from '@/domains/dynamic-webpage/utils/extract-webpage-fence-meta.util';
import { isWebpageCodeBlock } from '@/domains/dynamic-webpage/utils/is-webpage-code-block.util';
import { isAnalyticsCodeBlock } from '@/gradian-ui/analytics/analytics-embed/parse-analytics-fence.util';
import {
  isDashboardCodeBlock,
  parseDashboardFence,
} from '@/gradian-ui/analytics/analytics-embed/dashboard-component-render-url.util';
import { useMarkdownAnalyticsFenceContext } from '@/gradian-ui/analytics/analytics-embed/MarkdownAnalyticsFenceContext';
import { AnalyticsEmbedError } from '@/gradian-ui/analytics/analytics-embed/AnalyticsEmbedError';
import { MermaidMarkdownExpandable } from './MermaidMarkdownExpandable';
import { isAsciiTreeCodeBlock } from '../../utils/parse-ascii-tree.util';
import {
  extractUiFenceMeta,
  isUiFenceLanguage,
  resolveUiFenceComponent,
  uiFenceTitle,
  uiFenceYamlBody,
} from '../../utils/ui-fence.util';
import {
  hasStreamingIncompleteFenceMarker,
  stripStreamingIncompleteFenceMarker,
} from '../../utils/streaming-incomplete-fence';
import { canProgressiveRenderUiFence } from '../../utils/can-progressive-render-ui-fence.util';
import { canProgressiveRenderGenoraForm } from '../../utils/can-progressive-render-genora-form.util';
import { looksLikeFloorMapEmbedYaml } from '@/gradian-ui/3d/floor-map-builder/normalize-floor-map-input.util';

const EmbedSkeleton = ({ height = 280 }: { height?: number }) => (
  <div
    className="my-6 w-full min-w-0 max-w-full animate-pulse rounded-xl border border-border/60 bg-muted/40"
    style={{ height }}
  />
);

const CodeViewer = dynamic(
  () =>
    import('@/gradian-ui/shared/components/CodeViewer').then((m) => ({
      default: m.CodeViewer,
    })),
  { ssr: false, loading: () => <EmbedSkeleton height={160} /> },
);

const GraphViewer = dynamic(
  () =>
    import('@/domains/graph-designer/components/GraphViewer').then((m) => ({
      default: m.GraphViewer,
    })),
  { ssr: false, loading: () => <EmbedSkeleton height={320} /> },
);

const MarkdownMermaidEmbed = dynamic(
  () =>
    import('./MarkdownMermaidEmbed').then((m) => ({
      default: m.MarkdownMermaidEmbed,
    })),
  { ssr: false, loading: () => <EmbedSkeleton height={240} /> },
);

const MarkdownInfographicComponentEmbed = dynamic(
  () =>
    import('@/gradian-ui/infographic-components').then((m) => ({
      default: m.MarkdownInfographicComponentEmbed,
    })),
  { ssr: false, loading: () => <EmbedSkeleton height={420} /> },
);

const MarkdownGalleryEmbed = dynamic(
  () =>
    import('./MarkdownGalleryEmbed').then((m) => ({
      default: m.MarkdownGalleryEmbed,
    })),
  { ssr: false, loading: () => <EmbedSkeleton height={240} /> },
);

const MarkdownAsciiTreeEmbed = dynamic(
  () =>
    import('./MarkdownAsciiTreeEmbed').then((m) => ({
      default: m.MarkdownAsciiTreeEmbed,
    })),
  { ssr: false, loading: () => <EmbedSkeleton height={200} /> },
);

const MarkdownGenoraFormEmbed = dynamic(
  () =>
    import('./MarkdownGenoraFormEmbed').then((m) => ({
      default: m.MarkdownGenoraFormEmbed,
    })),
  { ssr: false, loading: () => <EmbedSkeleton height={240} /> },
);

const MarkdownWebpageEmbed = dynamic(
  () =>
    import('@/domains/dynamic-webpage/components/MarkdownWebpageEmbed').then((m) => ({
      default: m.MarkdownWebpageEmbed,
    })),
  { ssr: false, loading: () => <EmbedSkeleton height={240} /> },
);

const MarkdownAnalyticsEmbed = dynamic(
  () =>
    import('@/gradian-ui/analytics/analytics-embed/MarkdownAnalyticsEmbed').then((m) => ({
      default: m.MarkdownAnalyticsEmbed,
    })),
  { ssr: false, loading: () => <EmbedSkeleton height={280} /> },
);

const MarkdownDashboardEmbed = dynamic(
  () =>
    import('@/gradian-ui/analytics/analytics-embed/MarkdownDashboardEmbed').then((m) => ({
      default: m.MarkdownDashboardEmbed,
    })),
  { ssr: false, loading: () => <EmbedSkeleton height={280} /> },
);

const MarkdownDashboardEmbedSkeleton = dynamic(
  () =>
    import('@/gradian-ui/analytics/analytics-embed/MarkdownDashboardEmbedSkeleton').then((m) => ({
      default: m.MarkdownDashboardEmbedSkeleton,
    })),
  { ssr: false, loading: () => <EmbedSkeleton height={520} /> },
);

const MarkdownInsightHeroEmbed = dynamic(
  () =>
    import('@/domains/dynamic-webpage/components/MarkdownInsightHeroEmbed').then((m) => ({
      default: m.MarkdownInsightHeroEmbed,
    })),
  { ssr: false, loading: () => <EmbedSkeleton height={220} /> },
);

const MarkdownMarqueeHeroEmbed = dynamic(
  () =>
    import('@/domains/dynamic-webpage/components/MarkdownMarqueeHeroEmbed').then((m) => ({
      default: m.MarkdownMarqueeHeroEmbed,
    })),
  { ssr: false, loading: () => <EmbedSkeleton height={320} /> },
);

const MarkdownConnectedCarouselEmbed = dynamic(
  () =>
    import('@/domains/dynamic-webpage/components/MarkdownConnectedCarouselEmbed').then((m) => ({
      default: m.MarkdownConnectedCarouselEmbed,
    })),
  { ssr: false, loading: () => <EmbedSkeleton height={560} /> },
);

const MarkdownMorphingCardsEmbed = dynamic(
  () =>
    import('@/domains/dynamic-webpage/components/MarkdownMorphingCardsEmbed').then((m) => ({
      default: m.MarkdownMorphingCardsEmbed,
    })),
  { ssr: false, loading: () => <EmbedSkeleton height={260} /> },
);

const MarkdownStackingCardsEmbed = dynamic(
  () =>
    import('@/domains/dynamic-webpage/components/MarkdownStackingCardsEmbed').then((m) => ({
      default: m.MarkdownStackingCardsEmbed,
    })),
  { ssr: false, loading: () => <EmbedSkeleton height={480} /> },
);

const MarkdownTicketCardEmbed = dynamic(
  () =>
    import('@/domains/dynamic-webpage/components/MarkdownTicketCardEmbed').then((m) => ({
      default: m.MarkdownTicketCardEmbed,
    })),
  { ssr: false, loading: () => <EmbedSkeleton height={360} /> },
);

const MarkdownReceiptPrinterThermalEmbed = dynamic(
  () =>
    import('@/domains/dynamic-webpage/components/MarkdownReceiptPrinterThermalEmbed').then((m) => ({
      default: m.MarkdownReceiptPrinterThermalEmbed,
    })),
  { ssr: false, loading: () => <EmbedSkeleton height={480} /> },
);

const MarkdownFeatures9Embed = dynamic(
  () =>
    import('@/domains/dynamic-webpage/components/MarkdownFeatures9Embed').then((m) => ({
      default: m.MarkdownFeatures9Embed,
    })),
  { ssr: false, loading: () => <EmbedSkeleton height={640} /> },
);

const MarkdownProductFrameworkCardsEmbed = dynamic(
  () =>
    import('@/domains/dynamic-webpage/components/MarkdownProductFrameworkCardsEmbed').then((m) => ({
      default: m.MarkdownProductFrameworkCardsEmbed,
    })),
  { ssr: false, loading: () => <EmbedSkeleton height={520} /> },
);

const MarkdownQuadrantEmbed = dynamic(
  () =>
    import('@/domains/dynamic-webpage/components/MarkdownQuadrantEmbed').then((m) => ({
      default: m.MarkdownQuadrantEmbed,
    })),
  { ssr: false, loading: () => <EmbedSkeleton height={560} /> },
);

const MarkdownValuePropositionCanvasEmbed = dynamic(
  () =>
    import('@/domains/dynamic-webpage/components/MarkdownValuePropositionCanvasEmbed').then((m) => ({
      default: m.MarkdownValuePropositionCanvasEmbed,
    })),
  { ssr: false, loading: () => <EmbedSkeleton height={640} /> },
);

const MarkdownBusinessHierarchyEmbed = dynamic(
  () =>
    import('@/domains/dynamic-webpage/components/MarkdownBusinessHierarchyEmbed').then((m) => ({
      default: m.MarkdownBusinessHierarchyEmbed,
    })),
  { ssr: false, loading: () => <EmbedSkeleton height={720} /> },
);

const MarkdownBusinessModelCanvasEmbed = dynamic(
  () =>
    import('@/domains/dynamic-webpage/components/MarkdownBusinessModelCanvasEmbed').then((m) => ({
      default: m.MarkdownBusinessModelCanvasEmbed,
    })),
  { ssr: false, loading: () => <EmbedSkeleton height={720} /> },
);

const MarkdownGoldenCircleEmbed = dynamic(
  () =>
    import('@/domains/dynamic-webpage/components/MarkdownGoldenCircleEmbed').then((m) => ({
      default: m.MarkdownGoldenCircleEmbed,
    })),
  { ssr: false, loading: () => <EmbedSkeleton height={640} /> },
);

const MarkdownPersonaEmbed = dynamic(
  () =>
    import('@/domains/dynamic-webpage/components/MarkdownPersonaEmbed').then((m) => ({
      default: m.MarkdownPersonaEmbed,
    })),
  { ssr: false, loading: () => <EmbedSkeleton height={720} /> },
);

const MarkdownMetricCardsEmbed = dynamic(
  () =>
    import('@/domains/dynamic-webpage/components/MarkdownMetricCardsEmbed').then((m) => ({
      default: m.MarkdownMetricCardsEmbed,
    })),
  { ssr: false, loading: () => <EmbedSkeleton height={200} /> },
);

const MarkdownPhaseRoadmapEmbed = dynamic(
  () =>
    import('@/domains/dynamic-webpage/components/MarkdownPhaseRoadmapEmbed').then((m) => ({
      default: m.MarkdownPhaseRoadmapEmbed,
    })),
  { ssr: false, loading: () => <EmbedSkeleton height={720} /> },
);

const MarkdownVisualLegendEmbed = dynamic(
  () =>
    import('@/domains/dynamic-webpage/components/MarkdownVisualLegendEmbed').then((m) => ({
      default: m.MarkdownVisualLegendEmbed,
    })),
  { ssr: false, loading: () => <EmbedSkeleton height={240} /> },
);

const MarkdownDurationBarsEmbed = dynamic(
  () =>
    import('@/domains/dynamic-webpage/components/MarkdownDurationBarsEmbed').then((m) => ({
      default: m.MarkdownDurationBarsEmbed,
    })),
  { ssr: false, loading: () => <EmbedSkeleton height={200} /> },
);

const MarkdownStyledTableEmbed = dynamic(
  () =>
    import('@/domains/dynamic-webpage/components/MarkdownStyledTableEmbed').then((m) => ({
      default: m.MarkdownStyledTableEmbed,
    })),
  { ssr: false, loading: () => <EmbedSkeleton height={320} /> },
);

const MarkdownLogoEmbed = dynamic(
  () =>
    import('@/domains/dynamic-webpage/components/MarkdownLogoEmbed').then((m) => ({
      default: m.MarkdownLogoEmbed,
    })),
  { ssr: false, loading: () => <EmbedSkeleton height={120} /> },
);

const MarkdownLogoAnimationEmbed = dynamic(
  () =>
    import('@/domains/dynamic-webpage/components/MarkdownLogoAnimationEmbed').then((m) => ({
      default: m.MarkdownLogoAnimationEmbed,
    })),
  { ssr: false, loading: () => <EmbedSkeleton height={320} /> },
);

const MarkdownFloorMapEmbed = dynamic(
  () =>
    import('@/gradian-ui/3d/floor-map-builder').then((m) => ({
      default: m.MarkdownFloorMapEmbed,
    })),
  { ssr: false, loading: () => <EmbedSkeleton height={420} /> },
);

export interface CodeComponentProps {
  node?: any;
  inline?: boolean;
  className?: string;
  children: any;
  markdownLoadedTimestamp?: number;
  /** When true, render Mermaid as raw code to avoid parse errors from incomplete content (e.g. during streaming) */
  deferMermaid?: boolean;
  /** When true, show infographic blocks as raw code (e.g. during AI streaming). */
  deferInfographic?: boolean;
  /** When true, show genora-form blocks as raw code instead of inline forms. */
  deferGenoraForm?: boolean;
  /** When true, show webpage blocks as skeletons until streaming completes. */
  deferWebpage?: boolean;
  /** When true, show analytics blocks as skeleton until markdown streaming completes. */
  deferAnalytics?: boolean;
  /** When true, content is updating incrementally (e.g. streaming). Incomplete fences stay as code; complete ui/analytics fences still render. */
  isStreaming?: boolean;
  /** Screen uses CodeViewer; print uses wrapped light prose text when `prose-wrap`. */
  codeBlockPrintMode?: MarkdownCodeBlockPrintMode;
  [key: string]: any;
}

function KatexBlock({
  mathContent,
  isFenced,
}: {
  mathContent: string;
  isFenced: boolean;
}) {
  const [sanitizedHtml, setSanitizedHtml] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const { loadKatex } = await import('@/gradian-ui/formula-engine/utils/load-katex.util');
      const katex = await loadKatex();
      if (cancelled) return;
      try {
        const html = katex.renderToString(mathContent, {
          throwOnError: false,
          strict: false,
          displayMode: isFenced,
        });
        setSanitizedHtml(
          sanitizeHtml(html, {
            tags: [
              'span',
              'math',
              'mi',
              'mo',
              'mn',
              'mtext',
              'mspace',
              'ms',
              'mfrac',
              'msqrt',
              'mroot',
              'mstyle',
              'merror',
              'mpadded',
              'mphantom',
              'mfenced',
              'menclose',
              'msub',
              'msup',
              'msubsup',
              'munder',
              'mover',
              'munderover',
              'mmultiscripts',
              'mtable',
              'mlabeledtr',
              'mtr',
              'mtd',
              'maligngroup',
              'malignmark',
              'mgroup',
              'mrow',
              'maction',
            ],
            attributes: ['class', 'style', 'data-*'],
          }),
        );
      } catch (error) {
        console.warn('KaTeX rendering error:', error);
        setSanitizedHtml(null);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [isFenced, mathContent]);

  if (!sanitizedHtml) {
    if (!isFenced) {
      return (
        <span className="katex-inline" suppressHydrationWarning>
          {mathContent}
        </span>
      );
    }
    return (
      <div className="my-4 w-full text-center katex-display" suppressHydrationWarning>
        <code className="text-sm">{mathContent}</code>
      </div>
    );
  }

  if (!isFenced) {
    return (
      <span dir="ltr" className="katex-inline">
        <span dangerouslySetInnerHTML={{ __html: sanitizedHtml }} suppressHydrationWarning />
      </span>
    );
  }

  return (
    <div dir="ltr" className="my-4 w-full text-center katex-display">
      <div dangerouslySetInnerHTML={{ __html: sanitizedHtml }} suppressHydrationWarning />
    </div>
  );
}

export function CodeComponent({
  node,
  inline,
  className,
  children,
  markdownLoadedTimestamp,
  deferMermaid = false,
  deferInfographic = false,
  deferGenoraForm = false,
  deferWebpage = false,
  deferAnalytics = false,
  isStreaming = false,
  codeBlockPrintMode = 'code-viewer',
  ...props
}: CodeComponentProps) {
  const { markdownEditable, nextAnalyticsFenceIndex, nextDashboardFenceIndex, onAnalyticsFenceSourceChange, onDashboardFenceSourceChange } =
    useMarkdownAnalyticsFenceContext();

  // Extract language from className
  let language = extractLanguage(className);

  // Fallback: try to get language from node properties
  if (!language) {
    language = extractLanguageFromNode(node);
  }

  const codeContent = getCodeContent(children);

  // Normalize language for case-insensitive matching
  const normalizedLanguage = language?.toLowerCase();

  // react-markdown v9+ no longer passes `inline`; treat only real fences as blocks.
  const isFenced = isMarkdownFencedCodeBlock({
    inline,
    className,
    language,
    code: codeContent,
  });

  // Full HTML documents (even if the fence language is wrong) → sandboxed preview.
  const trimmedHtmlCandidate = codeContent.replace(/\n$/, '').trim();
  if (isFenced && shouldPreviewHtmlDocument(trimmedHtmlCandidate)) {
    return (
      <div className="my-4">
        <CodeViewer
          code={trimmedHtmlCandidate}
          programmingLanguage="html"
          title="HTML preview"
        />
      </div>
    );
  }

  // Render LaTeX/Math code blocks with KaTeX
  if (normalizedLanguage === 'latex' || normalizedLanguage === 'math' || normalizedLanguage === 'katex') {
    const mathContent = codeContent.trim();
    if (!mathContent) {
      return null;
    }
    return <KatexBlock mathContent={mathContent} isFenced={isFenced} />;
  }

  // Existing dashboard tiles by URL or dashboardId+componentId
  if (isFenced && isDashboardCodeBlock(normalizedLanguage)) {
    const trimmedCode = codeContent.replace(/\n$/, '').trim();
    const dashboardFenceIndex = nextDashboardFenceIndex();
    if (deferAnalytics || isStreaming) {
      const parsedFence = trimmedCode ? parseDashboardFence(trimmedCode) : null;
      if (parsedFence?.ok) {
        return (
          <div className="not-prose font-sans my-6 w-full min-w-0 max-w-full">
            <MarkdownDashboardEmbedSkeleton componentId={parsedFence.ref.componentId} />
          </div>
        );
      }
      return (
        <div className="my-4 w-full min-w-0 max-w-full">
          <EmbedSkeleton height={520} />
        </div>
      );
    }
    if (!trimmedCode) {
      return (
        <div className="not-prose my-4 w-full min-w-0 max-w-full">
          <AnalyticsEmbedError message="Dashboard embed is empty." />
        </div>
      );
    }
    return (
      <div className="not-prose font-sans my-6 w-full min-w-0 max-w-full">
        <MarkdownDashboardEmbed
          source={trimmedCode}
          markdownEditable={markdownEditable}
          dashboardFenceIndex={dashboardFenceIndex}
          onDashboardFenceSourceChange={onDashboardFenceSourceChange}
        />
      </div>
    );
  }

  // Analytics chart tiles (YAML → ChartWrapper / IndicatorTile).
  // Complete fences render during stream (inline data); incomplete auto-closed fences wait.
  // Also accepts mislabeled ```yaml / unlabeled fences that look like analytics chart YAML.
  if (isFenced && isAnalyticsCodeBlock(normalizedLanguage, codeContent.replace(/\n$/, '').trim())) {
    const incompleteStreamFence = hasStreamingIncompleteFenceMarker(codeContent);
    const trimmedCode = (
      incompleteStreamFence
        ? stripStreamingIncompleteFenceMarker(codeContent)
        : codeContent
    )
      .replace(/\n$/, '')
      .trim();
    const analyticsFenceIndex = nextAnalyticsFenceIndex();
    if (deferAnalytics || incompleteStreamFence) {
      return (
        <div className="my-4 w-full min-w-0 max-w-full">
          {incompleteStreamFence && trimmedCode ? (
            <CodeViewer code={trimmedCode} programmingLanguage="yaml" title="analytics" />
          ) : (
            <div className="h-[280px] animate-pulse rounded-xl border border-border/60 bg-muted/40" />
          )}
        </div>
      );
    }
    if (!trimmedCode) {
      return (
        <div className="not-prose my-4 w-full min-w-0 max-w-full">
          <AnalyticsEmbedError message="Analytics YAML is empty." />
        </div>
      );
    }
    return (
      <div className="not-prose font-sans my-6 w-full min-w-0 max-w-full">
        <MarkdownAnalyticsEmbed
          source={trimmedCode}
          markdownEditable={markdownEditable}
          analyticsFenceIndex={analyticsFenceIndex}
          onAnalyticsFenceSourceChange={onAnalyticsFenceSourceChange}
        />
      </div>
    );
  }

  // Genora form schema / values fences → inline SchemaFormWrapper.
  // Complete fences render during stream; incomplete fences progressive-render once DSL/meta is valid.
  if (isFenced && isGenoraFormCodeBlock(normalizedLanguage)) {
    const incompleteStreamFence = hasStreamingIncompleteFenceMarker(codeContent);
    const trimmedCode = (
      incompleteStreamFence
        ? stripStreamingIncompleteFenceMarker(codeContent)
        : codeContent
    )
      .replace(/\n$/, '')
      .trim();
    const fenceMeta = extractGenoraFormFenceMeta(node);
    if (
      deferGenoraForm ||
      (incompleteStreamFence && !canProgressiveRenderGenoraForm(trimmedCode, fenceMeta))
    ) {
      return (
        <div className="my-4">
          <CodeViewer
            code={trimmedCode}
            programmingLanguage="yaml"
            title="genora-form"
            // App Builder / deferred fences: keep DSL available but collapsed by default.
            initialLineNumbers={6}
            scrollable={false}
          />
        </div>
      );
    }
    return (
      <div className="not-prose font-sans my-6 w-full min-w-0 max-w-full">
        <MarkdownGenoraFormEmbed source={trimmedCode} fenceMeta={fenceMeta} />
      </div>
    );
  }

  // Dynamic webpage YAML blocks
  if (isFenced && isWebpageCodeBlock(normalizedLanguage, codeContent.replace(/\n$/, '').trim())) {
    const trimmedCode = codeContent.replace(/\n$/, '').trim();
    const fenceMeta = extractWebpageFenceMeta(node);
    const streaming = deferWebpage || isStreaming;
    return (
      <div className="my-6 w-full min-w-0 max-w-full">
        <MarkdownWebpageEmbed
          source={trimmedCode}
          isStreaming={streaming}
          webpageId={fenceMeta.webpageId}
        />
      </div>
    );
  }

  // Expandable image gallery fences
  if (isFenced && normalizedLanguage === 'gallery') {
    const trimmedCode = codeContent.replace(/\n$/, '').trim();
    if (!trimmedCode) return null;
    return (
      <div className="not-prose my-6 w-full min-w-0 max-w-full">
        <MarkdownGalleryEmbed source={trimmedCode} />
      </div>
    );
  }

  // Plain ```yaml / ```yml floor plans (input or solver output) → interactive map
  if (
    isFenced &&
    (normalizedLanguage === 'yaml' || normalizedLanguage === 'yml') &&
    looksLikeFloorMapEmbedYaml(codeContent.replace(/\n$/, '').trim())
  ) {
    const trimmedCode = codeContent.replace(/\n$/, '').trim();
    if (!trimmedCode) return null;
    if (isStreaming) {
      return (
        <div className="my-4">
          <CodeViewer code={trimmedCode} programmingLanguage="yaml" title="floor-map" />
        </div>
      );
    }
    return (
      <div className="not-prose font-sans my-6 w-full min-w-0 max-w-full">
        <MarkdownFloorMapEmbed source={trimmedCode} />
      </div>
    );
  }

  // Layout UI: ```ui + body `componentType:…` (legacy ```ui golden-circle still works)
  // Complete fences render during stream; incomplete fences progressive-render once YAML validates.
  const uiFenceMeta = extractUiFenceMeta(node);
  if (isFenced && isUiFenceLanguage(language)) {
    const incompleteStreamFence = hasStreamingIncompleteFenceMarker(codeContent);
    const trimmedCode = (
      incompleteStreamFence
        ? stripStreamingIncompleteFenceMarker(codeContent)
        : codeContent
    )
      .replace(/\n$/, '')
      .trim();
    if (!trimmedCode) return null;
    const uiComponent = resolveUiFenceComponent(language, uiFenceMeta, trimmedCode);
    if (!uiComponent) {
      return (
        <div className="my-4">
          <CodeViewer code={trimmedCode} programmingLanguage="yaml" title="ui" />
        </div>
      );
    }
    const yamlBody = uiFenceYamlBody(trimmedCode);
    const fenceTitle = uiFenceTitle(uiComponent);
    if (
      incompleteStreamFence &&
      !canProgressiveRenderUiFence(uiComponent, yamlBody)
    ) {
      return (
        <div className="my-4">
          <CodeViewer code={trimmedCode} programmingLanguage="yaml" title={fenceTitle} />
        </div>
      );
    }
    return (
      <div className="not-prose font-sans my-6 w-full min-w-0 max-w-full">
        {uiComponent === 'insight-hero' ? (
          <MarkdownInsightHeroEmbed source={yamlBody} />
        ) : uiComponent === 'marquee-hero' ? (
          <MarkdownMarqueeHeroEmbed source={yamlBody} />
        ) : uiComponent === 'connected-carousel' ? (
          <MarkdownConnectedCarouselEmbed source={yamlBody} />
        ) : uiComponent === 'morphing-cards' ? (
          <MarkdownMorphingCardsEmbed source={yamlBody} />
        ) : uiComponent === 'stacking-cards' ? (
          <MarkdownStackingCardsEmbed source={yamlBody} />
        ) : uiComponent === 'features-9' ? (
          <MarkdownFeatures9Embed source={yamlBody} />
        ) : uiComponent === 'product-framework-cards' ? (
          <MarkdownProductFrameworkCardsEmbed source={yamlBody} />
        ) : uiComponent === 'quadrant' ? (
          <MarkdownQuadrantEmbed source={yamlBody} />
        ) : uiComponent === 'value-proposition-canvas' ? (
          <MarkdownValuePropositionCanvasEmbed source={yamlBody} />
        ) : uiComponent === 'business-hierarchy' ? (
          <MarkdownBusinessHierarchyEmbed source={yamlBody} />
        ) : uiComponent === 'business-model-canvas' ? (
          <MarkdownBusinessModelCanvasEmbed source={yamlBody} />
        ) : uiComponent === 'golden-circle' ? (
          <MarkdownGoldenCircleEmbed source={yamlBody} />
        ) : uiComponent === 'persona' ? (
          <MarkdownPersonaEmbed source={yamlBody} />
        ) : uiComponent === 'floor-map' ? (
          <MarkdownFloorMapEmbed source={yamlBody} />
        ) : uiComponent === 'metric-cards' ? (
          <MarkdownMetricCardsEmbed source={yamlBody} />
        ) : uiComponent === 'phase-roadmap' ? (
          <MarkdownPhaseRoadmapEmbed source={yamlBody} />
        ) : uiComponent === 'visual-legend' ? (
          <MarkdownVisualLegendEmbed source={yamlBody} />
        ) : uiComponent === 'duration-bars' ? (
          <MarkdownDurationBarsEmbed source={yamlBody} />
        ) : uiComponent === 'styled-table' ? (
          <MarkdownStyledTableEmbed source={yamlBody} />
        ) : uiComponent === 'logo' ? (
          <MarkdownLogoEmbed source={yamlBody} />
        ) : uiComponent === 'logo-animation' ? (
          <MarkdownLogoAnimationEmbed source={yamlBody} />
        ) : uiComponent === 'receipt-printer-thermal' ? (
          <MarkdownReceiptPrinterThermalEmbed source={yamlBody} />
        ) : (
          <MarkdownTicketCardEmbed source={yamlBody} />
        )}
      </div>
    );
  }

  // ASCII / box-drawing hierarchy trees (```text / ```tree) → modern tree viewer
  // Render during stream too once the fence looks like a tree (partial trees still parse).
  if (isFenced && isAsciiTreeCodeBlock(normalizedLanguage, codeContent.replace(/\n$/, ''))) {
    const trimmedCode = codeContent.replace(/\n$/, '');
    return (
      <div className="not-prose font-sans my-6 w-full min-w-0 max-w-full">
        <MarkdownAsciiTreeEmbed source={trimmedCode} />
      </div>
    );
  }

  // React infographic components (```infographic / ```infographic-component)
  if (isFenced && isInfographicCodeBlock(normalizedLanguage, codeContent.replace(/\n$/, '').trim())) {
    const trimmedCode = codeContent.replace(/\n$/, '').trim();
    const fenceMeta = extractInfographicFenceMeta(node);
    const fenceLanguage = language || undefined;
    const source = toInfographicComponentSource(trimmedCode, {
      fenceMeta,
      fenceLanguage,
    });
    if (deferInfographic) {
      return (
        <div className="my-4">
          <CodeViewer code={source} programmingLanguage="infographic" title="infographic" />
        </div>
      );
    }
    return (
      <div className="my-6 w-full min-w-0 max-w-full not-prose">
        <MarkdownInfographicComponentEmbed source={source} />
      </div>
    );
  }

  // Mermaid diagrams: flowcharts → GraphViewer when conversion succeeds; all other types → bundled mermaid.js.
  // During stream, incomplete fences carry a marker (temporary ``` close) — keep those as code until the real fence lands.
  if (isFenced && isMermaidDiagramCodeBlock(normalizedLanguage, codeContent.replace(/\n$/, '').trim())) {
    const incompleteStreamFence = hasStreamingIncompleteFenceMarker(codeContent);
    const plan = resolveMermaidRenderPlan(
      incompleteStreamFence ? stripStreamingIncompleteFenceMarker(codeContent) : codeContent,
    );
    if (plan) {
      if (deferMermaid || incompleteStreamFence) {
        return (
          <div className="my-4">
            <CodeViewer code={plan.prepared} programmingLanguage="mermaid" title="mermaid" />
          </div>
        );
      }

      if (plan.mode === 'graph') {
        const graphData = { nodes: plan.conversion.nodes, edges: plan.conversion.edges };
        const embedHeight = estimateMermaidGraphEmbedHeight(
          plan.conversion.nodes.length,
          plan.conversion.layout,
        );
        return (
          <div className="my-6 w-full min-w-0 max-w-full">
            <MermaidMarkdownExpandable
              source={plan.prepared}
              renderModalContent={() => (
                <GraphViewer
                  data={graphData}
                  layout={plan.conversion.layout}
                  height="75dvh"
                  mermaidSource={plan.prepared}
                />
              )}
            >
              <GraphViewer
                data={graphData}
                layout={plan.conversion.layout}
                height={embedHeight}
                mermaidSource={plan.prepared}
              />
            </MermaidMarkdownExpandable>
          </div>
        );
      }

      return (
        <div className="my-6 w-full min-w-0 max-w-full overflow-x-auto">
          {plan.conversion && !plan.conversion.ok && (
            <p className="mb-2 text-sm text-amber-700 dark:text-amber-300">
              Graph conversion unavailable ({plan.conversion.error}). Showing Mermaid SVG.
            </p>
          )}
          <MarkdownMermaidEmbed diagram={plan.mermaidDiagram} />
        </div>
      );
    }
  }

  // Render Cytoscape graphs (case-insensitive check for 'cytoscape' or 'cytoscape json')
  if (isFenced && (normalizedLanguage === 'cytoscape' || normalizedLanguage === 'cytoscape json')) {
    const jsonContent = codeContent.replace(/\n$/, '').trim();
    if (jsonContent) {
      let graphData: { nodes: GraphNodeData[]; edges: GraphEdgeData[] } | GraphRecord | null = null;
      let parseError: string | null = null;

      try {
        const parsed = JSON.parse(jsonContent);

        if (parsed.nodes && Array.isArray(parsed.nodes) && parsed.edges && Array.isArray(parsed.edges)) {
          if ('id' in parsed && 'createdAt' in parsed) {
            graphData = parsed as GraphRecord;
          } else {
            graphData = {
              nodes: parsed.nodes as GraphNodeData[],
              edges: parsed.edges as GraphEdgeData[],
            };
          }
        } else {
          parseError = 'Invalid graph data format. Expected { nodes: [], edges: [] } or a full GraphRecord.';
        }
      } catch (error) {
        parseError = `Failed to parse graph JSON: ${error instanceof Error ? error.message : 'Invalid JSON'}`;
      }

      if (parseError) {
        return (
          <div className="my-4 p-4 border border-red-300 dark:border-red-700 rounded-lg bg-red-50 dark:bg-red-900/20">
            <p className="text-sm text-red-800 dark:text-red-200">{parseError}</p>
          </div>
        );
      }

      if (graphData) {
        return (
          <div className="my-6">
            <GraphViewer data={graphData} />
          </div>
        );
      }
    }
  }

  // Render code blocks with CodeViewer (screen) and optional prose wrap for print
  if (isFenced && language) {
    const content = codeContent.replace(/\n$/, '');
    const resolvedLanguage = resolveProgrammingLanguageFromFence(language);
    if (codeBlockPrintMode === 'prose-wrap') {
      return (
        <div className="my-4">
          <CodeViewer
            code={content}
            programmingLanguage={resolvedLanguage.codeViewerSlug}
            title={resolvedLanguage.label}
            enablePrintLightTheme
          />
        </div>
      );
    }
    return (
      <div className="my-4">
        <CodeViewer code={content} programmingLanguage={language} title={language} />
      </div>
    );
  }

  // Render inline code
  return (
    <code
      className="bg-slate-100 dark:bg-slate-700/50 dark:border dark:border-slate-600/50 px-1.5 py-0.5 rounded text-sm font-mono text-slate-900 dark:text-slate-100 dark:shadow-sm wrap-break-word overflow-wrap-anywhere"
      {...props}
    >
      {children}
    </code>
  );
}
