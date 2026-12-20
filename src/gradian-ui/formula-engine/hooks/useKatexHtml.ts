'use client';

import { useEffect, useState } from 'react';
import { renderKatexToString, type RenderKatexOptions } from '../utils/load-katex.util';

/**
 * Renders TeX to KaTeX HTML after dynamically loading the library.
 * Returns null until ready (or when tex is empty / render fails).
 */
export function useKatexHtml(
  tex: string | null | undefined,
  options: RenderKatexOptions & { enabled?: boolean } = {},
): string | null {
  const { enabled = true, displayMode = false, throwOnError = false, strict = false } = options;
  const [html, setHtml] = useState<string | null>(null);

  useEffect(() => {
    if (!enabled || !tex) {
      setHtml(null);
      return;
    }

    let cancelled = false;
    void renderKatexToString(tex, { displayMode, throwOnError, strict })
      .then((next) => {
        if (!cancelled) setHtml(next);
      })
      .catch(() => {
        if (!cancelled) setHtml(null);
      });

    return () => {
      cancelled = true;
    };
  }, [tex, enabled, displayMode, throwOnError, strict]);

  return html;
}
