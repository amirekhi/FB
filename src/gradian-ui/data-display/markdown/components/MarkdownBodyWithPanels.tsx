'use client';

import React, { useMemo } from 'react';
import ReactMarkdown from 'react-markdown';
import { splitEmbeddedFrontMatterSegments } from '../utils/parse-embedded-yaml-front-matter';
import {
  MARKDOWN_REHYPE_PLUGINS,
  MARKDOWN_REMARK_PLUGINS,
} from '../utils/markdown-react-plugins';
import { YamlFrontMatterPanel } from './markdown-elements/YamlFrontMatterPanel';
import type { createMarkdownComponents } from './MarkdownComponents';
import { markdownUrlTransform } from '@/gradian-ui/shared/utils/sanitize-markdown-image-src.util';

export interface MarkdownBodyWithPanelsProps {
  body: string;
  components: ReturnType<typeof createMarkdownComponents>;
  contentKey?: string;
}

export function MarkdownBodyWithPanels({
  body,
  components,
  contentKey,
}: MarkdownBodyWithPanelsProps) {
  const segments = useMemo(() => splitEmbeddedFrontMatterSegments(body), [body]);

  return (
    <>
      {segments.map((segment, index) => {
        if (segment.type === 'frontMatter') {
          return (
            <YamlFrontMatterPanel
              key={`fm-${index}-${String(segment.data.ursId ?? segment.data.docId ?? index)}`}
              data={segment.data}
            />
          );
        }

        if (!segment.content.trim()) {
          return null;
        }

        return (
          <ReactMarkdown
            key={`md-${index}-${contentKey ?? ''}`}
            remarkPlugins={MARKDOWN_REMARK_PLUGINS}
            rehypePlugins={MARKDOWN_REHYPE_PLUGINS as any}
            components={components as any}
            urlTransform={markdownUrlTransform}
            skipHtml={false}
          >
            {segment.content}
          </ReactMarkdown>
        );
      })}
    </>
  );
}

MarkdownBodyWithPanels.displayName = 'MarkdownBodyWithPanels';
