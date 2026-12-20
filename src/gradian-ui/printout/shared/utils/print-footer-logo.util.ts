export type PrintFooterLogoAlign = 'left' | 'center' | 'right';

export interface PrintFooterLogoConfig {
  url: string;
  align?: PrintFooterLogoAlign;
  widthPx?: number;
}

export const DEFAULT_PRINT_FOOTER_LOGO_WIDTH_PX = 250;
export const MIN_PRINT_FOOTER_LOGO_WIDTH_PX = 48;
export const MAX_PRINT_FOOTER_LOGO_WIDTH_PX = 1200;

export function resolvePrintFooterLogoAlign(align: string | undefined): PrintFooterLogoAlign {
  if (align === 'left' || align === 'right') {
    return align;
  }
  return 'center';
}

export function clampPrintFooterLogoWidth(widthPx: number | undefined): number {
  const parsed =
    typeof widthPx === 'number' && Number.isFinite(widthPx)
      ? widthPx
      : DEFAULT_PRINT_FOOTER_LOGO_WIDTH_PX;
  return Math.min(
    MAX_PRINT_FOOTER_LOGO_WIDTH_PX,
    Math.max(MIN_PRINT_FOOTER_LOGO_WIDTH_PX, Math.round(parsed)),
  );
}

export function resolvePrintFooterLogoTextAlign(align: PrintFooterLogoAlign): 'left' | 'center' | 'right' {
  return align;
}

export function buildPrintFooterLogoHtml(
  footerLogo: PrintFooterLogoConfig,
  escapeAttr: (value: string) => string,
): string {
  const url = footerLogo.url.trim();
  if (!url) {
    return '';
  }

  const width = clampPrintFooterLogoWidth(footerLogo.widthPx);
  const textAlign = resolvePrintFooterLogoTextAlign(
    resolvePrintFooterLogoAlign(footerLogo.align),
  );

  return `<div class="print-footer-logo" style="margin-top:24px;padding-top:16px;page-break-inside:avoid;break-inside:avoid;text-align:${textAlign};">
  <img src="${escapeAttr(url)}" alt="" style="width:${width}px;height:auto;max-width:100%;object-fit:contain;display:inline-block;" />
</div>`;
}

/** Appends footer logo at the end of `.markdown-body` during PDF rendering. */
export function buildPrintFooterLogoInjectScript(footerLogo: PrintFooterLogoConfig): string {
  const url = footerLogo.url.trim();
  if (!url) {
    return '';
  }

  const width = clampPrintFooterLogoWidth(footerLogo.widthPx);
  const textAlign = resolvePrintFooterLogoTextAlign(
    resolvePrintFooterLogoAlign(footerLogo.align),
  );

  return `(function () {
  var footerUrl = ${JSON.stringify(url)};
  var root = document.querySelector('.markdown-body');
  if (!root || !footerUrl) return;
  var wrap = document.createElement('div');
  wrap.className = 'print-footer-logo';
  wrap.style.cssText = 'margin-top:24px;padding-top:16px;page-break-inside:avoid;break-inside:avoid;text-align:${textAlign};';
  var img = document.createElement('img');
  img.src = footerUrl;
  img.alt = '';
  img.style.cssText = 'width:${width}px;height:auto;max-width:100%;object-fit:contain;display:inline-block;';
  wrap.appendChild(img);
  root.appendChild(wrap);
})();`;
}
