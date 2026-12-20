const TYPOGRAPHIC_PUNCTUATION_REPLACEMENTS: Array<[RegExp, string]> = [
  [/\u2013/g, '-'], // en dash
  [/\u2014/g, '-'], // em dash
  [/\u2212/g, '-'], // minus sign
  [/[\u2018\u2019\u2032]/g, "'"],
  [/[\u201C\u201D\u2033]/g, '"'],
  [/\u2026/g, '...'],
  [/\u00A0/g, ' '],
];

function applyTypographicPunctuationReplacements(value: string): string {
  return TYPOGRAPHIC_PUNCTUATION_REPLACEMENTS.reduce(
    (result, [pattern, replacement]) => result.replace(pattern, replacement),
    value,
  );
}

/**
 * Normalizes text for HTTP `filename=` (Latin-1 / ByteString) fallback values.
 * Typographic punctuation is mapped to ASCII; any remaining code point above U+00FF becomes `_`.
 */
export function normalizeToHttpSafeFilename(value: string): string {
  return applyTypographicPunctuationReplacements(value).replace(/[^\u0000-\u00FF]/g, '_');
}

/**
 * Sanitizes a download filename segment while preserving Unicode letters (Persian, Arabic, etc.).
 * Strips filesystem-unsafe characters and collapses whitespace to underscores.
 */
export function sanitizeExportFilenameSegment(value: string): string {
  return applyTypographicPunctuationReplacements(value)
    .replace(/[\/\\<>:"|?*\x00-\x1f]/g, '')
    .replace(/\s+/g, '_')
    .replace(/_+/g, '_')
    .trim();
}

function buildAsciiFilenameFallback(filename: string): string {
  return normalizeToHttpSafeFilename(filename).replace(/\\/g, '_').replace(/"/g, "'");
}

function encodeRfc5987Filename(filename: string): string {
  return encodeURIComponent(filename).replace(
    /['()*]/g,
    (char) => `%${char.charCodeAt(0).toString(16).toUpperCase()}`,
  );
}

/**
 * `Content-Disposition` for attachment downloads: ASCII `filename=` fallback plus
 * RFC 5987 `filename*=UTF-8''…` when the original name contains non-Latin-1 characters.
 */
export function buildContentDispositionAttachment(filename: string): string {
  const ascii = buildAsciiFilenameFallback(filename);
  const encoded = encodeRfc5987Filename(filename);
  if (ascii === filename) {
    return `attachment; filename="${ascii}"`;
  }
  return `attachment; filename="${ascii}"; filename*=UTF-8''${encoded}`;
}
