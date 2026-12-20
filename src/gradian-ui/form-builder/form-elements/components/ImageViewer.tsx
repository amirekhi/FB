'use client';

// Image Viewer Component
// Displays images from URL or base64 content using Next.js Image component

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Image from 'next/image';
import { ImageOff } from 'lucide-react';
import { FormElementProps } from '../types';
import { cn } from '../../../shared/utils';
import { GalleryLightbox } from '@/components/ui/gallery-lightbox';
import { resolveAiGeneratedImageUrl } from '@/lib/images/resolve-ai-generated-image-url';

export interface ImageViewerProps extends Omit<FormElementProps, 'config'> {
  config?: any;
  sourceUrl?: string;
  content?: string; // base64 content
  alt?: string;
  /** Intrinsic/layout width hint. Use `'100%'` or omit fixed px for fluid layouts. */
  width?: number | string;
  /**
   * Intrinsic/layout height hint. Use `'auto'` so the container hugs the image
   * aspect ratio (landscape/portrait) instead of a fixed square box.
   */
  height?: number | string;
  className?: string;
  objectFit?: 'contain' | 'cover' | 'fill' | 'none' | 'scale-down';
  priority?: boolean;
  quality?: number;
  /** Called when the image resource fails to load (broken URL, network, etc.). */
  onLoadError?: () => void;
}

function isValidUrl(url: string): boolean {
  if (!url || typeof url !== 'string' || url.trim().length === 0) {
    return false;
  }
  if (url.startsWith('/') || url.startsWith('data:')) {
    return true;
  }
  try {
    new URL(url);
    return true;
  } catch {
    return false;
  }
}

function resolveImageSrc(params: {
  imageUrl: unknown;
  base64Content: unknown;
}): { imageSrc: string; useNextImage: boolean } | null {
  const imageUrl = typeof params.imageUrl === 'string' ? params.imageUrl : '';
  const base64Content =
    typeof params.base64Content === 'string' ? params.base64Content : '';

  if (imageUrl.length > 0 && isValidUrl(imageUrl)) {
    return {
      imageSrc: resolveAiGeneratedImageUrl(imageUrl),
      useNextImage: true,
    };
  }

  if (base64Content.length > 0) {
    const imageSrc = base64Content.startsWith('data:image/')
      ? base64Content
      : `data:image/jpeg;base64,${base64Content}`;
    return { imageSrc, useNextImage: false };
  }

  return null;
}

function ImageUnavailablePlaceholder({
  className,
  style,
  alt,
}: {
  className?: string;
  style?: React.CSSProperties;
  alt: string;
}) {
  return (
    <div
      className={cn(
        'relative flex min-h-[220px] w-full max-w-full flex-col items-center justify-center gap-2 rounded-lg',
        'bg-slate-100 text-slate-500 dark:bg-slate-800/80 dark:text-slate-400',
        'border border-dashed border-slate-300/80 dark:border-slate-600/80',
        'px-4 py-8',
        className,
      )}
      style={style}
      role="img"
      aria-label={`${alt} — unavailable`}
    >
      <ImageOff className="h-8 w-8 shrink-0 opacity-70" aria-hidden />
      <p className="text-center text-sm font-medium">Image unavailable</p>
      <p className="max-w-xs text-center text-xs opacity-80">
        The image could not be loaded. It may have expired or the server is unreachable.
      </p>
    </div>
  );
}

/** Stable empty/broken-image card for chat and form layouts (keeps min height). */
export function ImageViewerUnavailable(props: {
  className?: string;
  style?: React.CSSProperties;
  alt?: string;
}) {
  return (
    <ImageUnavailablePlaceholder
      className={props.className}
      style={props.style}
      alt={props.alt || 'Generated image'}
    />
  );
}

