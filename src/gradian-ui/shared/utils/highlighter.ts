import { createElement, type ReactNode } from 'react';

export interface HighlightSegment {
  text: string;
  match: boolean;
}

export type HighlightDirection = 'ltr' | 'rtl' | 'auto';

export interface RenderHighlightedTextOptions {
  /** Explicit text direction; when omitted, inferred from text content. */
  dir?: HighlightDirection;
}

const escapeRegExp = (value: string): string =>
  value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Arabic, Persian, Hebrew, and related scripts. */
const RTL_STRONG_CHAR = /[\u0590-\u08FF\uFB1D-\uFDFD\uFE70-\uFEFC]/;

const buildRegex = (query: string): RegExp | null => {
  if (typeof query !== 'string') return null;
  const tokens = query
    .split(/\s+/)
    .map((token) => (typeof token === 'string' ? token : '').trim())
    .filter(Boolean);

  if (tokens.length === 0) {
    return null;
  }

  const pattern = tokens.map(escapeRegExp).join('|');
  return new RegExp(`(${pattern})`, 'gi');
};

export const resolveHighlightDirection = (
  text: string,
  override: HighlightDirection = 'auto',
): 'ltr' | 'rtl' => {
  if (override === 'ltr' || override === 'rtl') {
    return override;
  }
  return RTL_STRONG_CHAR.test(text) ? 'rtl' : 'ltr';
};

export const getHighlightSegments = (text: string, query: string): HighlightSegment[] => {
  const safeText = typeof text === 'string' ? text : String(text ?? '');
  const safeQuery = typeof query === 'string' ? query : String(query ?? '');
  if (!safeText || !safeQuery) {
    return [{ text: safeText, match: false }];
  }

  const regex = buildRegex(safeQuery);
  if (!regex) {
    return [{ text: safeText, match: false }];
  }

  const parts = safeText.split(regex);

  if (parts.length === 0) {
    return [{ text: safeText, match: false }];
  }

  const loweredTokens = safeQuery
    .split(/\s+/)
    .map((token) => (typeof token === 'string' ? token : '').trim().toLowerCase())
    .filter(Boolean);

  return parts
    .filter((part) => part !== '')
    .map((part) => ({
      text: part,
      match: loweredTokens.includes((typeof part === 'string' ? part : '').toLowerCase()),
    }));
};

export const renderHighlightedText = (
  text: string,
  query: string,
  highlightClassName = 'bg-yellow-200 text-slate-900 rounded px-0.5 py-px box-decoration-clone leading-[inherit]',
  options?: RenderHighlightedTextOptions,
): ReactNode => {
  const safeText = typeof text === 'string' ? text : String(text ?? '');
  const safeQuery = typeof query === 'string' ? query : String(query ?? '');
  if (!safeText || !safeQuery) {
    return safeText;
  }

  const segments = getHighlightSegments(safeText, safeQuery);
  const hasMatch = segments.some((segment) => segment.match);

  if (!hasMatch) {
    return safeText;
  }

  // Do not isolate highlight fragments: unicode-bidi:isolate on mid-word LTR
  // pieces inside an RTL parent reorders them (e.g. "khosrojerdi" → "ojerdi khosr").
  // <mark> is bidi-transparent, so the original directional run stays intact.
  const dir = resolveHighlightDirection(safeText, options?.dir ?? 'auto');

  return createElement(
    'span',
    { dir, className: 'inline' },
    segments.map((segment, index) => {
      if (!segment.text) {
        return null;
      }
      if (segment.match) {
        return createElement(
          'mark',
          {
            key: `highlight-${index}`,
            className: highlightClassName,
          },
          segment.text,
        );
      }
      return createElement(
        'span',
        { key: `text-${index}` },
        segment.text,
      );
    }),
  );
};
