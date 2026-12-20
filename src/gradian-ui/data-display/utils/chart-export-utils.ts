'use client';

import { toPng } from 'html-to-image';
import type { ECharts } from 'echarts';
import { toDashboardChartRows } from '@/gradian-ui/analytics/charts/shared/utils/dashboard-chart-rows';
import { isGraphExportDataset } from '@/gradian-ui/data-display/hierarchy/hierarchy-entities-to-graph.util';
import { computeExcelColumnWidths } from '@/gradian-ui/data-display/utils/excel-column-widths.util';
import {
  applyExcelWorkbookFontSize,
  EXCEL_EXPORT_BODY_ROW_HEIGHT_PT,
  EXCEL_EXPORT_HEADER_ROW_HEIGHT_PT,
} from '@/gradian-ui/data-display/utils/excel-workbook-font.util';
import { getDefaultLanguage, isRTL, resolveDisplayLabel } from '@/gradian-ui/shared/utils/translation-utils';
import {
  ensureEstedadFontsReadyForChartExport,
  injectEstedadFontsIntoSvgMarkup,
} from '@/gradian-ui/data-display/utils/chart-export-estedad-font.client';

type ExportDatasetParams = {
  dataset: unknown;
  fileName: string;
  language?: string;
  defaultLanguage?: string;
  sheetName?: string;
  /** When set, one workbook holds these sheets instead of a single `dataset` sheet. */
  sheets?: Array<{ sheetName?: string; dataset: unknown }>;
};

type ExportPngParams = {
  element: HTMLElement;
  fileName: string;
};

