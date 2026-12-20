'use client';

import React, { useCallback, useMemo, useState } from 'react';
import { cn } from '@/lib/utils';
import {
  buildFlatGalleryLayout,
  flatGalleryColSpanClass,
} from '../../utils/flat-gallery-layout.util';
import { GalleryLightbox } from '@/components/ui/gallery-lightbox';

export type FlatGalleryGridProps = {
  images: string[];
  className?: string;
  /** Smaller mosaic tiles for inline contexts (e.g. chat bubbles). */
  compact?: boolean;
};

/**
 * Flat mosaic collage (alternating wide/narrow tiles) with fullscreen lightbox.
 */
export const FlatGalleryGrid: React.FC<FlatGalleryGridProps> = ({
  images,
  className,
  compact = false,
}) => {
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);
  const cells = useMemo(() => buildFlatGalleryLayout(images.length), [images.length]);
  const handleClose = useCallback(() => setSelectedIndex(null), []);
  const handleChangeIndex = useCallback((index: number) => setSelectedIndex(index), []);

  if (!images.length) return null;

  return (
    <div className={cn('w-full', className)}>
      <div
        className={cn(
          'grid grid-cols-6 gap-2.5 sm:gap-3',
          images.length === 1
            ? 'auto-rows-auto'
            : compact
              ? 'auto-rows-[clamp(7rem,16vw,12rem)]'
              : 'auto-rows-[clamp(11rem,22vw,20rem)]',
        )}
      >
        {cells.map((cell) => {
          const src = images[cell.index];
          if (!src) return null;
          const isSingle = images.length === 1;
          return (
            <button
              key={`${src}-${cell.index}`}
              type="button"
              className={cn(
                'relative min-h-0 overflow-hidden rounded-2xl bg-muted/40 text-start',
                'shadow-sm ring-1 ring-black/5 transition duration-200',
                'hover:scale-[1.01] hover:shadow-md hover:ring-black/10',
                'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2',
                'dark:ring-white/10 dark:hover:ring-white/20',
                flatGalleryColSpanClass(cell.colSpan),
                isSingle ? 'h-auto' : 'h-full',
              )}
              style={isSingle ? undefined : { aspectRatio: cell.aspectRatio }}
              onClick={() => setSelectedIndex(cell.index)}
              aria-label={`Open gallery image ${cell.index + 1}`}
            >
              { }
              <img
                src={src}
                alt={`Gallery image ${cell.index + 1}`}
                className={cn(
                  'w-full',
                  isSingle
                    ? cn(
                        'h-auto object-contain',
                        compact ? 'max-h-[min(50vh,420px)]' : 'max-h-[min(70vh,900px)]',
                      )
                    : 'h-full object-cover',
                )}
                loading="lazy"
                decoding="async"
              />
            </button>
          );
        })}
      </div>

      <GalleryLightbox
        images={images}
        selectedIndex={selectedIndex}
        onClose={handleClose}
        onChangeIndex={handleChangeIndex}
      />
    </div>
  );
};

FlatGalleryGrid.displayName = 'FlatGalleryGrid';
