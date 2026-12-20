import type { MarkdownViewerProps } from '../types';

/**
 * Read-only markdown surfaces (prompt history dialogs, preview drawers, cell previews).
 * Defer genora-form embeds — they fetch schemas and can crash on fetch failure.
 * Do **not** defer analytics: agent responses often include ```analytics``` tiles with
 * inline data, and `deferAnalytics` would leave permanent skeletons (no streaming end).
 */
export const MARKDOWN_READ_ONLY_EMBED_DEFER_PROPS = {
  deferGenoraForm: true,
} as const satisfies Partial<MarkdownViewerProps>;
