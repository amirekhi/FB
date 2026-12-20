import type { PrintPageSettings } from '../types/print-management';

/** Defaults for schema print pages (A4 portrait, 100% scale, compact margins). */
export const DEFAULT_SCHEMA_PRINT_PAGE_SETTINGS: Readonly<PrintPageSettings> = {
  pageSize: 'A4',
  orientation: 'portrait',
  margin: 8,
  scale: 100,
};

function parsePositiveNumber(value: string | null | undefined): number | undefined {
  if (value == null || value.trim() === '') return undefined;
  const n = Number(value);
  if (!Number.isFinite(n) || n < 0) return undefined;
  return n;
}

function parseScale(value: string | null | undefined): number | undefined {
  const n = parsePositiveNumber(value);
  if (n == null) return undefined;
  if (n > 0 && n <= 2) return Math.round(n * 100);
  if (n > 2 && n <= 200) return Math.round(n);
  return undefined;
}

function parseOrientation(value: string | null | undefined): PrintPageSettings['orientation'] {
  const v = value?.trim().toLowerCase();
  if (v === 'portrait' || v === 'p') return 'portrait';
  if (v === 'landscape' || v === 'l') return 'landscape';
  return undefined;
}

function parsePageSize(value: string | null | undefined): PrintPageSettings['pageSize'] {
  const v = value?.trim().toLowerCase();
  if (v === 'a4') return 'A4';
  if (v === 'letter' || v === 'us-letter') return 'Letter';
  return undefined;
}

/** Parse print layout settings from URL search params. */
export function parsePrintPageSettings(
  params: Pick<URLSearchParams, 'get'>
): PrintPageSettings {
  const orientation = parseOrientation(params.get('orientation'));
  const pageSize = parsePageSize(params.get('pageSize') ?? params.get('paper'));
  const margin = parsePositiveNumber(params.get('margin'));
  const scale = parseScale(params.get('scale') ?? params.get('zoom'));

  const marginTop = parsePositiveNumber(params.get('marginTop'));
  const marginRight = parsePositiveNumber(params.get('marginRight'));
  const marginBottom = parsePositiveNumber(params.get('marginBottom'));
  const marginLeft = parsePositiveNumber(params.get('marginLeft'));

  const hasIndividualMargins =
    marginTop != null || marginRight != null || marginBottom != null || marginLeft != null;

  const margins = hasIndividualMargins
    ? { top: marginTop, right: marginRight, bottom: marginBottom, left: marginLeft }
    : undefined;

  if (!orientation && !pageSize && margin == null && !margins && scale == null) {
    return {};
  }

  return {
    pageSize: pageSize ?? 'A4',
    orientation,
    margin,
    margins,
    scale,
  };
}

/** Merge URL overrides onto schema print defaults (A4 portrait, 100% scale). */
export function resolveSchemaPrintPageSettings(
  overrides: PrintPageSettings = {}
): PrintPageSettings {
  if (overrides.margins) {
    return {
      pageSize: overrides.pageSize ?? DEFAULT_SCHEMA_PRINT_PAGE_SETTINGS.pageSize,
      orientation: overrides.orientation ?? DEFAULT_SCHEMA_PRINT_PAGE_SETTINGS.orientation,
      margins: overrides.margins,
      scale: overrides.scale ?? DEFAULT_SCHEMA_PRINT_PAGE_SETTINGS.scale,
    };
  }

  return {
    pageSize: overrides.pageSize ?? DEFAULT_SCHEMA_PRINT_PAGE_SETTINGS.pageSize,
    orientation: overrides.orientation ?? DEFAULT_SCHEMA_PRINT_PAGE_SETTINGS.orientation,
    margin: overrides.margin ?? DEFAULT_SCHEMA_PRINT_PAGE_SETTINGS.margin,
    scale: overrides.scale ?? DEFAULT_SCHEMA_PRINT_PAGE_SETTINGS.scale,
  };
}

function formatMarginMm(value: number | undefined, fallback: number): string {
  return `${value ?? fallback}mm`;
}

/** Build top-level `@page` CSS. Returns empty string when no layout overrides are requested. */
export function buildPrintPageRule(settings?: PrintPageSettings): string {
  if (!settings) return '';

  const hasLayout =
    settings.orientation != null ||
    settings.pageSize != null ||
    settings.margin != null ||
    settings.margins != null;

  if (!hasLayout) return '';

  const pageSize = settings.pageSize ?? 'A4';
  const orientation = settings.orientation;
  const sizeValue = orientation ? `${pageSize} ${orientation}` : pageSize;

  const uniform = settings.margin ?? 10;
  const m = settings.margins ?? {};
  const top = formatMarginMm(m.top, uniform);
  const right = formatMarginMm(m.right, uniform);
  const bottom = formatMarginMm(m.bottom, uniform);
  const left = formatMarginMm(m.left, uniform);

  return `
    @page {
      size: ${sizeValue};
      margin: ${top} ${right} ${bottom} ${left};
    }
  `;
}

/** Scale transform CSS for the print container (inside @media print). */
export function buildPrintScaleRule(
  settings: PrintPageSettings | undefined,
  containerId: string
): string {
  const scale = settings?.scale;
  if (scale == null || scale === 100) return '';

  const factor = scale / 100;
  return `
    #${containerId} {
      transform: scale(${factor});
      transform-origin: top center;
      width: ${100 / factor}%;
      margin-left: auto !important;
      margin-right: auto !important;
    }
  `;
}

export function hasPrintPageSettings(settings?: PrintPageSettings): boolean {
  if (!settings) return false;
  return (
    settings.orientation != null ||
    settings.pageSize != null ||
    settings.margin != null ||
    settings.margins != null ||
    (settings.scale != null && settings.scale !== 100)
  );
}
