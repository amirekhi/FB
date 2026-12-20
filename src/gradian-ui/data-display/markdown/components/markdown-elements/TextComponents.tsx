'use client';

import React from 'react';
import type { ExtraProps } from 'react-markdown';
import type { Element, ElementContent } from 'hast';
import { cn } from '@/gradian-ui/shared/utils';
import { sanitizeReactStyle } from '../../utils/sanitize-inline-style.util';
import { useMarkdownBlockDir } from '../MarkdownDirContext';

export interface ParagraphProps extends ExtraProps {
  children?: React.ReactNode;
  [key: string]: any;
}

const PARAGRAPH_BASE_CLASS =
  'mb-4 min-w-0 max-w-full text-slate-700 dark:text-slate-300 leading-7 wrap-break-word overflow-wrap-anywhere';

/** Block-level tags that must not be wrapped in `<p>` (e.g. images rendered as `<figure>`). */
const BLOCK_LEVEL_TAGS = new Set([
  'img',
  'figure',
  'video',
  'iframe',
  'picture',
  'svg',
  'div',
  'pre',
  'table',
  'ul',
  'ol',
  'section',
  'article',
  'aside',
  'blockquote',
  'hr',
]);

function isBlockElement(node: ElementContent): node is Element {
  return node.type === 'element' && BLOCK_LEVEL_TAGS.has(node.tagName);
}

function paragraphHasBlockContent(node: unknown): boolean {
  if (!node || typeof node !== 'object') return false;
  const element = node as Element;
  if (element.type !== 'element') return false;
  return element.children?.some(isBlockElement) ?? false;
}

/** react-markdown may pass already-rendered block nodes (e.g. CodeComponent → `<div>`). */
function reactChildrenHaveBlockNode(children: React.ReactNode): boolean {
  return React.Children.toArray(children).some((child) => {
    if (!React.isValidElement(child)) return false;
    if (typeof child.type === 'string' && BLOCK_LEVEL_TAGS.has(child.type)) return true;
    if (child.type === React.Fragment) {
      return reactChildrenHaveBlockNode(
        (child.props as { children?: React.ReactNode }).children,
      );
    }
    return false;
  });
}

function extractTextContent(node: React.ReactNode): string {
  if (typeof node === 'string' || typeof node === 'number') {
    return String(node);
  }

  if (Array.isArray(node)) {
    return node.map(extractTextContent).join('');
  }

  if (React.isValidElement<{ children?: React.ReactNode }>(node)) {
    return extractTextContent(node.props.children);
  }

  return '';
}

export function Paragraph({ children, node, style, className }: ParagraphProps) {
  const { dir, className: dirClassName } = useMarkdownBlockDir(extractTextContent(children));
  const safeStyle = sanitizeReactStyle(style);

  if (paragraphHasBlockContent(node) || reactChildrenHaveBlockNode(children)) {
    return (
      <div className={cn(PARAGRAPH_BASE_CLASS, dirClassName, className)} style={safeStyle}>
        {children || ''}
      </div>
    );
  }

  return (
    <p dir={dir} className={cn(PARAGRAPH_BASE_CLASS, dirClassName, className)} style={safeStyle}>
      {children || ''}
    </p>
  );
}

export interface LinkProps {
  href?: string;
  children?: React.ReactNode;
  target?: string;
  rel?: string;
  [key: string]: any;
}

const DANGEROUS_LINK_PROTOCOLS = /^\s*(javascript|data|vbscript|file):/i;

export interface BlockquoteProps {
  children?: React.ReactNode;
  [key: string]: any;
}

export interface StrongProps {
  children?: React.ReactNode;
  [key: string]: any;
}

export interface EmphasisProps {
  children?: React.ReactNode;
  [key: string]: any;
}

export function Link({ href, children, target, rel, ...rest }: LinkProps) {
  const safeHref =
    href && typeof href === 'string' && !DANGEROUS_LINK_PROTOCOLS.test(href.trim())
      ? href
      : undefined;

  return (
    <a
      {...rest}
      href={safeHref}
      className="text-violet-600 dark:text-violet-400 hover:underline wrap-break-word overflow-wrap-anywhere"
      target={safeHref ? (target ?? '_blank') : undefined}
      rel={safeHref ? (rel ?? 'noopener noreferrer') : undefined}
    >
      {children || ''}
    </a>
  );
}

export function Blockquote({ children }: BlockquoteProps) {
  const { dir, className: dirClassName } = useMarkdownBlockDir(extractTextContent(children));

  return (
    <blockquote
      dir={dir}
      className={cn(
        'my-4 box-border w-full min-w-0 max-w-full overflow-visible rounded-lg p-0',
        'border-s-4 border-violet-500 bg-violet-50 text-slate-700',
        // Inset ring stays inside the box so parent overflow-x-clip cannot crop
        // the end/start edges (especially visible for RTL quotes).
        'ring-1 ring-inset ring-violet-200/80',
        'dark:border-violet-400 dark:bg-violet-950/20 dark:text-slate-300 dark:ring-violet-800/70',
      )}
    >
      <div
        className={cn(
          'min-w-0 max-w-full wrap-break-word py-3',
          // Explicit logical padding on both sides — do not rely on blockquote
          // padding, which prose / overflow clipping can effectively eat in RTL.
          'ps-4 pe-4',
          '[overflow-wrap:anywhere]',
          dirClassName,
          '[&_p]:mb-2 [&_p]:leading-relaxed [&_p:last-child]:mb-0',
        )}
      >
        {children || ''}
      </div>
    </blockquote>
  );
}

export function Strong({ children }: StrongProps) {
  return (
    <strong className="font-semibold text-slate-900 dark:text-slate-100">
      {children || ''}
    </strong>
  );
}

export function Emphasis({ children }: EmphasisProps) {
  return (
    <em className="italic text-slate-700 dark:text-slate-300">{children || ''}</em>
  );
}

export function HorizontalRule() {
  return (
    <hr className="my-8 border-slate-200 dark:border-slate-700" />
  );
}
