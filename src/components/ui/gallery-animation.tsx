'use client';

import React, { useCallback, useState } from 'react';
import { motion } from 'framer-motion';
import { cn } from '@/lib/utils';
import { GalleryLightbox } from '@/components/ui/gallery-lightbox';

export interface ExpandableGalleryProps {
  images: string[];
  className?: string;
  /** Shorter strip for inline contexts (e.g. chat bubbles). */
  compact?: boolean;
}

export const ExpandableGallery: React.FC<ExpandableGalleryProps> = ({
  images,
  className = '',
  compact = false,
}) => {
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);
  const handleClose = useCallback(() => setSelectedIndex(null), []);
  const handleChangeIndex = useCallback((index: number) => setSelectedIndex(index), []);

  if (!images.length) return null;

  const getFlexValue = (index: number) => {
    if (hoveredIndex === null) {
      return 1;
    }
    return hoveredIndex === index ? 2 : 0.5;
  };

  // Single image: hug natural aspect ratio (landscape/portrait) — no fixed square/tall strip.
  if (images.length === 1) {
    const image = images[0]!;
    return (
      <div className={cn(className)}>
        <button
          type="button"
          className="relative mx-auto block w-full max-w-6xl cursor-pointer overflow-hidden rounded-2xl shadow-sm ring-1 ring-black/5 dark:ring-white/10"
          onClick={() => setSelectedIndex(0)}
          aria-label="Open gallery image 1"
        >
          <img
            src={image}
            alt="Gallery image 1"
            className={cn(
              'h-auto w-full object-contain',
              compact ? 'max-h-[min(50vh,420px)]' : 'max-h-[min(70vh,900px)]',
            )}
          />
        </button>

        <GalleryLightbox
          images={images}
          selectedIndex={selectedIndex}
          onClose={handleClose}
          onChangeIndex={handleChangeIndex}
        />
      </div>
    );
  }

  return (
    <div className={cn(className)}>
      <div
        className={cn(
          'flex w-full gap-2.5 sm:gap-3',
          compact ? 'h-[min(14rem,36vw)]' : 'h-96',
        )}
      >
        {images.map((image, index) => (
          <motion.div
            key={`${image}-${index}`}
            className="relative cursor-pointer overflow-hidden rounded-2xl shadow-sm ring-1 ring-black/5 dark:ring-white/10"
            style={{ flex: 1 }}
            animate={{ flex: getFlexValue(index) }}
            transition={{ duration: 0.5, ease: 'easeInOut' }}
            onMouseEnter={() => setHoveredIndex(index)}
            onMouseLeave={() => setHoveredIndex(null)}
            onClick={() => setSelectedIndex(index)}
          >
            { }
            <img
              src={image}
              alt={`Gallery image ${index + 1}`}
              className="h-full w-full object-cover"
            />
            <motion.div
              className="absolute inset-0 bg-black"
              initial={{ opacity: 0 }}
              animate={{ opacity: hoveredIndex === index ? 0 : 0.3 }}
              transition={{ duration: 0.3 }}
            />
          </motion.div>
        ))}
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

ExpandableGallery.displayName = 'ExpandableGallery';
