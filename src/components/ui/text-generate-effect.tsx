'use client';

import { motion, type Transition } from 'framer-motion';
import {
  type ComponentPropsWithoutRef,
  type CSSProperties,
  type ElementType,
  type ReactNode,
  useMemo,
} from 'react';
import { cn } from '@/lib/utils';

type TextGenerateTagProps = {
  className?: string;
  dir?: 'auto' | 'ltr' | 'rtl';
  style?: CSSProperties;
  'aria-label'?: string;
  children?: ReactNode;
};

export type TextGenerateEffectProps<T extends ElementType = 'p'> = {
  children: string;
  as?: T;
  className?: string;
  wordClassName?: string;
  trigger?: boolean;
  staggerDuration?: number;
  transition?: Transition;
  filter?: boolean;
  /**
   * Parse lightweight inline markdown (`**bold**`, `_italic_`, `` `code` ``, `~~strike~~`)
   * so the reveal shows styled text instead of raw markers.
   */
  inlineMarkdown?: boolean;
  /** Content direction. `auto` keeps mixed RTL/LTR bidi (avoid inline-block word isolation). */
  dir?: 'auto' | 'ltr' | 'rtl';
} & Omit<ComponentPropsWithoutRef<T>, 'as' | 'children' | 'className' | 'dir' | 'style'>;

type InlineStyle = {
  bold?: boolean;
  italic?: boolean;
  code?: boolean;
  strike?: boolean;
};

type RevealToken =
  | { kind: 'ws'; value: string }
  | { kind: 'word'; value: string; style: InlineStyle };

const INLINE_MARK_RE =
  /(\*\*[^*]+?\*\*|__[^_\n]+?__|~~[^~\n]+?~~|`[^`\n]+`|\*[^*\n]+?\*|_[^_\n]+?_)/g;

function styleFromInlineChunk(chunk: string): { text: string; style: InlineStyle } | null {
  if (chunk.startsWith('**') && chunk.endsWith('**') && chunk.length > 4) {
    return { text: chunk.slice(2, -2), style: { bold: true } };
  }
  if (chunk.startsWith('__') && chunk.endsWith('__') && chunk.length > 4) {
    return { text: chunk.slice(2, -2), style: { bold: true } };
  }
  if (chunk.startsWith('~~') && chunk.endsWith('~~') && chunk.length > 4) {
    return { text: chunk.slice(2, -2), style: { strike: true } };
  }
  if (chunk.startsWith('`') && chunk.endsWith('`') && chunk.length > 2) {
    return { text: chunk.slice(1, -1), style: { code: true } };
  }
  if (chunk.startsWith('*') && chunk.endsWith('*') && chunk.length > 2 && !chunk.startsWith('**')) {
    return { text: chunk.slice(1, -1), style: { italic: true } };
  }
  if (chunk.startsWith('_') && chunk.endsWith('_') && chunk.length > 2 && !chunk.startsWith('__')) {
    return { text: chunk.slice(1, -1), style: { italic: true } };
  }
  return null;
}

/** Soft-clean block markers; keep inline emphasis for styled reveal. */
export function prepareInlineMarkdownRevealSource(markdown: string): string {
  return markdown
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/^\s*[-*+]\s+/gm, '')
    .replace(/^\s*\d+\.\s+/gm, '')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function pushWords(tokens: RevealToken[], text: string, style: InlineStyle): void {
  const parts = text.split(/(\s+)/).filter((part) => part.length > 0);
  for (const part of parts) {
    if (/^\s+$/.test(part)) {
      tokens.push({ kind: 'ws', value: part });
    } else {
      tokens.push({ kind: 'word', value: part, style });
    }
  }
}

/** Tokenize plain or inline-markdown text into animatable word/whitespace units. */
export function tokenizeTextGenerateReveal(
  source: string,
  inlineMarkdown: boolean,
): RevealToken[] {
  const tokens: RevealToken[] = [];
  if (!inlineMarkdown) {
    pushWords(tokens, source, {});
    return tokens;
  }

  const prepared = prepareInlineMarkdownRevealSource(source);
  const chunks = prepared.split(INLINE_MARK_RE);
  for (const chunk of chunks) {
    if (!chunk) continue;
    const marked = styleFromInlineChunk(chunk);
    if (marked) {
      pushWords(tokens, marked.text, marked.style);
    } else {
      pushWords(tokens, chunk, {});
    }
  }
  return tokens;
}

function wordClassForStyle(
  style: InlineStyle,
  wordClassName?: string,
  isolateWords = true,
): string {
  return cn(
    isolateWords ? 'inline-block opacity-0' : 'inline opacity-0',
    style.bold && 'font-semibold',
    style.italic && 'italic',
    style.strike && 'line-through',
    style.code && 'rounded bg-slate-100/80 px-0.5 font-mono text-[0.9em] dark:bg-slate-800/70',
    wordClassName,
  );
}

export function TextGenerateEffect<T extends ElementType = 'p'>({
  children,
  as,
  className,
  wordClassName,
  trigger = true,
  staggerDuration = 0.1,
  transition = { duration: 0.5 },
  filter = true,
  inlineMarkdown = false,
  dir,
}: TextGenerateEffectProps<T>) {
  const Tag = (as ?? 'p') as ElementType<TextGenerateTagProps>;
  const tokens = useMemo(
    () => tokenizeTextGenerateReveal(children, inlineMarkdown),
    [children, inlineMarkdown],
  );
  const isolateWords = dir !== 'auto' && dir !== 'rtl';

  const accessibleLabel = useMemo(() => {
    if (!inlineMarkdown) return children;
    return tokens.map((token) => token.value).join('');
  }, [children, inlineMarkdown, tokens]);

  return (
    <Tag
      aria-label={accessibleLabel}
      className={cn(isolateWords ? 'inline-block' : 'block w-full', className)}
      dir={dir}
      style={dir === 'auto' ? { unicodeBidi: 'plaintext' } : undefined}
    >
      <span className="sr-only">{accessibleLabel}</span>
      {tokens.map((token, i) => {
        if (token.kind === 'ws') {
          if (token.value.includes('\n')) {
            const breakCount = token.value.split('\n').length - 1;
            return (
              <span key={`br-${i}`}>
                {Array.from({ length: Math.max(breakCount, 1) }, (_, breakIndex) => (
                  <br key={breakIndex} />
                ))}
              </span>
            );
          }
          return <span key={`ws-${i}`}>{token.value}</span>;
        }
        return (
          <motion.span
            animate={
              trigger
                ? { filter: filter ? 'blur(0px)' : undefined, opacity: 1 }
                : { filter: filter ? 'blur(4px)' : undefined, opacity: 0 }
            }
            aria-hidden="true"
            className={wordClassForStyle(token.style, wordClassName, isolateWords)}
            initial={{ filter: filter ? 'blur(4px)' : undefined, opacity: 0 }}
            key={`${i}-${token.value}`}
            transition={{ ...transition, delay: i * staggerDuration }}
          >
            {token.value}
          </motion.span>
        );
      })}
    </Tag>
  );
}

export default TextGenerateEffect;
