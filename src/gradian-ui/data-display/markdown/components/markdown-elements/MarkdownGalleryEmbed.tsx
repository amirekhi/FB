'use client';

import React, { useMemo } from 'react';
import { ExpandableGallery } from '@/components/ui/gallery-animation';
import { sanitizeMarkdownImageSrc } from '@/gradian-ui/shared/utils/sanitize-markdown-image-src.util';
import { parseGalleryImageList } from '@/domains/dynamic-webpage/utils/parse-media.util';
import { cn } from '@/lib/utils';

export interface MarkdownGalleryEmbedProps {
  source: string;
  className?: string;
}

/** Render a ```gallery``` fence body (one image URL per line) as ExpandableGallery. */
export function MarkdownGalleryEmbed({ source, className }: MarkdownGalleryEmbedProps) {
  const images = useMemo(() => {
    return parseGalleryImageList(source)
      .map((src) => sanitizeMarkdownImageSrc(src))
      .filter((src): src is string => Boolean(src));
  }, [source]);

  if (!images.length) return null;

  return (
    <ExpandableGallery images={images} className={cn('my-4 w-full', className)} />
  );
}

MarkdownGalleryEmbed.displayName = 'MarkdownGalleryEmbed';