export const ImageViewer: React.FC<ImageViewerProps> = ({
  config,
  value,
  sourceUrl,
  content,
  alt,
  width = 1024,
  height = 1024,
  className,
  objectFit = 'contain',
  priority = false,
  quality = 90,
  onLoadError,
  ...props
}) => {
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);
  const [loadError, setLoadError] = useState(false);
  const openLightbox = useCallback(() => setSelectedIndex(0), []);
  const closeLightbox = useCallback(() => setSelectedIndex(null), []);
  const handleChangeIndex = useCallback((index: number) => setSelectedIndex(index), []);

  const imageUrl =
    sourceUrl ||
    config?.sourceUrl ||
    value?.url ||
    value?.sourceUrl ||
    value?.imageUrl ||
    value?.image;

  const base64Content = content || config?.content || value?.b64_json || value?.content;
  const imageAlt = alt || config?.alt || config?.imageAlt || 'Generated image';

  const resolved = useMemo(
    () => resolveImageSrc({ imageUrl, base64Content }),
    [imageUrl, base64Content],
  );

  useEffect(() => {
    setLoadError(false);
  }, [resolved?.imageSrc]);

  const handleLoadError = useCallback(() => {
    setLoadError(true);
    onLoadError?.();
  }, [onLoadError]);

  if (!resolved) return null;

  const { imageSrc, useNextImage } = resolved;
  const autoHeight = height === 'auto';
  const nextImageWidth = typeof width === 'number' ? width : 1600;
  const nextImageHeight = typeof height === 'number' ? height : 900;

  const containerClasses = cn(
    'relative overflow-hidden rounded-lg',
    autoHeight && 'h-auto w-full max-w-full',
    className,
  );

  const imageClasses = cn(
    objectFit === 'contain' && 'object-contain',
    objectFit === 'cover' && 'object-cover',
    objectFit === 'fill' && 'object-fill',
    objectFit === 'none' && 'object-none',
    objectFit === 'scale-down' && 'object-scale-down',
  );

  const containerStyle: React.CSSProperties = autoHeight
    ? {
        width: typeof width === 'number' ? '100%' : width,
        height: 'auto',
        maxWidth: '100%',
      }
    : {
        width: typeof width === 'number' ? `${width}px` : width,
        height: typeof height === 'number' ? `${height}px` : height,
        maxWidth: '100%',
        maxHeight: '100%',
      };

  if (loadError) {
    return (
      <ImageUnavailablePlaceholder
        className={className}
        style={containerStyle}
        alt={imageAlt}
      />
    );
  }

  const openTriggerProps = {
    role: 'button' as const,
    tabIndex: 0,
    'data-inhibit-dynamic-card-view': '',
    'aria-label': `${imageAlt} — open larger`,
    onPointerDown: (e: React.PointerEvent) => e.stopPropagation(),
    onMouseDown: (e: React.MouseEvent) => e.stopPropagation(),
    onClick: (e: React.MouseEvent) => {
      e.stopPropagation();
      openLightbox();
    },
    onKeyDown: (e: React.KeyboardEvent) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        e.stopPropagation();
        openLightbox();
      }
    },
  };

  const lightbox = (
    <GalleryLightbox
      images={[imageSrc]}
      selectedIndex={selectedIndex}
      onClose={closeLightbox}
      onChangeIndex={handleChangeIndex}
      alts={[imageAlt]}
    />
  );

  const isExternalUrl = imageSrc.startsWith('http://') || imageSrc.startsWith('https://');
  const isRelativeUrl = imageSrc.startsWith('/');
  const isBlobUrl = imageSrc.startsWith('blob:');
  // blob: object URLs are not Next/Image-optimizable; use native <img>.
  const canUseNextImage = useNextImage && isValidUrl(imageSrc) && !isBlobUrl;

  if (!canUseNextImage) {
    return (
      <>
        <div className={cn(containerClasses, 'cursor-zoom-in')} style={containerStyle} {...openTriggerProps}>
          <img
            src={imageSrc}
            alt={imageAlt}
            className={cn(
              imageClasses,
              'w-full max-w-full rounded-lg',
              autoHeight ? 'h-auto' : 'h-full max-h-full',
            )}
            style={{
              objectFit,
              width: '100%',
              height: autoHeight ? 'auto' : '100%',
              maxWidth: '100%',
              maxHeight: autoHeight ? 'min(70vh, 900px)' : '100%',
            }}
            onError={handleLoadError}
            {...props}
          />
        </div>
        {lightbox}
      </>
    );
  }

  return (
    <>
      <div className={cn(containerClasses, 'cursor-zoom-in')} style={containerStyle} {...openTriggerProps}>
        <Image
          src={imageSrc}
          alt={imageAlt}
          width={nextImageWidth}
          height={nextImageHeight}
          className={cn(imageClasses, 'w-full max-w-full', autoHeight ? 'h-auto' : 'max-h-full')}
          priority={priority}
          quality={quality}
          style={{
            objectFit,
            width: '100%',
            height: 'auto',
            maxWidth: '100%',
            maxHeight: autoHeight ? 'min(70vh, 900px)' : '100%',
          }}
          unoptimized={isExternalUrl || isRelativeUrl}
          onError={handleLoadError}
          {...props}
        />
      </div>
      {lightbox}
    </>
  );
};

ImageViewer.displayName = 'ImageViewer';
