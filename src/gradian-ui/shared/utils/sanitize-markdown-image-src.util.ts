import { defaultUrlTransform } from 'react-markdown';

/**
 * Allow only safe image URL schemes for markdown rendering.
 * Blocks javascript:, vbscript:, and other non-http(s)/data:image payloads.
 * Kept separate from html-sanitizer.ts (DOMPurify) so client bundles resolve the export reliably.
 */
export function sanitizeMarkdownImageSrc(
  src: string | undefined | null,
): string | undefined {
  if (!src || typeof src !== 'string') {
    return undefined;
  }

  const trimmed = src.trim();
  if (!trimmed) {
    return undefined;
  }

  const lower = trimmed.toLowerCase();
  if (lower.startsWith('javascript:') || lower.startsWith('vbscript:')) {
    return undefined;
  }

  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) {
    return trimmed;
  }

  try {
    const base =
      typeof window !== 'undefined' ? window.location.origin : 'https://localhost';
    const parsed = new URL(trimmed, base);
    const protocol = parsed.protocol.toLowerCase();
    if (protocol === 'http:' || protocol === 'https:') {
      return trimmed;
    }
    if (protocol === 'data:' && /^data:image\/[a-z0-9+.-]+;base64,/i.test(trimmed)) {
      return trimmed;
    }
  } catch {
    return undefined;
  }

  return undefined;
}

/**
 * react-markdown's defaultUrlTransform strips `data:` URLs, which hides images the
 * Crepe editor persists as data:image/...;base64,... uploads. Keep the default
 * allow-list for links, and additionally permit safe image data URLs.
 */
export function markdownUrlTransform(url: string): string {
  const fromDefault = defaultUrlTransform(url);
  if (fromDefault) {
    return fromDefault;
  }
  return sanitizeMarkdownImageSrc(url) ?? '';
}
