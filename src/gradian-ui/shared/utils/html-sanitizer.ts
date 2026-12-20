/**
 * HTML Sanitization Utility
 * Uses DOMPurify to sanitize HTML content and prevent XSS attacks
 * Note: DOMPurify only works in browser environments, so we skip sanitization on the server
 */

import type { Config } from 'dompurify';

// Lazy load DOMPurify only in browser environment
let DOMPurify: any = null;

function getDOMPurify() {
  if (typeof window === 'undefined') {
    return null;
  }
  
  if (!DOMPurify) {
    try {
      // Dynamic import for browser-only usage
      DOMPurify = require('dompurify');
      // Handle both default export and named export
      if (DOMPurify.default) {
        DOMPurify = DOMPurify.default;
      }
    } catch (error) {
      console.warn('DOMPurify not available:', error);
      return null;
    }
  }
  
  return DOMPurify;
}

/**
 * Sanitize HTML content using DOMPurify
 * @param html - HTML string to sanitize
 * @param allowList - Optional list of allowed tags/attributes (default: safe markdown tags)
 * @returns Sanitized HTML string
 */
export function sanitizeHtml(
  html: string,
  allowList?: {
    tags?: string[];
    attributes?: string[];
  }
): string {
  if (!html || typeof html !== 'string') {
    return '';
  }

  // On server-side, return HTML as-is (will be sanitized on client)
  if (typeof window === 'undefined') {
    return html;
  }

  const purify = getDOMPurify();
  if (!purify || typeof purify.sanitize !== 'function') {
    // Fallback: return HTML as-is if DOMPurify is not available
    console.warn('DOMPurify.sanitize is not available, returning unsanitized HTML');
    return html;
  }

  // Default configuration for markdown content (safe tags only)
  const defaultConfig: Config = {
    ALLOWED_TAGS: [
      'span', 'code', 'pre', 'strong', 'em', 'del', 'br',
      'p', 'div', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6',
      'ul', 'ol', 'li', 'blockquote', 'a', 'img'
    ],
    ALLOWED_ATTR: ['class', 'href', 'src', 'alt', 'title'],
    ALLOW_DATA_ATTR: false,
    KEEP_CONTENT: true,
  };

  // Custom configuration if allowList provided
  const config: Config = allowList
    ? {
        ...defaultConfig,
        ALLOWED_TAGS: allowList.tags || defaultConfig.ALLOWED_TAGS,
        ALLOWED_ATTR: allowList.attributes || defaultConfig.ALLOWED_ATTR,
      }
    : defaultConfig;

  // Sanitize HTML (convert TrustedHTML to string if needed)
  const sanitized = purify.sanitize(html, config);
  return typeof sanitized === 'string' ? sanitized : String(sanitized);
}

/**
 * Sanitize a full HTML document (e.g. content starting with `<!DOCTYPE html>`).
 * Uses DOMPurify whole-document mode and strips executable / framing vectors.
 */
export function sanitizeHtmlDocument(html: string): string {
  if (!html || typeof html !== 'string') {
    return '';
  }

  if (typeof window === 'undefined') {
    return html;
  }

  const purify = getDOMPurify();
  if (!purify || typeof purify.sanitize !== 'function') {
    console.warn('DOMPurify.sanitize is not available, returning unsanitized HTML');
    return html;
  }

  const sanitized = purify.sanitize(html, {
    WHOLE_DOCUMENT: true,
    FORBID_TAGS: ['script', 'iframe', 'object', 'embed', 'base', 'form'],
    FORBID_ATTR: ['srcdoc'],
    ALLOW_DATA_ATTR: false,
    ADD_TAGS: ['style', 'link', 'meta'],
    ADD_ATTR: [
      'charset',
      'content',
      'http-equiv',
      'name',
      'property',
      'rel',
      'type',
      'media',
      'sizes',
      'href',
      'crossorigin',
    ],
  });
  return typeof sanitized === 'string' ? sanitized : String(sanitized);
}

/** True when `code` looks like a full HTML document (DOCTYPE-prefixed). */
export function isHtmlDocumentCode(code: string | undefined | null): boolean {
  if (!code || typeof code !== 'string') {
    return false;
  }
  return /^\s*<!DOCTYPE\s+html\b/i.test(code);
}

