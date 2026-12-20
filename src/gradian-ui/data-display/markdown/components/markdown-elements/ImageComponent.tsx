'use client';

import React, { useState } from 'react';
import type { ExtraProps } from 'react-markdown';
import { cn } from '@/gradian-ui/shared/utils';
import { ImageViewerDialog } from '@/gradian-ui/form-builder/form-elements/components/ImageViewerDialog';
import { buildFigureCaptionLabel } from '../../utils/caption-labels';
import { getFigureCaptionFromNode } from '../../utils/figure-caption-from-node';
import { sanitizeMarkdownImageSrc } from '@/gradian-ui/shared/utils/sanitize-markdown-image-src.util';
import { useMarkdownDirContext } from '../MarkdownDirContext';
import { parseCrepeImageMeta } from '../../utils/parse-crepe-image-meta';

export type MarkdownImageProps = React.ImgHTMLAttributes<HTMLImageElement> & ExtraProps;

export function MarkdownImage({
  node,
  src,
  alt,
  title,
  className,
  width,
  height,
  style,
  ...props
}: MarkdownImageProps) {
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const { contentDir } = useMarkdownDirContext();
  const meta = parseCrepeImageMeta(
    typeof alt === 'string' ? alt : undefined,
    typeof title === 'string' ? title : undefined,
  );
  const { figureNumber, figureLabel } = getFigureCaptionFromNode(node);
  const captionFromNode = buildFigureCaptionLabel(figureNumber, figureLabel, {
    dir: contentDir,
    sampleText: figureLabel || meta.titleText || meta.altText,
  });
  // Prefer structured figure caption; fall back to Crepe title/caption.
  const caption = captionFromNode || meta.titleText || null;

  const imageSrc = sanitizeMarkdownImageSrc(typeof src === 'string' ? src : undefined);
  if (!imageSrc) {
    return null;
  }

  const altText = meta.altText;
  const dialogTitle = caption || altText || 'Image';
  const ratioWidthPercent =
    meta.ratio !== 1 ? `${Math.round(meta.ratio * 1000) / 10}%` : undefined;

  // Drop event handlers from react-markdown extras so our click opens the lightbox.
  const {
    onClick: _onClick,
    onLoad: _onLoad,
    onError: _onError,
    ...imgProps
  } = props;

  const sizeStyle: React.CSSProperties = {
    ...(typeof style === 'object' && style ? style : {}),
    ...(ratioWidthPercent
      ? { width: ratioWidthPercent, maxWidth: '100%', height: 'auto' }
      : {}),
  };
  if (width != null && sizeStyle.width == null) {
    sizeStyle.width = typeof width === 'number' ? `${width}px` : width;
  }
  if (height != null && sizeStyle.height == null) {
    sizeStyle.height = typeof height === 'number' ? `${height}px` : height;
  }

  return (
    <>
      <figure className="my-6 w-full min-w-0">
        <button
          type="button"
          className={cn(
            'block max-w-full cursor-zoom-in rounded-lg border-0 bg-transparent p-0 text-start',
            'outline-none transition hover:opacity-95',
            'focus-visible:ring-2 focus-visible:ring-violet-500/50 focus-visible:ring-offset-2',
            'dark:focus-visible:ring-offset-slate-900',
            ratioWidthPercent && 'mx-auto',
          )}
          style={ratioWidthPercent ? { width: ratioWidthPercent, maxWidth: '100%' } : undefined}
          onClick={(event) => {
            event.preventDefault();
            event.stopPropagation();
            setLightboxOpen(true);
          }}
          aria-label={altText ? `View image: ${altText}` : 'View image fullscreen'}
        >
          <img
            src={imageSrc}
            alt={altText}
            title={meta.titleText || undefined}
            className={cn(
              'h-auto max-w-full rounded-lg border border-slate-200 dark:border-slate-700',
              className,
            )}
            style={sizeStyle}
            {...imgProps}
          />
        </button>
        {caption ? (
          <figcaption className="mt-2 text-center text-sm font-semibold text-slate-800 dark:text-slate-200">
            {caption}
          </figcaption>
        ) : null}
      </figure>
      <ImageViewerDialog
        open={lightboxOpen}
        onOpenChange={setLightboxOpen}
        src={imageSrc}
        title={dialogTitle}
        caption={caption || undefined}
      />
    </>
  );
}
