'use client';

import React, { useCallback, useMemo, useState } from 'react';
import { cn } from '@/lib/utils';
import { GalleryLightbox } from '@/components/ui/gallery-lightbox';

/** Selector for controls that must not trigger grid/list card “open details” (`DynamicCardRenderer` `onView`). */
export const INHIBIT_DYNAMIC_CARD_VIEW_SELECTOR = '[data-inhibit-dynamic-card-view]';

export function defaultFilenameFromImageSrc(src: string, fallback = 'image.png'): string {
  const trimmed = src.trim();
  const data = /^data:image\/([^;,]+)/i.exec(trimmed);
  if (data) {
    const raw = data[1].toLowerCase().replace('jpeg', 'jpg').replace('svg+xml', 'svg');
    return `image.${raw}`;
  }
  try {
    const u = new URL(trimmed, typeof window !== 'undefined' ? window.location.origin : 'https://local.invalid');
    const last = u.pathname.split('/').pop();
    if (last && /\.(png|jpe?g|gif|webp|svg|bmp)$/i.test(last)) return last;
  } catch {
    // ignore
  }
  return fallback;
}

export type ImageViewerDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Data URL or absolute/relative image URL. */
  src: string;
  title?: string;
  caption?: string;
  /** Suggested download filename (extension respected when possible). */
  downloadFileName?: string;
  className?: string;
};

/**
 * Image maximize lightbox — same frosted fullscreen experience as {@link GalleryLightbox}
 * (used by GalleryViewer). Keeps the open/onOpenChange API for single-image callers.
 */
export function ImageViewerDialog({
  open,
  onOpenChange,
  src,
  title = 'Image',
  caption,
}: ImageViewerDialogProps) {
  const resolvedSrc = src.trim();
  const images = useMemo(() => (resolvedSrc ? [resolvedSrc] : []), [resolvedSrc]);
  const alts = useMemo(() => {
    const label = [title, caption].filter((s) => typeof s === 'string' && s.trim()).join(' — ');
    return [label || 'Image'];
  }, [title, caption]);

  const handleClose = useCallback(() => {
    onOpenChange(false);
  }, [onOpenChange]);

  const handleChangeIndex = useCallback((_index: number) => {
    // Single-image lightbox — index never changes.
  }, []);

  return (
    <GalleryLightbox
      images={images}
      selectedIndex={open && images.length > 0 ? 0 : null}
      onClose={handleClose}
      onChangeIndex={handleChangeIndex}
      alts={alts}
    />
  );
}

ImageViewerDialog.displayName = 'ImageViewerDialog';

export type ClickableDataImageThumbnailOpts = {
  className?: string;
  imgClassName?: string;
  dialogTitle?: string;
  dialogCaption?: string;
  downloadFileName?: string;
};

/**
 * Inline table/card thumbnail: opens {@link ImageViewerDialog} on click (data URLs and other image src).
 */
export function ClickableDataImageThumbnail({
  src,
  opts,
}: {
  src: string;
  opts?: ClickableDataImageThumbnailOpts;
}) {
  const trimmed = src.trim();
  const [open, setOpen] = useState(false);

  return (
    <>
      <button
        type="button"
        data-inhibit-dynamic-card-view=""
        className={cn(
          'inline-flex max-w-full cursor-zoom-in align-middle rounded-md border-0 bg-transparent p-0 outline-none',
          'ring-offset-background transition hover:opacity-95 focus-visible:ring-2 focus-visible:ring-cyan-500/40',
          opts?.className
        )}
        onPointerDown={(e) => {
          e.stopPropagation();
        }}
        onMouseDown={(e) => {
          e.stopPropagation();
        }}
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          setOpen(true);
        }}
        aria-label="Open image"
      >
        <img
          src={trimmed}
          alt=""
          className={cn(
            'max-h-12 w-auto max-w-[min(220px,100%)] rounded-md border object-contain bg-muted/50',
            opts?.imgClassName
          )}
          loading="lazy"
        />
      </button>
      <ImageViewerDialog
        open={open}
        onOpenChange={setOpen}
        src={trimmed}
        title={opts?.dialogTitle ?? 'Image'}
        caption={opts?.dialogCaption}
        downloadFileName={opts?.downloadFileName}
      />
    </>
  );
}

ClickableDataImageThumbnail.displayName = 'ClickableDataImageThumbnail';
