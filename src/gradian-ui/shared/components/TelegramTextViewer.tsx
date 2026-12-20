'use client';

import React, { useMemo, type ReactNode } from 'react';
import { cn } from '@/lib/utils';
import {
  parseTelegramText,
  type TelegramBlockNode,
  type TelegramDocument,
  type TelegramInlineNode,
  type TelegramTextMarks,
} from '@/gradian-ui/shared/utils/telegram-text-formatting.util';
import { TelegramSpoilerReveal } from '@/gradian-ui/shared/components/TelegramSpoilerReveal';

export interface TelegramTextViewerProps {
  /** Raw Telegram Markdown text. Ignored when `document` is provided. */
  text?: string;
  /** Pre-parsed Telegram document (skips re-parse). */
  document?: TelegramDocument;
  className?: string;
  /** When true, spoilers start revealed. */
  revealSpoilers?: boolean;
  /** Allow click-to-reveal spoilers (default true). Ignored when using CouponReveal. */
  interactiveSpoilers?: boolean;
}

function wrapMarks(
  node: ReactNode,
  marks?: TelegramTextMarks,
  revealSpoilers?: boolean,
): ReactNode {
  let out = node;
  if (marks?.code) {
    out = (
      <code className="rounded bg-slate-100 px-1 py-0.5 font-mono text-[0.9em] dark:bg-white/10">
        {out}
      </code>
    );
  }
  if (marks?.spoiler && (typeof node === 'string' || typeof node === 'number')) {
    out = (
      <TelegramSpoilerReveal text={String(node)} revealed={revealSpoilers} />
    );
  }
  if (marks?.strike) out = <s>{out}</s>;
  if (marks?.underline) out = <u>{out}</u>;
  if (marks?.italic) out = <em>{out}</em>;
  if (marks?.bold) out = <strong className="font-bold">{out}</strong>;
  return out;
}

function renderInlines(
  nodes: TelegramInlineNode[],
  keyPrefix: string,
  revealSpoilers?: boolean,
): ReactNode[] {
  return nodes.map((node, index) => {
    const key = `${keyPrefix}-${index}`;
    if (node.type === 'text') {
      return (
        <React.Fragment key={key}>
          {wrapMarks(node.text, node.marks, revealSpoilers)}
        </React.Fragment>
      );
    }
    if (node.type === 'link') {
      return (
        <a
          key={key}
          href={node.href}
          target="_blank"
          rel="noopener noreferrer"
          className="text-sky-600 underline underline-offset-2 dark:text-sky-400"
        >
          {renderInlines(node.children, key, revealSpoilers)}
        </a>
      );
    }
    return (
      <span
        key={key}
        className="font-medium text-sky-700 dark:text-sky-300"
        title={`tg://user?id=${node.userId}`}
      >
        {renderInlines(node.children, key, revealSpoilers)}
      </span>
    );
  });
}

function renderBlock(
  block: TelegramBlockNode,
  index: number,
  revealSpoilers?: boolean,
): ReactNode {
  if (block.type === 'codeBlock') {
    return (
      <pre
        key={`b-${index}`}
        className="my-2 overflow-x-auto rounded-lg border border-slate-200 bg-slate-50 p-3 font-mono text-xs leading-5 dark:border-white/10 dark:bg-white/[0.04]"
      >
        <code>{block.text}</code>
      </pre>
    );
  }
  if (block.type === 'blockquote') {
    return (
      <blockquote
        key={`b-${index}`}
        className={cn(
          'my-2 border-s-2 border-slate-400 bg-slate-50/80 py-1 ps-3 text-slate-700',
          'dark:border-white/25 dark:bg-white/[0.03] dark:text-slate-200',
          block.expandable && 'opacity-90',
        )}
      >
        {block.lines.map((line, lineIndex) => (
          <div key={`b-${index}-l-${lineIndex}`} className="min-h-[1.25em]">
            {renderInlines(line, `b-${index}-l-${lineIndex}`, revealSpoilers)}
          </div>
        ))}
      </blockquote>
    );
  }
  return (
    <div key={`b-${index}`} className="min-h-[1.25em] whitespace-pre-wrap break-words">
      {renderInlines(block.children, `b-${index}`, revealSpoilers)}
    </div>
  );
}

/**
 * Generic viewer for classic Telegram Markdown text (or a pre-parsed document).
 */
export function TelegramTextViewer({
  text = '',
  document: richDocument,
  className,
  revealSpoilers = false,
}: TelegramTextViewerProps) {
  const doc = useMemo(
    () => richDocument ?? parseTelegramText(text),
    [richDocument, text],
  );

  return (
    <div
      className={cn(
        'space-y-1 text-sm leading-6 text-slate-800 dark:text-slate-100',
        'font-[family-name:var(--font-estedad),ui-sans-serif,system-ui,sans-serif]',
        '[&_strong]:font-bold [&_em]:italic [&_u]:underline [&_s]:line-through',
        className,
      )}
    >
      {doc.blocks.map((block, index) => renderBlock(block, index, revealSpoilers))}
    </div>
  );
}
