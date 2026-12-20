/**
 * Shared typography tokens for MarkdownViewer (prose) and PDF/Word export.
 * Keep in sync with `tailwind.config.ts` fontFamily.sans and `public/fonts/estedad/estedad.css`.
 */

/** MarkdownViewer inherits this via body `font-sans` / `prose`. */
export const MARKDOWN_SANS_FONT_FAMILY = "'Estedad', system-ui, sans-serif";

/** Inline code in CodeComponent uses Tailwind `font-mono` (default stack). */
export const MARKDOWN_MONO_FONT_FAMILY =
  "ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, 'Liberation Mono', 'Courier New', monospace";

/**
 * Viewer stylesheet (`estedad.css`) still scopes Estedad to Persian/Arabic for on-screen
 * Latin fallback. PDF export loads the full face (no unicode-range) so body + header match.
 */
export const ESTEDAD_UNICODE_RANGE =
  'U+0600-06FF, U+0750-077F, U+08A0-08FF, U+FB50-FDFF, U+FE70-FEFF, U+200C, U+200D, U+061F, U+0621-063A, U+0641-064A, U+0660-0669, U+067E, U+0686, U+0698, U+06A9, U+06AF, U+06CC';

/**
 * Sample text for `document.fonts.load` in PDF — Persian + Latin so the full Estedad face is ready.
 */
export const ESTEDAD_PDF_FONT_LOAD_SAMPLE = 'سلامEstedadAaBb123آیابپتثجچحخدذرزژسش';

export const ESTEDAD_FONT_FILES = [
  { file: 'Estedad-Thin.woff2', weight: 100 },
  { file: 'Estedad-ExtraLight.woff2', weight: 200 },
  { file: 'Estedad-Light.woff2', weight: 300 },
  { file: 'Estedad-Regular.woff2', weight: 400 },
  { file: 'Estedad-Medium.woff2', weight: 500 },
  { file: 'Estedad-SemiBold.woff2', weight: 600 },
  { file: 'Estedad-Bold.woff2', weight: 700 },
  { file: 'Estedad-ExtraBold.woff2', weight: 800 },
  { file: 'Estedad-Black.woff2', weight: 900 },
] as const;
