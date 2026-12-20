import {
  extractFenceComponentType,
  stripFenceComponentType,
} from './fence-component-type.util';

export type UiFenceComponent =
  | 'insight-hero'
  | 'marquee-hero'
  | 'connected-carousel'
  | 'morphing-cards'
  | 'stacking-cards'
  | 'ticket-card'
  | 'features-9'
  | 'product-framework-cards'
  | 'quadrant'
  | 'value-proposition-canvas'
  | 'business-hierarchy'
  | 'business-model-canvas'
  | 'golden-circle'
  | 'persona'
  | 'floor-map'
  | 'metric-cards'
  | 'phase-roadmap'
  | 'visual-legend'
  | 'duration-bars'
  | 'styled-table'
  | 'logo'
  | 'logo-animation'
  | 'receipt-printer-thermal';

export function normalizeUiComponentToken(raw: string | undefined | null): UiFenceComponent | null {
  const token = (raw ?? '').trim().toLowerCase().replace(/_/g, '-');
  if (!token) return null;
  if (token === 'insight-hero' || token === 'insighthero') return 'insight-hero';
  if (token === 'marquee-hero' || token === 'marqueehero' || token === 'marquee') {
    return 'marquee-hero';
  }
  if (
    token === 'connected-carousel' ||
    token === 'connectedcarousel' ||
    token === 'calendly-carousel' ||
    token === 'calendlycarousel' ||
    token === 'story-carousel' ||
    token === 'storycarousel'
  ) {
    return 'connected-carousel';
  }
  if (
    token === 'morphing-cards' ||
    token === 'morphingcards' ||
    token === 'morphing-card-stack' ||
    token === 'morphingcardstack'
  ) {
    return 'morphing-cards';
  }
  if (
    token === 'stacking-cards' ||
    token === 'stackingcards' ||
    token === 'stacking-card' ||
    token === 'stackingcard'
  ) {
    return 'stacking-cards';
  }
  if (token === 'ticket-card' || token === 'ticketcard' || token === 'ticket') {
    return 'ticket-card';
  }
  if (
    token === 'features-9' ||
    token === 'features9' ||
    token === 'feature-9' ||
    token === 'features-panel'
  ) {
    return 'features-9';
  }
  if (
    token === 'product-framework-cards' ||
    token === 'productframeworkcards' ||
    token === 'product-framework' ||
    token === 'pm-framework-cards'
  ) {
    return 'product-framework-cards';
  }
  if (
    token === 'quadrant' ||
    token === 'quadrant-matrix' ||
    token === 'power-interest' ||
    token === 'powerinterest' ||
    token === 'stakeholder-matrix'
  ) {
    return 'quadrant';
  }
  if (
    token === 'value-proposition-canvas' ||
    token === 'valuepropositioncanvas' ||
    token === 'value-proposition' ||
    token === 'value-prop-canvas' ||
    token === 'valuepropcanvas' ||
    token === 'vpc' ||
    token === 'value-canvas' ||
    token === 'osterwalder-canvas' ||
    token === 'osterwalder'
  ) {
    return 'value-proposition-canvas';
  }
  if (
    token === 'business-hierarchy' ||
    token === 'businesshierarchy' ||
    token === 'hierarchy-stack' ||
    token === 'hierarchystack' ||
    token === 'product-hierarchy' ||
    token === 'producthierarchy' ||
    token === 'product-stack'
  ) {
    return 'business-hierarchy';
  }
  if (
    token === 'business-model-canvas' ||
    token === 'businessmodelcanvas' ||
    token === 'business-canvas' ||
    token === 'businesscanvas' ||
    token === 'bmc'
  ) {
    return 'business-model-canvas';
  }
  if (
    token === 'golden-circle' ||
    token === 'goldencircle' ||
    token === 'why-how-what' ||
    token === 'whyhowwhat' ||
    token === 'sinek-circle'
  ) {
    return 'golden-circle';
  }
  if (
    token === 'persona' ||
    token === 'personas' ||
    token === 'persona-board' ||
    token === 'personaboard' ||
    token === 'buyer-persona' ||
    token === 'buyer-personas'
  ) {
    return 'persona';
  }
  if (
    token === 'floor-map' ||
    token === 'floormap' ||
    token === 'floor-plan' ||
    token === 'floorplan' ||
    token === 'floor-map-builder'
  ) {
    return 'floor-map';
  }
  if (
    token === 'metric-cards' ||
    token === 'metriccards' ||
    token === 'metric-card' ||
    token === 'metriccard' ||
    token === 'kpi-cards' ||
    token === 'kpicards'
  ) {
    return 'metric-cards';
  }
  if (
    token === 'phase-roadmap' ||
    token === 'phaseroadmap' ||
    token === 'delivery-roadmap' ||
    token === 'deliveryroadmap' ||
    token === 'roadmap-phases' ||
    token === 'roadmapphases' ||
    token === 'phase-flow' ||
    token === 'phaseflow'
  ) {
    return 'phase-roadmap';
  }
  if (
    token === 'visual-legend' ||
    token === 'visuallegend' ||
    token === 'color-legend' ||
    token === 'colorlegend' ||
    token === 'benchmark-legend' ||
    token === 'benchmarklegend'
  ) {
    return 'visual-legend';
  }
  if (
    token === 'duration-bars' ||
    token === 'durationbars' ||
    token === 'horizontal-bars' ||
    token === 'horizontalbars' ||
    token === 'wall-clock-bars' ||
    token === 'wallclockbars'
  ) {
    return 'duration-bars';
  }
  if (
    token === 'styled-table' ||
    token === 'styledtable' ||
    token === 'scorecard-table' ||
    token === 'scorecardtable' ||
    token === 'benchmark-table' ||
    token === 'benchmarktable'
  ) {
    return 'styled-table';
  }
  if (token === 'logo' || token === 'gradian-logo' || token === 'brand-logo') {
    return 'logo';
  }
  if (
    token === 'logo-animation' ||
    token === 'logoanimation' ||
    token === 'liquid-glass-logo' ||
    token === 'liquidglasslogo' ||
    token === 'glass-logo-reveal' ||
    token === 'glasslogoreveal'
  ) {
    return 'logo-animation';
  }
  if (
    token === 'receipt-printer-thermal' ||
    token === 'receiptprinterthermal' ||
    token === 'thermal-printer' ||
    token === 'thermalprinter' ||
    token === 'receipt-printer' ||
    token === 'receiptprinter' ||
    token === 'thermal-receipt'
  ) {
    return 'receipt-printer-thermal';
  }
  return null;
}

