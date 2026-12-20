'use client';

import { useEffect, useMemo, useRef } from 'react';
import {
  MarkdownInfographicComponentEmbed,
  toInfographicComponentSource,
} from '@/gradian-ui/infographic-components';
import { resolveInfographicLayoutVariant } from '@/gradian-ui/data-display/markdown/utils/infographic';
import { INFOGRAPHIC_COMPACT_SHELL_CLASS } from '@/gradian-ui/data-display/markdown/utils/infographic/infographic-theme';
import { cn } from '@/gradian-ui/shared/utils';

export type InfographicRendererVariant = 'default' | 'compact';

export type InfographicRendererProps = {
  syntax: string;
  /** Template type from fence meta when body starts at `data` (e.g. `compare-swot`). */
  fenceMeta?: string;
  /** Full fence language (e.g. `infographic compare-swot`). */
  fenceLanguage?: string;
  /** When true, re-render incrementally on each syntax update (AI streaming). Default false. */
  stream?: boolean;
  className?: string;
  /**
   * Layout width preset.
   * - `compact` (default): full width on sm; on lg+ capped at min(80vw, 72rem) and centred.
   * - `default`: full width of the parent.
   * Override via fence: ```infographic … full|wide|default
   */
  variant?: InfographicRendererVariant;
  /** Override theme; unused for React embeds (kept for API compatibility). */
  isDark?: boolean;
  /** Unused for React embeds (kept for API compatibility). */
  editable?: boolean;
  minHeight?: string;
  /** Cap embed height; content scrolls when exceeded (markdown viewer). */
  maxHeight?: string;
  /** Fired after the React infographic mount is ready. */
  onLoaded?: () => void;
  /** Unused for React embeds (kept for API compatibility). */
  syntaxPreThemed?: boolean;
};

const VARIANT_SHELL_CLASS: Record<InfographicRendererVariant, string> = {
  default: 'w-full',
  compact: INFOGRAPHIC_COMPACT_SHELL_CLASS,
};

export function InfographicRenderer({
  syntax,
  fenceMeta,
  fenceLanguage,
  className,
  variant: variantProp,
  minHeight = '120px',
  maxHeight,
  onLoaded,
}: InfographicRendererProps) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const onLoadedRef = useRef(onLoaded);

  const variant =
    variantProp ??
    resolveInfographicLayoutVariant({ fenceMeta, fenceLanguage });

  const source = useMemo(
    () =>
      toInfographicComponentSource(syntax, {
        fenceMeta,
        fenceLanguage,
      }),
    [syntax, fenceMeta, fenceLanguage],
  );

  useEffect(() => {
    onLoadedRef.current = onLoaded;
  }, [onLoaded]);

  useEffect(() => {
    const host = hostRef.current;
    if (!host || !source.trim()) return;

    let cancelled = false;
    const notify = () => {
      if (cancelled) return;
      if (host.querySelector('[data-infographic]')) {
        onLoadedRef.current?.();
      }
    };

    notify();
    const raf = window.requestAnimationFrame(notify);
    const t1 = window.setTimeout(notify, 50);
    const t2 = window.setTimeout(notify, 200);

    const observer =
      typeof MutationObserver !== 'undefined'
        ? new MutationObserver(() => notify())
        : null;
    observer?.observe(host, { childList: true, subtree: true });

    return () => {
      cancelled = true;
      window.cancelAnimationFrame(raf);
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      observer?.disconnect();
    };
  }, [source]);

  if (!source.trim()) {
    return null;
  }

  return (
    <div
      ref={hostRef}
      className={cn(
        'markdown-infographic-wrap',
        VARIANT_SHELL_CLASS[variant],
        maxHeight && 'overflow-auto',
        className,
      )}
      style={{ minHeight, maxHeight }}
    >
      <MarkdownInfographicComponentEmbed source={source} />
    </div>
  );
}
