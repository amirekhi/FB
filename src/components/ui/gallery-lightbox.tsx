'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { ChevronLeft, ChevronRight, Download, X } from 'lucide-react';
import { toast } from '@/components/ui/sonner';
import { DIALOG_PORTAL_OVERLAY_Z } from '@/components/ui/dialog';
import { cn } from '@/lib/utils';
import { defaultFilenameFromImageSrc } from '@/gradian-ui/form-builder/form-elements/components/ImageViewerDialog';
import { useBackButtonClose } from '@/gradian-ui/shared/utils/layout-utils';

export type GalleryLightboxProps = {
  images: string[];
  selectedIndex: number | null;
  onClose: () => void;
  onChangeIndex: (index: number) => void;
  /** Optional per-image alt text (falls back to “Gallery image N”). */
  alts?: string[];
};

/** Use in dialog `onInteractOutside` / `onPointerDownOutside` to keep host dialogs open. */
export const GALLERY_LIGHTBOX_SELECTOR = '[data-gallery-lightbox]';

/**
 * Fullscreen gallery lightbox: frosted blur backdrop, rounded image, glass controls.
 * Portaled to `document.body` so transforms / overflow on gallery ancestors cannot clip it.
 */
export function GalleryLightbox({
  images,
  selectedIndex,
  onClose,
  onChangeIndex,
  alts,
}: GalleryLightboxProps) {
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const handleBackClose = useCallback(
    (nextOpen: boolean) => {
      if (!nextOpen) onClose();
    },
    [onClose],
  );
  useBackButtonClose(selectedIndex !== null, handleBackClose);

  useEffect(() => {
    if (selectedIndex === null) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.stopPropagation();
        onClose();
        return;
      }
      if (images.length < 2) return;
      if (event.key === 'ArrowRight') {
        onChangeIndex((selectedIndex + 1) % images.length);
      } else if (event.key === 'ArrowLeft') {
        onChangeIndex((selectedIndex - 1 + images.length) % images.length);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selectedIndex, images.length, onClose, onChangeIndex]);

  useEffect(() => {
    if (selectedIndex === null) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prev;
    };
  }, [selectedIndex]);

  const goToNext = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (selectedIndex === null || images.length < 2) return;
    onChangeIndex((selectedIndex + 1) % images.length);
  };

  const goToPrev = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (selectedIndex === null || images.length < 2) return;
    onChangeIndex((selectedIndex - 1 + images.length) % images.length);
  };

  const handleSave = useCallback(
    async (e: React.MouseEvent) => {
      e.stopPropagation();
      if (selectedIndex === null) return;
      const src = images[selectedIndex]?.trim();
      if (!src) return;
      const suggestedName = defaultFilenameFromImageSrc(src, `gallery-${selectedIndex + 1}.png`);
      try {
        const res = await fetch(src, src.startsWith('data:') ? undefined : { mode: 'cors' });
        const blob = await res.blob();
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = suggestedName;
        a.rel = 'noopener';
        document.body.appendChild(a);
        a.click();
        a.remove();
        URL.revokeObjectURL(url);
        toast.success('Download started', { description: suggestedName });
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Download failed';
        toast.error('Could not save image', { description: message });
      }
    },
    [images, selectedIndex],
  );

  const controlBtnClass = cn(
    'inline-flex h-11 w-11 items-center justify-center rounded-full',
    'border border-white/20 bg-white/15 text-white shadow-lg backdrop-blur-md',
    'transition hover:bg-white/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/50',
  );

  if (!mounted || typeof document === 'undefined') return null;

  return createPortal(
    <AnimatePresence>
      {selectedIndex !== null && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          data-gallery-lightbox
          // Above nested elevated DialogContent (attachment manager, drawers, etc.).
          // Fixed z-[10070] lost to elevated dialogs with stack-depth bumps.
          className="pointer-events-auto fixed inset-0 flex items-center justify-center p-4 sm:p-8"
          style={{ zIndex: DIALOG_PORTAL_OVERLAY_Z }}
          onClick={onClose}
          role="dialog"
          aria-modal="true"
          aria-label="Gallery image lightbox"
        >
          <div
            className="absolute inset-0 bg-black/45 backdrop-blur-2xl dark:bg-black/55"
            aria-hidden
          />

          <div className="absolute end-4 top-4 z-10 flex items-center gap-2">
            <button
              type="button"
              className={controlBtnClass}
              onClick={handleSave}
              aria-label="Save image"
              title="Save"
            >
              <Download className="h-5 w-5" />
            </button>
            <button
              type="button"
              className={controlBtnClass}
              onClick={(event) => {
                event.stopPropagation();
                onClose();
              }}
              aria-label="Close"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          {images.length > 1 && (
            <button
              type="button"
              className={cn(
                'absolute start-3 top-1/2 z-10 -translate-y-1/2 sm:start-6',
                controlBtnClass,
              )}
              onClick={goToPrev}
              aria-label="Previous image"
            >
              <ChevronLeft className="h-6 w-6" />
            </button>
          )}

          <motion.div
            className="relative z-[1] max-h-[88vh] w-fit max-w-full sm:max-w-5xl"
            onClick={(e) => e.stopPropagation()}
            initial={{ opacity: 0, scale: 0.94, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 8 }}
            transition={{ type: 'spring', stiffness: 320, damping: 28 }}
          >
            <motion.img
              key={selectedIndex}
              src={images[selectedIndex]}
              alt={
                alts?.[selectedIndex]?.trim() ||
                `Gallery image ${selectedIndex + 1}`
              }
              className="mx-auto max-h-[88vh] w-auto max-w-full rounded-[1.75rem] object-contain shadow-[0_25px_80px_-20px_rgba(0,0,0,0.65)] ring-1 ring-white/20"
              initial={{ opacity: 0, scale: 0.98 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.22 }}
            />
          </motion.div>

          {images.length > 1 && (
            <button
              type="button"
              className={cn(
                'absolute end-3 top-1/2 z-10 -translate-y-1/2 sm:end-6',
                controlBtnClass,
              )}
              onClick={goToNext}
              aria-label="Next image"
            >
              <ChevronRight className="h-6 w-6" />
            </button>
          )}

          {images.length > 1 ? (
            <div
              className={cn(
                'absolute bottom-5 left-1/2 z-10 -translate-x-1/2',
                'rounded-full border border-white/20 bg-white/15 px-4 py-1.5',
                'text-sm font-medium tabular-nums text-white shadow-lg backdrop-blur-md',
              )}
            >
              {selectedIndex + 1} / {images.length}
            </div>
          ) : null}
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  );
}