/**
 * Next.js / SPA shells need scripts + `/_next` assets to become a real page.
 * Static preview would only show a Suspense spinner (often without CSS animation).
 */
export function isClientHydrationHtmlShell(code: string | undefined | null): boolean {
  if (!code || typeof code !== 'string') {
    return false;
  }
  return (
    /\/_next\//i.test(code) ||
    /__next_f\b/i.test(code) ||
    /__NEXT_DATA__/i.test(code) ||
    /BAILOUT_TO_CLIENT_SIDE_RENDERING/i.test(code)
  );
}

/** Whether CodeViewer should render a sandboxed HTML preview instead of source. */
export function shouldPreviewHtmlDocument(code: string | undefined | null): boolean {
  return isHtmlDocumentCode(code) && !isClientHydrationHtmlShell(code);
}

export const HTML_DOCUMENT_PREVIEW_CSS_PATH = '/styles/html-document-preview.css';
/** Full Estedad (Latin + Persian) with absolute font URLs for srcdoc iframes. */
export const HTML_DOCUMENT_ESTEDAD_CSS_PATH = '/fonts/estedad/estedad-html-preview.css';

export const HTML_DOCUMENT_ESTEDAD_FONT_STACK =
  "'Estedad', ui-sans-serif, system-ui, -apple-system, 'Segoe UI', sans-serif";

/** Trailing override so AI `<style>` blocks cannot replace Estedad. */
export const HTML_DOCUMENT_FORCE_ESTEDAD_CSS = `
html, body, button, input, select, textarea,
h1, h2, h3, h4, h5, h6, p, li, a, span, div, label, td, th, section, article, nav, header, footer, main {
  font-family: ${HTML_DOCUMENT_ESTEDAD_FONT_STACK} !important;
}
code, kbd, pre, samp {
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, 'Liberation Mono', 'Courier New', monospace !important;
}
`.trim();

const HTML_PREVIEW_BASE_CSS = `
html, body { height: 100%; margin: 0; }
.animate-spin { animation: code-viewer-html-spin 1s linear infinite; }
@keyframes code-viewer-html-spin { to { transform: rotate(360deg); } }
.min-h-0 { min-height: 0; }
.h-8 { height: 2rem; }
.w-8 { width: 2rem; }
.overflow-y-auto { overflow-y: auto; }
.antialiased { -webkit-font-smoothing: antialiased; -moz-osx-font-smoothing: grayscale; }
`;