function sanitizeFileName(raw: string): string {
  const cleaned = raw
    .trim()
    .replace(/[<>:"/\\|?*\u0000-\u001f]/g, '-')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
  return cleaned || 'chart-export';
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

function toCsvCell(value: unknown): string {
  if (value === null || value === undefined) return '';
  if (value instanceof Date) return value.toISOString();
  const asString = typeof value === 'object' ? JSON.stringify(value) : String(value);
  const escaped = asString.replace(/"/g, '""');
  return /[",\n\r]/.test(escaped) ? `"${escaped}"` : escaped;
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const ULID_RE = /^[0-9A-HJKMNP-TV-Z]{26}$/i;

function looksLikeOpaqueId(value: string): boolean {
  const trimmed = value.trim();
  return UUID_RE.test(trimmed) || ULID_RE.test(trimmed);
}

function formatExportValue(
  value: unknown,
  language: string,
  defaultLanguage: string
): string {
  if (value === null || value === undefined) return '';
  if (value instanceof Date) return value.toISOString();
  if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean' || typeof value === 'bigint') {
    return String(value);
  }

  if (Array.isArray(value)) {
    const parts = value
      .map((item) => formatExportValue(item, language, defaultLanguage))
      .map((part) => part.trim())
      .filter((part) => part.length > 0);
    return parts.join(', ');
  }

  if (typeof value === 'object') {
    const obj = value as Record<string, unknown>;
    const firstName = resolveDisplayLabel(obj.firstName, language, defaultLanguage).trim();
    const lastName = resolveDisplayLabel(obj.lastName, language, defaultLanguage).trim();
    const personName = [firstName, lastName].filter(Boolean).join(' ').trim();
    if (personName) return personName;

    const labelCandidate =
      obj.label ??
      obj.name ??
      obj.title ??
      obj.otherEntityLabel ??
      obj.text ??
      obj.plural_name ??
      obj.singular_name;
    const resolvedLabel = resolveDisplayLabel(labelCandidate, language, defaultLanguage).trim();
    if (resolvedLabel && !looksLikeOpaqueId(resolvedLabel)) return resolvedLabel;

    const asLocalized = resolveDisplayLabel(obj, language, defaultLanguage).trim();
    if (asLocalized && !looksLikeOpaqueId(asLocalized) && asLocalized !== '[object Object]') {
      return asLocalized;
    }

    const valueCandidate = resolveDisplayLabel(obj.value, language, defaultLanguage).trim();
    if (valueCandidate && !looksLikeOpaqueId(valueCandidate)) return valueCandidate;
    return '';
  }

  return String(value);
}

function isExplicitExportTable(
  dataset: unknown,
): dataset is { headers: string[]; rows: Array<Record<string, unknown>> } {
  if (!dataset || typeof dataset !== 'object' || Array.isArray(dataset)) return false;
  const obj = dataset as { headers?: unknown; rows?: unknown };
  return (
    Array.isArray(obj.headers) &&
    obj.headers.length > 0 &&
    obj.headers.every((header) => typeof header === 'string') &&
    Array.isArray(obj.rows)
  );
}

function toRowsAndHeaders(dataset: unknown): { headers: string[]; rows: Array<Record<string, unknown>> } {
  if (isExplicitExportTable(dataset)) {
    return { headers: dataset.headers, rows: dataset.rows };
  }

  // Hierarchy / graph exports use `{ nodes, edges }`; tabular formats export nodes as rows.
  const rowSource = isGraphExportDataset(dataset) ? dataset.nodes : dataset;
  const rawRows = Array.isArray(rowSource)
    ? rowSource
    : toDashboardChartRows(rowSource);
  const rows = rawRows.filter(
    (row): row is Record<string, unknown> =>
      Boolean(row) && typeof row === 'object' && !Array.isArray(row),
  );
  const headers: string[] = [];
  const headerSet = new Set<string>();
  const addHeader = (key: string) => {
    if (!headerSet.has(key)) {
      headerSet.add(key);
      headers.push(key);
    }
  };
  if (rows[0]) {
    Object.keys(rows[0]).forEach(addHeader);
  }
  rows.forEach((row) => {
    Object.keys(row).forEach(addHeader);
  });
  return { headers, rows };
}

/** Tabular contract shared by CSV/Excel export. Import validates against these headers. */
export function readChartExportTable(dataset: unknown): {
  headers: string[];
  rows: Array<Record<string, unknown>>;
} {
  return toRowsAndHeaders(dataset);
}

function sanitizeSheetName(raw: string | undefined): string {
  const cleaned = (raw ?? '')
    .replace(/[:\\/?*[\]]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return (cleaned || 'Data').slice(0, 31);
}

function uniqueSheetName(raw: string | undefined, used: Set<string>): string {
  const base = sanitizeSheetName(raw);
  let name = base;
  let suffix = 2;
  while (used.has(name.toLowerCase())) {
    const tail = ` ${suffix}`;
    name = `${base.slice(0, 31 - tail.length)}${tail}`;
    suffix += 1;
  }
  used.add(name.toLowerCase());
  return name;
}

function applyExcelWorksheetLayout(
  worksheet: Record<string, unknown>,
  headers: string[],
  rows: Array<Record<string, unknown>>,
  language: string,
): void {
  const lastCol = Math.max(headers.length - 1, 0);
  const lastRow = rows.length;
  worksheet['!cols'] = computeExcelColumnWidths(headers, rows);
  worksheet['!rows'] = [
    { hpt: EXCEL_EXPORT_HEADER_ROW_HEIGHT_PT },
    ...rows.map(() => ({ hpt: EXCEL_EXPORT_BODY_ROW_HEIGHT_PT })),
  ];
  if (headers.length > 0) {
    const endCell = `${columnLetter(lastCol)}${Math.max(lastRow, 0) + 1}`;
    worksheet['!autofilter'] = { ref: `A1:${endCell}` };
  }
  worksheet['!views'] = [
    {
      state: 'frozen',
      ySplit: 1,
      topLeftCell: 'A2',
      activeCell: 'A2',
      rightToLeft: isRTL(language),
    },
  ];
}

function columnLetter(index: number): string {
  let n = index + 1;
  let letter = '';
  while (n > 0) {
    const rem = (n - 1) % 26;
    letter = String.fromCharCode(65 + rem) + letter;
    n = Math.floor((n - 1) / 26);
  }
  return letter || 'A';
}

export function exportChartDatasetAsCsv({ dataset, fileName, language, defaultLanguage }: ExportDatasetParams): void {
  const { headers, rows } = toRowsAndHeaders(dataset);
  const lang = language ?? getDefaultLanguage();
  const defaultLang = defaultLanguage ?? getDefaultLanguage();
  const csvLines: string[] = [];
  csvLines.push(headers.map(toCsvCell).join(','));
  rows.forEach((row) => {
    csvLines.push(
      headers
        .map((header) => toCsvCell(formatExportValue(row[header], lang, defaultLang)))
        .join(',')
    );
  });
  const csv = csvLines.join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
  triggerBrowserDownload(blob, `${sanitizeFileName(fileName)}.csv`);
}

function worksheetFromDataset(
  XLSX: typeof import('xlsx'),
  dataset: unknown,
  language: string,
  defaultLanguage: string,
) {
  const { headers, rows } = toRowsAndHeaders(dataset);
  const normalizedRows = rows.map((row) => {
    const out: Record<string, unknown> = {};
    headers.forEach((header) => {
      out[header] = formatExportValue(row[header], language, defaultLanguage);
    });
    return out;
  });
  const worksheet =
    normalizedRows.length === 0 && headers.length > 0
      ? XLSX.utils.aoa_to_sheet([headers])
      : XLSX.utils.json_to_sheet(normalizedRows, {
          header: headers,
          skipHeader: false,
        });
  applyExcelWorksheetLayout(worksheet as unknown as Record<string, unknown>, headers, normalizedRows, language);
  return worksheet;
}

export async function buildChartDatasetExcelBlob({
  dataset,
  fileName,
  language,
  defaultLanguage,
  sheetName,
  sheets,
}: ExportDatasetParams): Promise<Blob> {
  const XLSX = await import('xlsx');
  const lang = language ?? getDefaultLanguage();
  const defaultLang = defaultLanguage ?? getDefaultLanguage();
  const sheetList =
    sheets && sheets.length > 0 ? sheets : [{ dataset, sheetName: sheetName || fileName }];
  const workbook = XLSX.utils.book_new();
  const usedNames = new Set<string>();
  for (const sheet of sheetList) {
    const worksheet = worksheetFromDataset(XLSX, sheet.dataset, lang, defaultLang);
    XLSX.utils.book_append_sheet(
      workbook,
      worksheet,
      uniqueSheetName(sheet.sheetName || fileName, usedNames),
    );
  }
  const buffer = XLSX.write(workbook, { bookType: 'xlsx', type: 'array' });
  const patched = await applyExcelWorkbookFontSize(buffer);
  return new Blob([patched as BlobPart], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
}

export async function exportChartDatasetAsExcel(params: ExportDatasetParams): Promise<void> {
  const blob = await buildChartDatasetExcelBlob(params);
  triggerBrowserDownload(blob, `${sanitizeFileName(params.fileName)}.xlsx`);
}

export function exportChartDatasetAsJson({ dataset, fileName }: ExportDatasetParams): void {
  // Preserve portable graph payloads as `{ nodes, edges }` (do not flatten to rows).
  const payload = isGraphExportDataset(dataset) ? dataset : toRowsAndHeaders(dataset).rows;
  const json = JSON.stringify(payload, null, 2);
  const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
  triggerBrowserDownload(blob, `${sanitizeFileName(fileName)}.json`);
}

/** First ECharts instance under `root` (BFS). */
export async function findEChartsInstanceInElement(root: HTMLElement): Promise<ECharts | null> {
  const echarts = await import('echarts');
  const queue: HTMLElement[] = [root];
  while (queue.length > 0) {
    const el = queue.shift()!;
    try {
      const inst = echarts.getInstanceByDom(el);
      if (inst && !inst.isDisposed()) return inst;
    } catch {
      /* ignore */
    }
    for (let i = 0; i < el.children.length; i++) {
      queue.push(el.children[i] as HTMLElement);
    }
  }
  return null;
}

/** Sync chart size to the container and wait until the next frames paint so SVG/canvas match layout before capture. */
export async function fitEchartsChartBeforePngExport(element: HTMLElement): Promise<void> {
  await ensureEstedadFontsReadyForChartExport();
  const chart = await findEChartsInstanceInElement(element);
  if (!chart) return;
  try {
    chart.resize();
  } catch {
    /* ignore */
  }
  await new Promise<void>((resolve) => {
    requestAnimationFrame(() => {
      requestAnimationFrame(() => resolve());
    });
  });
}

/** Capture an ECharts or DOM chart block as a PNG/SVG data URL (no download). */
export async function captureChartElementDataUrl(
  element: HTMLElement,
  options: { preferSvg?: boolean; pixelRatio?: number } = {},
): Promise<string | null> {
  await fitEchartsChartBeforePngExport(element);

  const chart = await findEChartsInstanceInElement(element);
  if (chart) {
    try {
      if (options.preferSvg && typeof (chart as ECharts & { renderToSVGString?: () => string }).renderToSVGString === 'function') {
        const svg = (chart as ECharts & { renderToSVGString: () => string }).renderToSVGString();
        if (svg?.trim()) {
          const withFonts = await injectEstedadFontsIntoSvgMarkup(svg);
          return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(withFonts)}`;
        }
      }
      return chart.getDataURL({
        type: 'png',
        pixelRatio: options.pixelRatio ?? Math.min(2, window.devicePixelRatio || 1),
        backgroundColor: '#ffffff',
      });
    } catch {
      // fall through to DOM capture
    }
  }

  try {
    // Flow graphs: transparent viewport-only capture (no bg / chrome).
    if (
      element.querySelector('.flow-graph-container') ||
      element.classList.contains('flow-graph-container')
    ) {
      const { captureFlowGraphPngDataUrl } = await import(
        '@/gradian-ui/data-display/flow-graph/utils/export-flow-graph-png'
      );
      const root =
        (element.classList.contains('flow-graph-container')
          ? element
          : (element.querySelector('.flow-graph-container') as HTMLElement | null)) ??
        element;
      return await captureFlowGraphPngDataUrl({ root });
    }

    return await toPng(element, {
      cacheBust: true,
      pixelRatio: options.pixelRatio ?? Math.min(2, window.devicePixelRatio || 1),
      backgroundColor: '#ffffff',
      filter: (node) => {
        if (!(node instanceof HTMLElement)) return true;
        if (node.classList.contains('no-print')) return false;
        if (node.classList.contains('chart-toolbar-scroll')) return false;
        if (node.hasAttribute('data-export-ignore')) return false;
        return true;
      },
    });
  } catch {
    return null;
  }
}

/**
 * Re-render the chart offscreen with the SVG renderer at the requested width.
 * Canvas-only live instances stay untouched; the PDF gets a vector image that
 * stays sharp at any zoom. Returns null when the chart cannot be vectorized
 * (no ECharts instance, WebGL/GL series) so callers can fall back to raster.
 */
export async function captureChartElementAsSvgDataUrl(
  element: HTMLElement,
  options: { widthPx: number },
): Promise<string | null> {
  await ensureEstedadFontsReadyForChartExport();
  const chart = await findEChartsInstanceInElement(element);
  if (!chart) return null;

  let host: HTMLDivElement | null = null;
  try {
    const option = chart.getOption();
    if (!option) return null;
    const heightPx = Math.max(
      Math.round(chart.getHeight() || element.clientHeight || 320),
      120,
    );
    const normalized = Array.isArray(option) ? option[0] : option;

    // echarts-gl (WebGL) series render empty under the SVG renderer — use PNG instead.
    const seriesEntries = Array.isArray(normalized.series)
      ? normalized.series
      : [normalized.series];
    const hasGlSeries = seriesEntries.some(
      (entry: unknown) =>
        typeof entry === 'object' &&
        entry !== null &&
        /3[Dd]$|GL$/.test(String((entry as { type?: unknown }).type ?? '')),
    );
    if (hasGlSeries) return null;

    host = document.createElement('div');
    host.style.cssText = `position:fixed;left:-99999px;top:0;width:${options.widthPx}px;height:${heightPx}px;`;
    document.body.appendChild(host);

    const echarts = await import('echarts');
    const offscreen = echarts.init(host, undefined, {
      renderer: 'svg',
      width: options.widthPx,
      height: heightPx,
    });
    try {
      offscreen.setOption({ ...normalized, animation: false } as never);
      await new Promise<void>((resolve) => {
        requestAnimationFrame(() => resolve());
      });
      const svg = (
        offscreen as ECharts & { renderToSVGString?: () => string }
      ).renderToSVGString?.();
      if (!svg?.trim()) return null;
      const withFonts = await injectEstedadFontsIntoSvgMarkup(svg);
      return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(withFonts)}`;
    } finally {
      offscreen.dispose();
    }
  } catch {
    // WebGL/GL series and exotic options cannot render to SVG — caller falls back to PNG.
    return null;
  } finally {
    host?.remove();
  }
}

export async function exportChartElementAsPng({ element, fileName }: ExportPngParams): Promise<void> {
  // Flow graphs: capture viewport only (transparent; no bg / toolbar / minimap).
  if (element.querySelector('.flow-graph-container') || element.classList.contains('flow-graph-container')) {
    const { exportFlowGraphElementAsPng } = await import(
      '@/gradian-ui/data-display/flow-graph/utils/export-flow-graph-png'
    );
    await exportFlowGraphElementAsPng({ element, fileName });
    return;
  }

  await fitEchartsChartBeforePngExport(element);

  const grayTextColor = '#4b5563';
  const svgTexts = Array.from(element.querySelectorAll('svg text')) as SVGTextElement[];
  const previousTextStyle = svgTexts.map((node) => ({
    node,
    fillAttr: node.getAttribute('fill'),
    inlineFill: node.style.fill,
    inlineColor: node.style.color,
  }));

  try {
    previousTextStyle.forEach(({ node }) => {
      node.setAttribute('fill', grayTextColor);
      node.style.fill = grayTextColor;
      node.style.color = grayTextColor;
    });

    const dataUrl = await toPng(element, {
      cacheBust: true,
      pixelRatio: Math.max(2, window.devicePixelRatio || 1),
      backgroundColor: 'transparent',
    });
    const response = await fetch(dataUrl);
    const blob = await response.blob();
    triggerBrowserDownload(blob, `${sanitizeFileName(fileName)}.png`);
  } finally {
    previousTextStyle.forEach(({ node, fillAttr, inlineFill, inlineColor }) => {
      if (fillAttr === null) node.removeAttribute('fill');
      else node.setAttribute('fill', fillAttr);
      node.style.fill = inlineFill;
      node.style.color = inlineColor;
    });
  }
}