/** Read component id after `ui` in a fenced code block (remark `data.meta` or className tail). */
export function extractUiFenceMeta(node: unknown): string | undefined {
  if (!node || typeof node !== 'object') return undefined;
  const n = node as {
    data?: { meta?: unknown };
    properties?: { className?: string | string[] };
  };
  if (n.data?.meta != null) {
    const meta = String(n.data.meta).trim();
    if (meta) return meta;
  }
  const className = n.properties?.className;
  const classNameStr = Array.isArray(className) ? className.join(' ') : String(className ?? '');
  const m = /language-ui\s+(.+)$/i.exec(classNameStr);
  if (m?.[1]) return m[1].trim();
  return undefined;
}

/** True when the fence language is a bare / meta / legacy UI tag (may need body `componentType:`). */
export function isUiFenceLanguage(language: string | undefined | null): boolean {
  const lang = (language ?? '').trim().toLowerCase();
  if (!lang) return false;
  if (lang === 'ui' || lang.startsWith('ui ') || lang.startsWith('ui-')) return true;
  return normalizeUiComponentToken(lang) != null;
}

/** Bare `componentType: canvas` is ambiguous — prefer VPC when sticky-note shape is present. */
function resolveAmbiguousCanvasToken(body: string | null | undefined): UiFenceComponent | null {
  const source = body ?? '';
  const looksLikeVpc =
    /\b(valueMap|valueProposition|customerSegment|customerProfile|productsAndServices|gainCreators|painRelievers|customerJobs)\b/i.test(
      source,
    );
  if (looksLikeVpc) return 'value-proposition-canvas';
  const looksLikeBmc =
    /\bblocks\s*:/i.test(source) ||
    /\b(keyPartners|keyActivities|valuePropositions|customerRelationships|revenueStreams|costStructure)\b/i.test(
      source,
    );
  if (looksLikeBmc) return 'business-model-canvas';
  return null;
}

/**
 * Resolve layout component from:
 * - preferred: ```ui + body first line `componentType:golden-circle`
 * - legacy: ```ui golden-circle / ```ui-golden-circle / remark meta
 * - legacy direct language tags: ```insight-hero
 */
export function resolveUiFenceComponent(
  language: string | undefined | null,
  fenceMeta?: string | null,
  body?: string | null,
): UiFenceComponent | null {
  const lang = (language ?? '').trim().toLowerCase();
  if (!lang) return null;

  if (lang.startsWith('ui ')) {
    const tail = lang.slice(3).trim();
    const token = tail.split(/\s+/)[0];
    const fromLang = normalizeUiComponentToken(token);
    if (fromLang) return fromLang;
    if ((token ?? '').toLowerCase().replace(/_/g, '-') === 'canvas') {
      return resolveAmbiguousCanvasToken(body);
    }
  }

  if (lang === 'ui') {
    const fromMeta = normalizeUiComponentToken(fenceMeta?.split(/\s+/)[0]);
    if (fromMeta) return fromMeta;
    const bodyType = extractFenceComponentType(body ?? '');
    const fromBody = normalizeUiComponentToken(bodyType);
    if (fromBody) return fromBody;
    if ((bodyType ?? '').toLowerCase().replace(/_/g, '-') === 'canvas') {
      return resolveAmbiguousCanvasToken(body);
    }
    return null;
  }

  if (lang.startsWith('ui-')) {
    const token = lang.slice(3);
    const fromLang = normalizeUiComponentToken(token);
    if (fromLang) return fromLang;
    if (token.replace(/_/g, '-') === 'canvas') {
      return resolveAmbiguousCanvasToken(body);
    }
    return null;
  }

  return normalizeUiComponentToken(lang);
}

/** YAML body without the routing `componentType:` line (for embed parsers). */
export function uiFenceYamlBody(source: string): string {
  return stripFenceComponentType(source);
}

export function isUiCodeBlock(
  language: string | undefined | null,
  fenceMeta?: string | null,
  body?: string | null,
): boolean {
  if (resolveUiFenceComponent(language, fenceMeta, body) != null) return true;
  // Bare ```ui during stream — treat as UI once componentType appears or immediately for routing.
  return (language ?? '').trim().toLowerCase() === 'ui';
}

export function uiFenceTitle(component: UiFenceComponent): string {
  return `ui ${component}`;
}
