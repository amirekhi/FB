'use client';

import React from 'react';
import { cn } from '@/gradian-ui/shared/utils';
import { useMarkdownBlockDir, useMarkdownDirContext } from '../MarkdownDirContext';
import { containsRtlScript } from '../../utils/markdown-direction';
import { splitLeadingSectionNumber } from '../../utils/wrap-heading-section-number.util';

export interface HeadingProps {
  children?: React.ReactNode;
  id?: string;
  [key: string]: any;
}

interface HeadingComponentProps extends HeadingProps {
  level: number;
  isSticky: boolean;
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

function Heading({ level, isSticky, children, id, ...props }: HeadingComponentProps) {
  const baseClasses = {
    1: "text-2xl font-bold mt-10 mb-6 min-w-0 max-w-full wrap-break-word overflow-wrap-anywhere text-slate-900 dark:text-slate-100 border-b-2 border-slate-300 dark:border-slate-600 pb-3",
    2: "text-xl font-bold mt-8 mb-5 min-w-0 max-w-full wrap-break-word overflow-wrap-anywhere text-slate-900 dark:text-slate-100 scroll-mt-8",
    3: "text-lg font-semibold mt-6 mb-4 min-w-0 max-w-full wrap-break-word overflow-wrap-anywhere text-slate-900 dark:text-slate-100 scroll-mt-8",
    4: "text-base font-semibold mt-4 mb-3 min-w-0 max-w-full wrap-break-word overflow-wrap-anywhere text-slate-900 dark:text-slate-100 scroll-mt-8",
  };

  const stickyClasses = {
    1: "sticky top-2 z-30 bg-white/95 dark:bg-slate-800/95 backdrop-blur-sm py-1.5 -mt-1 mb-3 scroll-mt-2",
    2: "sticky top-2 z-30 bg-white/95 dark:bg-slate-800/95 backdrop-blur-sm py-1.5 -mt-1 mb-2 scroll-mt-2",
    3: "sticky top-2 z-30 bg-white/95 dark:bg-slate-800/95 backdrop-blur-sm py-1 -mt-1 mb-2 scroll-mt-2",
    4: "sticky top-2 z-30 bg-white/95 dark:bg-slate-800/95 backdrop-blur-sm py-1 -mt-1 mb-2 scroll-mt-2",
  };

  const headingText = extractTextContent(children);
  const { dir, className: dirClassName } = useMarkdownBlockDir(headingText);
  const { forcedDir } = useMarkdownDirContext();
  const sectionParts = splitLeadingSectionNumber(headingText);
  const titleIsRtl = sectionParts ? containsRtlScript(sectionParts.title) : containsRtlScript(headingText);

  // English URS titles must keep LTR glyph order (`4-2- Process Flow`) even when
  // the document is forced RTL (FA/AR output language). Persian titles stay RTL
  // with the isolated number at the line start (right).
  const headingDir = sectionParts && !titleIsRtl ? 'ltr' : dir;

  const headingChildren = sectionParts ? (
    headingDir === 'rtl' ? (
      <>
        <span dir="ltr" className="inline-block [unicode-bidi:isolate]">
          {sectionParts.number}
        </span>{' '}
        <span className="[unicode-bidi:isolate]">{sectionParts.title}</span>
      </>
    ) : (
      <>
        <span dir="ltr" className="inline-block [unicode-bidi:isolate]">
          {sectionParts.number}
        </span>{' '}
        <span dir="ltr" className="[unicode-bidi:isolate]">
          {sectionParts.title}
        </span>
      </>
    )
  ) : (
    (children ?? null)
  );

  const className = cn(
    baseClasses[level as keyof typeof baseClasses],
    // Keep right alignment for English headings inside an RTL-forced document.
    forcedDir === 'rtl' && headingDir === 'ltr'
      ? 'text-right [unicode-bidi:embed]'
      : dirClassName,
    isSticky && stickyClasses[level as keyof typeof stickyClasses],
  );

  const headingProps = { id, className, ...props, dir: headingDir };

  switch (level) {
    case 1:
      return <h1 {...headingProps}>{headingChildren}</h1>;
    case 2:
      return <h2 {...headingProps}>{headingChildren}</h2>;
    case 3:
      return <h3 {...headingProps}>{headingChildren}</h3>;
    case 4:
      return <h4 {...headingProps}>{headingChildren}</h4>;
    default:
      return <h1 {...headingProps}>{headingChildren}</h1>;
  }
}

export interface CreateHeadingProps {
  level: number;
  isSticky: (level: number) => boolean;
}

export function createHeadingComponent({ level, isSticky }: CreateHeadingProps) {
  const HeadingComponent = ({ children, id, ...props }: HeadingProps) => (
    <Heading level={level} isSticky={isSticky(level)} id={id} {...props}>
      {children ?? null}
    </Heading>
  );
  HeadingComponent.displayName = `Heading${level}`;
  return HeadingComponent;
}