/** Strip dangerous vectors from CSS inside AI-authored `<style>` blocks. */
export function sanitizeStyleBlockContent(css: string): string {
  if (!css || typeof css !== 'string') {
    return '';
  }

  let out = css;
  out = out.replace(/@import\b[^;]*;?/gi, '');
  out = out.replace(/expression\s*\(/gi, '');
  out = out.replace(/javascript\s*:/gi, '');
  out = out.replace(/-moz-binding\s*:/gi, '');
  out = out.replace(/behavior\s*:/gi, '');
  out = out.replace(/<!--/g, '').replace(/-->/g, '');
  // Prefer Estedad over AI-picked webfonts / system stacks.
  out = out.replace(
    /font-family\s*:\s*[^;}{]+/gi,
    `font-family: ${HTML_DOCUMENT_ESTEDAD_FONT_STACK}`,
  );
  return out;
}

function sanitizeDocumentStyleTags(html: string): string {
  return html.replace(/<style\b([^>]*)>([\s\S]*?)<\/style>/gi, (_match, attrs, content) => {
    const safe = sanitizeStyleBlockContent(String(content ?? ''));
    return `<style${attrs}>${safe}</style>`;
  });
}

/** Strip executable vectors; preserve and sanitize AI-authored `<style>` blocks. */
export function stripAiDocumentAssets(html: string): string {
  if (!html || typeof html !== 'string') {
    return '';
  }

  let out = html;
  out = out.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '');
  out = out.replace(/<link\b[^>]*>/gi, '');
  out = out.replace(/<meta\b[^>]*\bhttp-equiv=["']refresh["'][^>]*>/gi, '');
  out = out.replace(/\son\w+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, '');
  out = out.replace(/\sstyle\s*=\s*("[^"]*"|'[^']*')/gi, '');
  out = out.replace(
    /\s(href|src|xlink:href)\s*=\s*("javascript:[^"]*"|'javascript:[^']*'|javascript:[^\s>]+)/gi,
    '',
  );
  return sanitizeDocumentStyleTags(out);
}

function buildGradianPreviewHeadInjection(): string {
  return [
    `<link rel="stylesheet" href="${HTML_DOCUMENT_ESTEDAD_CSS_PATH}" data-gradian-html-preview="true" />`,
    `<link rel="stylesheet" href="${HTML_DOCUMENT_PREVIEW_CSS_PATH}" data-gradian-html-preview="true" />`,
  ].join('\n');
}

function appendForceEstedadStyle(html: string): string {
  const forceTag = `<style data-gradian-html-preview="true">${HTML_DOCUMENT_FORCE_ESTEDAD_CSS}</style>`;
  if (/<\/body>/i.test(html)) {
    return html.replace(/<\/body>/i, `${forceTag}</body>`);
  }
  return `${html}${forceTag}`;
}

function injectPreviewAssets(html: string, extraInlineCss: string): string {
  const styleTag = `<style data-gradian-html-preview="true">${extraInlineCss}</style>`;
  const headInjection = `${buildGradianPreviewHeadInjection()}\n${styleTag}`;

  let out: string;
  if (/<\/head>/i.test(html)) {
    out = html.replace(/<\/head>/i, `${headInjection}</head>`);
  } else if (/<body\b/i.test(html)) {
    out = html.replace(/<body\b[^>]*>/i, (open) => `${open}${headInjection}`);
  } else {
    out = `${headInjection}${html}`;
  }
  return appendForceEstedadStyle(out);
}

function cssEscapeClassName(value: string): string {
  if (typeof CSS !== 'undefined' && typeof CSS.escape === 'function') {
    return CSS.escape(value);
  }
  return value.replace(/([^a-zA-Z0-9_-])/g, '\\$1');
}

function unescapeTailwindArbitraryValue(value: string): string {
  return value
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&')
    .replace(/_/g, ' ');
}

/** Build CSS for Tailwind arbitrary utilities present in the HTML (e.g. bg-[...]). */
export function buildArbitraryTailwindPreviewCss(html: string): string {
  const rules: string[] = [];
  const seen = new Set<string>();

  const pushRule = (className: string, declaration: string) => {
    if (seen.has(className)) return;
    seen.add(className);
    rules.push(`.${cssEscapeClassName(className)} { ${declaration} }`);
  };

  for (const match of html.matchAll(/\bbg-\[([^\]]+)\]/g)) {
    const raw = match[1] ?? '';
    const className = `bg-[${raw}]`;
    pushRule(className, `background-image: ${unescapeTailwindArbitraryValue(raw)};`);
  }

  for (const match of html.matchAll(/\btext-\[([^\]]+)\]/g)) {
    const raw = match[1] ?? '';
    const className = `text-[${raw}]`;
    const value = unescapeTailwindArbitraryValue(raw);
    // CSS variables from the host app are unavailable in the iframe — use a readable fallback.
    const color = value.startsWith('var(') ? '#94a3b8' : value;
    pushRule(className, `color: ${color};`);
  }

  return rules.join('\n');
}

/**
 * Sanitize + inject preview CSS so static documents keep layout/animations without
 * loading external `/_next` stylesheets or running scripts.
 */
export function buildSafeHtmlDocumentPreview(html: string): string {
  const stripped = stripAiDocumentAssets(html);
  const sanitized = sanitizeHtmlDocument(stripped);
  if (!sanitized) {
    return '';
  }

  const withoutBrokenAssetLinks = sanitized.replace(
    /<link\b[^>]*\bhref=["']\/_next\/[^"']*["'][^>]*>/gi,
    '',
  );

  const previewCss = [
    HTML_PREVIEW_BASE_CSS.trim(),
    buildArbitraryTailwindPreviewCss(withoutBrokenAssetLinks),
  ]
    .filter(Boolean)
    .join('\n');

  return injectPreviewAssets(withoutBrokenAssetLinks, previewCss);
}

/** Server-safe preview builder (no DOMPurify); used for shareable HTML preview pages. */
export function buildSafeHtmlDocumentPreviewServer(html: string): string {
  const stripped = stripAiDocumentAssets(html);
  if (!stripped.trim()) {
    return '';
  }

  const previewCss = [
    HTML_PREVIEW_BASE_CSS.trim(),
    buildArbitraryTailwindPreviewCss(stripped),
  ]
    .filter(Boolean)
    .join('\n');

  return injectPreviewAssets(stripped, previewCss);
}

const MERMAID_SVG_ALLOWED_TAGS = [
  'svg', 'g', 'path', 'circle', 'ellipse', 'line', 'polyline', 'polygon',
  'rect', 'text', 'tspan', 'textPath', 'foreignObject', 'defs', 'marker', 'use',
  'style', 'title', 'desc', 'switch', 'clipPath', 'mask', 'pattern', 'image',
  'symbol', 'linearGradient', 'radialGradient', 'stop', 'filter',
  'feGaussianBlur', 'feOffset', 'feBlend', 'feFlood', 'feComposite', 'feMerge',
  'feMergeNode', 'feColorMatrix', 'feDropShadow',
  // foreignObject fallback / label content
  'div', 'span', 'p', 'br', 'label',
] as const;

const MERMAID_SVG_ALLOWED_ATTR = [
  'class', 'id', 'width', 'height', 'viewBox', 'xmlns', 'xmlns:xlink', 'xmlns:xhtml',
  'x', 'y', 'x1', 'y1', 'x2', 'y2', 'cx', 'cy', 'r', 'rx', 'ry', 'd', 'points', 'fill',
  'stroke', 'stroke-width', 'stroke-linecap', 'stroke-linejoin',
  'stroke-dasharray', 'stroke-dashoffset', 'stroke-opacity', 'fill-opacity', 'fill-rule',
  'transform', 'opacity', 'font-family', 'font-size', 'font-weight', 'text-anchor',
  'dominant-baseline', 'alignment-baseline', 'href', 'xlink:href', 'style',
  'preserveAspectRatio', 'clip-path', 'clip-rule', 'marker-end', 'marker-start', 'marker-mid',
  'marker-width', 'marker-height', 'refX', 'refY', 'orient', 'offset', 'stop-color',
  'stop-opacity', 'gradientUnits', 'gradientTransform', 'dy', 'dx', 'display', 'overflow',
  'textLength', 'lengthAdjust', 'requiredFeatures', 'role', 'aria-label',
] as const;

/** XHTML label markup mermaid puts inside `<foreignObject>` (state, mindmap, journey, requirement, …). */
const MERMAID_FOREIGN_OBJECT_HTML_TAGS = ['div', 'span', 'p', 'br', 'label'] as const;
const MERMAID_FOREIGN_OBJECT_HTML_ATTR = ['class', 'style', 'xmlns'] as const;
const MERMAID_FOREIGN_OBJECT_PLACEHOLDER_ATTR = 'data-mermaid-fo-ph';

function sanitizeSvgWithConfig(svg: string, config: Config): string {
  if (!svg || typeof svg !== 'string') {
    return '';
  }

  if (typeof window === 'undefined') {
    return svg;
  }

  const purify = getDOMPurify();
  if (!purify || typeof purify.sanitize !== 'function') {
    console.warn('DOMPurify.sanitize is not available, returning unsanitized SVG');
    return svg;
  }

  const sanitized = purify.sanitize(svg, config);
  return typeof sanitized === 'string' ? sanitized : String(sanitized);
}

/**
 * DOMPurify strips XHTML inside SVG `<foreignObject>` even when div/span/p are allowlisted.
 * Mermaid state/mindmap/journey/requirement labels rely on that markup — preserve via placeholder.
 */
function sanitizeMermaidSvgPreservingForeignObjectLabels(svg: string, purify: { sanitize: (dirty: string, config?: Config) => unknown }): string {
  const foreignObjectInnerHtml: string[] = [];

  const protectedSvg = svg.replace(
    /<foreignObject([^>]*)>([\s\S]*?)<\/foreignObject>/gi,
    (_match, attrs: string, inner: string) => {
      const idx = foreignObjectInnerHtml.length;
      const cleanedInner = purify.sanitize(inner, {
        ALLOWED_TAGS: [...MERMAID_FOREIGN_OBJECT_HTML_TAGS],
        ALLOWED_ATTR: [...MERMAID_FOREIGN_OBJECT_HTML_ATTR],
        ALLOW_DATA_ATTR: false,
        KEEP_CONTENT: true,
      });
      foreignObjectInnerHtml.push(typeof cleanedInner === 'string' ? cleanedInner : String(cleanedInner));
      return `<foreignObject${attrs} ${MERMAID_FOREIGN_OBJECT_PLACEHOLDER_ATTR}="${idx}"></foreignObject>`;
    },
  );

  const cleanedSvg = purify.sanitize(protectedSvg, {
    ALLOWED_TAGS: [...MERMAID_SVG_ALLOWED_TAGS],
    ALLOWED_ATTR: [...MERMAID_SVG_ALLOWED_ATTR, MERMAID_FOREIGN_OBJECT_PLACEHOLDER_ATTR],
    ALLOW_DATA_ATTR: false,
    KEEP_CONTENT: true,
  });
  const cleanedSvgString = typeof cleanedSvg === 'string' ? cleanedSvg : String(cleanedSvg);

  return cleanedSvgString.replace(
    new RegExp(
      `<foreignObject([^>]*?)\\s${MERMAID_FOREIGN_OBJECT_PLACEHOLDER_ATTR}="(\\d+)"([^>]*)><\\/foreignObject>`,
      'gi',
    ),
    (_match, attrsStart: string, idx: string, attrsEnd: string) =>
      `<foreignObject${attrsStart}${attrsEnd}>${foreignObjectInnerHtml[Number(idx)] ?? ''}</foreignObject>`,
  );
}

/**
 * Sanitize SVG content (for Mermaid diagrams)
 * @param svg - SVG string to sanitize
 * @returns Sanitized SVG string
 */
export function sanitizeSvg(svg: string): string {
  return sanitizeSvgWithConfig(svg, {
    ALLOWED_TAGS: [...MERMAID_SVG_ALLOWED_TAGS],
    ALLOWED_ATTR: [...MERMAID_SVG_ALLOWED_ATTR],
    ALLOW_DATA_ATTR: false,
    KEEP_CONTENT: true,
    NAMESPACE: 'http://www.w3.org/2000/svg',
  });
}

/** Sanitize mermaid.js render output (broader allowlist for diagram-specific SVG). */
export function sanitizeMermaidSvg(svg: string): string {
  if (!svg || typeof svg !== 'string') {
    return '';
  }

  if (typeof window === 'undefined') {
    return svg;
  }

  const purify = getDOMPurify();
  if (!purify || typeof purify.sanitize !== 'function') {
    console.warn('DOMPurify.sanitize is not available, returning unsanitized SVG');
    return svg;
  }

  return sanitizeMermaidSvgPreservingForeignObjectLabels(svg, purify);
}

/**
 * Sanitize HTML for contentEditable (allows only safe formatting tags)
 * @param html - HTML string to sanitize
 * @returns Sanitized HTML string safe for contentEditable
 */
export function sanitizeForContentEditable(html: string): string {
  if (!html || typeof html !== 'string') {
    return '';
  }

  // On server-side, return HTML as-is (will be sanitized on client)
  if (typeof window === 'undefined') {
    return html;
  }

  const purify = getDOMPurify();
  if (!purify || typeof purify.sanitize !== 'function') {
    // Fallback: return HTML as-is if DOMPurify is not available
    console.warn('DOMPurify.sanitize is not available, returning unsanitized HTML');
    return html;
  }

  // Very restrictive config for contentEditable (only formatting tags)
  const config: Config = {
    ALLOWED_TAGS: ['span', 'code', 'pre', 'strong', 'em', 'del', 'br'],
    ALLOWED_ATTR: ['class'],
    ALLOW_DATA_ATTR: false,
    KEEP_CONTENT: true,
  };

  // Sanitize HTML (convert TrustedHTML to string if needed)
  const sanitized = purify.sanitize(html, config);
  return typeof sanitized === 'string' ? sanitized : String(sanitized);
}

