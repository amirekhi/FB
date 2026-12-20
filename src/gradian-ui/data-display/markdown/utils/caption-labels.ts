import { containsRtlScript } from './markdown-direction';
import { stripSectionNumberFromHeading } from './remark-table-captions';

export type CaptionLanguage = 'en' | 'fa' | 'ar';

export type CaptionMediaKind = 'table' | 'figure';

export interface CaptionLabelOptions {
  /** Explicit language code (`fa`, `ar`, …). Wins over dir/sample heuristics. */
  language?: string | null;
  /** Document body direction (`rtl` → fa captions, matching `lang=fa` on RTL docs). */
  dir?: 'rtl' | 'ltr' | 'auto' | null;
  /** Caption title / nearby prose used to detect RTL script when dir is auto. */
  sampleText?: string | null;
}

const MEDIA_CAPTION_PREFIXES: Record<CaptionLanguage, Record<CaptionMediaKind, string>> = {
  en: { table: 'Table', figure: 'Figure' },
  fa: { table: 'جدول', figure: 'شکل' },
  ar: { table: 'جدول', figure: 'شكل' },
};

/**
 * Resolve caption language from explicit code, document direction, or RTL sample text.
 * RTL documents default to `fa` (same as markdown viewer `lang="fa"` for rtl bodies).
 */
export function resolveCaptionLanguage(options?: CaptionLabelOptions): CaptionLanguage {
  const code = String(options?.language ?? '')
    .trim()
    .toLowerCase();
  if (code === 'fa' || code === 'ar') return code;

  if (options?.dir === 'rtl') return 'fa';
  if (options?.dir === 'ltr') return 'en';

  if (options?.sampleText && containsRtlScript(options.sampleText)) {
    return 'fa';
  }

  return 'en';
}

export function getMediaCaptionPrefix(
  kind: CaptionMediaKind,
  options?: CaptionLabelOptions,
): string {
  return MEDIA_CAPTION_PREFIXES[resolveCaptionLanguage(options)][kind];
}

export function buildNumberedMediaCaption(
  kind: CaptionMediaKind,
  number: number | undefined,
  label?: string,
  options?: CaptionLabelOptions,
): string | null {
  if (number == null) return null;
  const trimmed = label?.trim();
  const captionTitle = trimmed ? stripSectionNumberFromHeading(trimmed) : undefined;
  const prefix = getMediaCaptionPrefix(kind, {
    ...options,
    sampleText: options?.sampleText ?? captionTitle ?? trimmed,
  });
  return captionTitle ? `${prefix} ${number} - ${captionTitle}` : `${prefix} ${number}`;
}

export function buildTableCaptionLabel(
  tableNumber?: number,
  tableHeading?: string,
  options?: CaptionLabelOptions,
): string | null {
  return buildNumberedMediaCaption('table', tableNumber, tableHeading, options);
}

export function buildFigureCaptionLabel(
  figureNumber?: number,
  figureLabel?: string,
  options?: CaptionLabelOptions,
): string | null {
  return buildNumberedMediaCaption('figure', figureNumber, figureLabel, options);
}
