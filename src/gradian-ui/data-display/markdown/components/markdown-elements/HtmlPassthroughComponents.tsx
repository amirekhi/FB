'use client';

import React from 'react';
import type { CSSProperties } from 'react';
import { cn } from '@/gradian-ui/shared/utils';
import { MARKDOWN_SANS_FONT_FAMILY } from '../../utils/markdown-fonts';
import { sanitizeReactStyle } from '../../utils/sanitize-inline-style.util';

type DivProps = React.HTMLAttributes<HTMLDivElement> & { node?: unknown };
type SpanProps = React.HTMLAttributes<HTMLSpanElement> & { node?: unknown };

/** Force Estedad so LLM badge `font-family` (Arial / sans-serif) matches BadgeViewer. */
function withAppSansFont(style: CSSProperties | undefined): CSSProperties | undefined {
  if (!style) return { fontFamily: MARKDOWN_SANS_FONT_FAMILY };
  return { ...style, fontFamily: MARKDOWN_SANS_FONT_FAMILY };
}

/** Safe `<div>` for sanitized markdown HTML (bars, badge rows, wrappers). */
export function MarkdownDiv({ children, className, style, node: _node, ...rest }: DivProps) {
  void _node;
  const safeStyle = sanitizeReactStyle(style);
  return (
    <div
      className={cn('font-sans', className)}
      style={withAppSansFont(safeStyle)}
      {...stripDangerousProps(rest)}
    >
      {children ?? null}
    </div>
  );
}

/** Safe `<span>` for sanitized markdown HTML (badges, colored chips). */
export function MarkdownSpan({ children, className, style, node: _node, ...rest }: SpanProps) {
  void _node;
  const safeStyle = sanitizeReactStyle(style);
  return (
    <span
      className={cn('font-sans', className)}
      style={withAppSansFont(safeStyle)}
      {...stripDangerousProps(rest)}
    >
      {children ?? null}
    </span>
  );
}

function stripDangerousProps(
  props: Record<string, unknown>,
): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(props)) {
    if (/^on[A-Z]/.test(key)) continue;
    if (key === 'dangerouslySetInnerHTML') continue;
    out[key] = value;
  }
  return out;
}
