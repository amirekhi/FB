'use client';

import React, { useMemo } from 'react';
import dynamic from 'next/dynamic';
import { createHeadingComponent } from './markdown-elements/HeadingComponents';
import { UnorderedList, OrderedList, ListItem } from './markdown-elements/ListComponents';
import { Table, TableHead, TableBody, TableRow, TableHeader, TableCell } from './markdown-elements/TableComponents';
import { MarkdownDiv, MarkdownSpan } from './markdown-elements/HtmlPassthroughComponents';
import { MarkdownImage } from './markdown-elements/ImageComponent';
import { Paragraph, Link, Blockquote, Strong, Emphasis, HorizontalRule } from './markdown-elements/TextComponents';
import { YamlFrontMatterPanel } from './markdown-elements/YamlFrontMatterPanel';
import { MarkdownGradianEntityLink } from './gradian-entity-link/MarkdownGradianEntityLink';
import { MarkdownGradianEntityLinkGroup } from './gradian-entity-link/MarkdownGradianEntityLinkGroup';
import { getStickyHeadingsChecker } from '../hooks/useStickyHeadings';
import { splitMarkdownFrontMatter } from '../utils/parse-yaml-front-matter';

const CodeComponent = dynamic(
  () =>
    import('./markdown-elements/CodeComponent').then((m) => ({
      default: m.CodeComponent,
    })),
  { ssr: false },
);

/**
 * Create custom components for ReactMarkdown with sticky headings support
 * @param stickyHeadings - Array of heading levels to make sticky (e.g., ['#', '##'])
 * @param markdownLoadedTimestamp - Timestamp when markdown finished loading (for triggering mermaid refresh)
 * @param deferMermaid - When true, show Mermaid blocks as raw code. During AI streams,
 *   incomplete fences are deferred via a streaming marker even if this is false.
 */
export type MarkdownCodeBlockPrintMode = 'code-viewer' | 'prose-wrap';

export interface CreateMarkdownComponentsOptions {
  codeBlockPrintMode?: MarkdownCodeBlockPrintMode;
  isStreaming?: boolean;
  deferInfographic?: boolean;
  deferGenoraForm?: boolean;
  deferAnalytics?: boolean;
}

export function createMarkdownComponents(
  stickyHeadings: string[] = [],
  markdownLoadedTimestamp?: number,
  deferMermaid?: boolean,
  options?: CreateMarkdownComponentsOptions,
) {
  const { isSticky } = getStickyHeadingsChecker(stickyHeadings);
  const codeBlockPrintMode = options?.codeBlockPrintMode ?? 'code-viewer';
  const isStreaming = options?.isStreaming ?? false;
  const deferInfographic = options?.deferInfographic ?? false;
  const deferGenoraForm = options?.deferGenoraForm ?? false;
  const deferAnalytics = options?.deferAnalytics ?? false;

  return {
    // Fenced blocks are fully handled by `code` (CodeViewer / embeds). Unwrap default
    // <pre> so typography monospace does not leak into genora-form and other embeds.
    pre: ({ children }: { children?: React.ReactNode }) => <>{children}</>,
    code: (props: any) => (
      <CodeComponent
        {...props}
        markdownLoadedTimestamp={markdownLoadedTimestamp}
        deferMermaid={deferMermaid}
        deferInfographic={deferInfographic}
        deferGenoraForm={deferGenoraForm}
        deferAnalytics={deferAnalytics}
        isStreaming={isStreaming}
        codeBlockPrintMode={codeBlockPrintMode}
      />
    ),
    h1: createHeadingComponent({ level: 1, isSticky }),
    h2: createHeadingComponent({ level: 2, isSticky }),
    h3: createHeadingComponent({ level: 3, isSticky }),
    h4: createHeadingComponent({ level: 4, isSticky }),
    p: Paragraph,
    ul: UnorderedList,
    ol: OrderedList,
    li: ListItem,
    a: Link,
    'gradian-entity-link': MarkdownGradianEntityLink,
    'gradian-entity-link-group': MarkdownGradianEntityLinkGroup,
    blockquote: Blockquote,
    table: Table,
    thead: TableHead,
    tbody: TableBody,
    tr: TableRow,
    th: TableHeader,
    td: TableCell,
    div: MarkdownDiv,
    span: MarkdownSpan,
    hr: HorizontalRule,
    strong: Strong,
    em: Emphasis,
    img: MarkdownImage,
  };
}

/**
 * Default markdown components (for backward compatibility)
 */
export const markdownComponents = createMarkdownComponents();

export { YamlFrontMatterPanel } from './markdown-elements/YamlFrontMatterPanel';
export {
  splitMarkdownFrontMatter,
  hasYamlFrontMatter,
  type YamlFrontMatterData,
} from '../utils/parse-yaml-front-matter';

export interface MarkdownPreviewParts {
  frontMatter: ReturnType<typeof splitMarkdownFrontMatter>['frontMatter'];
  body: string;
}

/** Split YAML front matter from markdown for preview rendering. */
export function getMarkdownPreviewParts(content: string): MarkdownPreviewParts {
  const { frontMatter, body } = splitMarkdownFrontMatter(content);
  return { frontMatter, body };
}

export interface MarkdownFrontMatterProps {
  content: string;
  className?: string;
}

/** Renders a parsed YAML front matter panel when present. */
export function MarkdownFrontMatter({ content, className }: MarkdownFrontMatterProps) {
  const frontMatter = useMemo(
    () => splitMarkdownFrontMatter(content).frontMatter,
    [content],
  );

  if (!frontMatter) {
    return null;
  }

  return <YamlFrontMatterPanel data={frontMatter} className={className} />;
}
