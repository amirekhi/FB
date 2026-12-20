/**
 * Estedad embedding for chart PDF/print export.
 *
 * ECharts SVG captures reference `font-family: Estedad`, but SVG data-URL images
 * do not inherit page `@font-face` rules — Persian glyphs become tofu. Embed the
 * face as data: URIs inside the SVG so Chromium PDF can paint Farsi labels.
 */

import {
  ESTEDAD_PDF_FONT_LOAD_SAMPLE,
  MARKDOWN_SANS_FONT_FAMILY,
} from '@/gradian-ui/data-display/markdown/utils/markdown-fonts';

/** Weights charts commonly use (theme label weight is 600). */
const ESTEDAD_EXPORT_FACES = [
  { weight: 400, file: 'Estedad-Regular.woff2' },
  { weight: 500, file: 'Estedad-Medium.woff2' },
  { weight: 600, file: 'Estedad-SemiBold.woff2' },
  { weight: 700, file: 'Estedad-Bold.woff2' },
] as const;

let estedadCssPromise: Promise<string> | null = null;

function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  const chunk = 0x8000;
  for (let index = 0; index < bytes.length; index += chunk) {
    binary += String.fromCharCode(...bytes.subarray(index, index + chunk));
  }
  return btoa(binary);
}

async function fontFaceCss(weight: number, fileName: string): Promise<string> {
  const origin =
    typeof window !== 'undefined' && window.location?.origin
      ? window.location.origin
      : '';
  const url = `${origin}/fonts/estedad/${fileName}`;
  const response = await fetch(url);
  if (!response.ok) return '';
  const bytes = new Uint8Array(await response.arrayBuffer());
  return `@font-face{font-family:'Estedad';font-weight:${weight};font-style:normal;font-display:block;src:url(data:font/woff2;base64,${bytesToBase64(bytes)}) format('woff2');}`;
}

/** Cached `@font-face` CSS with Estedad embedded as data URIs (no unicode-range). */
export function buildChartExportEstedadFontFaceCss(): Promise<string> {
  if (!estedadCssPromise) {
    estedadCssPromise = (async () => {
      try {
        const faces = await Promise.all(
          ESTEDAD_EXPORT_FACES.map((face) => fontFaceCss(face.weight, face.file)),
        );
        const css = faces.filter(Boolean).join('');
        // Do not cache hard failures so a later successful fetch can populate.
        if (!css) estedadCssPromise = null;
        return css;
      } catch {
        estedadCssPromise = null;
        return '';
      }
    })();
  }
  return estedadCssPromise ?? Promise.resolve('');
}

/** Test helper — clears the embedded-font CSS cache. */
export function resetChartExportEstedadFontFaceCssCacheForTests(): void {
  estedadCssPromise = null;
}

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T | void> {
  return new Promise((resolve) => {
    let settled = false;
    const timer = setTimeout(() => {
      if (settled) return;
      settled = true;
      resolve();
    }, ms);
    promise.then(
      (value) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        resolve(value);
      },
      () => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        resolve();
      },
    );
  });
}

/** Wait until Estedad can paint Persian + Latin (needed before canvas PNG capture). */
export async function ensureEstedadFontsReadyForChartExport(): Promise<void> {
  if (typeof document === 'undefined' || !document.fonts?.load) return;
  const sample = ESTEDAD_PDF_FONT_LOAD_SAMPLE;
  try {
    // Cap waits — `document.fonts.ready` can hang forever if any page font stalls.
    await withTimeout(
      Promise.all([
        document.fonts.load(`400 16px 'Estedad'`, sample),
        document.fonts.load(`500 16px 'Estedad'`, sample),
        document.fonts.load(`600 16px 'Estedad'`, sample),
        document.fonts.load(`700 16px 'Estedad'`, sample),
      ]),
      2_500,
    );
    await withTimeout(document.fonts.ready, 1_500);
  } catch {
    // Font load failures fall through; capture still proceeds.
  }
}

/**
 * Inject Estedad `@font-face` + text font-family override into an ECharts SVG string
 * so data-URL / PDF embeds resolve Farsi glyphs.
 */
export async function injectEstedadFontsIntoSvgMarkup(svgMarkup: string): Promise<string> {
  if (!svgMarkup || !/<svg\b/i.test(svgMarkup)) return svgMarkup;
  const css = await buildChartExportEstedadFontFaceCss();
  if (!css) return svgMarkup;

  const styleBlock =
    `<defs><style type="text/css"><![CDATA[` +
    `${css}` +
    `text,tspan{font-family:${MARKDOWN_SANS_FONT_FAMILY}!important;}` +
    `]]></style></defs>`;

  return svgMarkup.replace(/<svg\b[^>]*>/i, (openTag) => `${openTag}${styleBlock}`);
}
