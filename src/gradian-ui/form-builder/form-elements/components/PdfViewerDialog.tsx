'use client';

import * as React from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { Download, Maximize2, Minimize2, X } from 'lucide-react';
import { toast } from '@/components/ui/sonner';
import { cn } from '@/lib/utils';
import { useBackButtonClose } from '@/gradian-ui/shared/utils/layout-utils';

export const PDF_LIGHTBOX_SELECTOR = '[data-pdf-lightbox]';

export type PdfViewerDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Blob URL, absolute/relative URL, or data URL for the PDF. */
  src: string;
  title?: string;
  caption?: string;
  /** Suggested download filename. */
  downloadFileName?: string;
  className?: string;
};

function defaultFilenameFromPdfSrc(src: string, fallback = 'document.pdf'): string {
  const trimmed = src.trim();
  if (/^data:application\/pdf/i.test(trimmed)) return fallback;
  try {
    const u = new URL(
      trimmed,
      typeof window !== 'undefined' ? window.location.origin : 'https://local.invalid',
    );
    const last = u.pathname.split('/').pop();
    if (last && /\.pdf$/i.test(last)) return decodeURIComponent(last);
  } catch {
    // ignore
  }
  return fallback;
}

/**
 * PDF preview lightbox — same frosted fullscreen experience as {@link GalleryLightbox}
 * / {@link ImageViewerDialog}. Keeps the open/onOpenChange API for attachment callers.
 */
export function PdfViewerDialog({
  open,
  onOpenChange,
  src,
  title = 'PDF',
  caption,
  downloadFileName,
  className,
}: PdfViewerDialogProps) {
  const [mounted, setMounted] = React.useState(false);
  const [isMaximized, setIsMaximized] = React.useState(false);
  const resolvedSrc = src.trim();
  const canShow = open && Boolean(resolvedSrc);

  React.useEffect(() => {
    setMounted(true);
  }, []);

  React.useEffect(() => {
    if (!canShow) setIsMaximized(false);
  }, [canShow]);

  const handleClose = React.useCallback(() => {
    setIsMaximized(false);
    onOpenChange(false);
  }, [onOpenChange]);

  const handleBackClose = React.useCallback(
    (nextOpen: boolean) => {
      if (!nextOpen) handleClose();
    },
    [handleClose],
  );
  useBackButtonClose(canShow, handleBackClose);

  React.useEffect(() => {
    if (!canShow) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.stopPropagation();
        if (isMaximized) {
          setIsMaximized(false);
          return;
        }
        handleClose();
        return;
      }
      if (event.key === 'f' || event.key === 'F') {
        if (event.metaKey || event.ctrlKey || event.altKey) return;
        event.preventDefault();
        setIsMaximized((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [canShow, handleClose, isMaximized]);

  React.useEffect(() => {
    if (!canShow) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prev;
    };
  }, [canShow]);

  const handleSave = React.useCallback(
    async (e: React.MouseEvent) => {
      e.stopPropagation();
      if (!resolvedSrc) return;
      const suggestedName =
        downloadFileName?.trim() ||
        defaultFilenameFromPdfSrc(resolvedSrc, title.endsWith('.pdf') ? title : 'document.pdf');
      try {
        const res = await fetch(
          resolvedSrc,
          resolvedSrc.startsWith('data:') || resolvedSrc.startsWith('blob:')
            ? undefined
            : { mode: 'cors' },
        );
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
        toast.error('Could not save PDF', { description: message });
      }
    },
    [resolvedSrc, downloadFileName, title],
  );

  const controlBtnClass = cn(
    'inline-flex h-11 w-11 items-center justify-center rounded-full',
    'border border-white/20 bg-white/15 text-white shadow-lg backdrop-blur-md',
    'transition hover:bg-white/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/50',
  );

  const label = [title, caption].filter((s) => typeof s === 'string' && s.trim()).join(' — ');

  if (!mounted || typeof document === 'undefined') return null;

  return createPortal(
    <AnimatePresence>
      {canShow ? (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          data-pdf-lightbox
          data-gallery-lightbox
          className={cn(
            'pointer-events-auto fixed inset-0 z-[10070] flex items-center justify-center',
            isMaximized ? 'p-0' : 'p-4 sm:p-8',
            className,
          )}
          onClick={handleClose}
          role="dialog"
          aria-modal="true"
          aria-label={label || 'PDF preview'}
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
              aria-label="Save PDF"
              title="Save"
            >
              <Download className="h-5 w-5" />
            </button>
            <button
              type="button"
              className={controlBtnClass}
              onClick={(event) => {
                event.stopPropagation();
                setIsMaximized((prev) => !prev);
              }}
              aria-label={isMaximized ? 'Restore PDF size' : 'Maximize PDF'}
              title={isMaximized ? 'Restore' : 'Maximize'}
            >
              {isMaximized ? (
                <Minimize2 className="h-5 w-5" aria-hidden />
              ) : (
                <Maximize2 className="h-5 w-5" aria-hidden />
              )}
            </button>
            <button
              type="button"
              className={controlBtnClass}
              onClick={(event) => {
                event.stopPropagation();
                handleClose();
              }}
              aria-label="Close"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          <motion.div
            className={cn(
              'relative z-[1] w-full',
              isMaximized
                ? 'h-[100dvh] max-w-none'
                : 'h-[min(88vh,920px)] max-w-5xl',
            )}
            onClick={(e) => e.stopPropagation()}
            initial={{ opacity: 0, scale: 0.94, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 8 }}
            transition={{ type: 'spring', stiffness: 320, damping: 28 }}
            layout
          >
            <div
              className={cn(
                'relative h-full w-full overflow-hidden bg-white',
                'shadow-[0_25px_80px_-20px_rgba(0,0,0,0.65)] ring-1 ring-white/20',
                isMaximized ? 'rounded-none' : 'rounded-[1.75rem]',
              )}
            >
              <iframe
                src={resolvedSrc}
                title={title}
                className="absolute inset-0 h-full w-full border-0 bg-white"
              />
            </div>
          </motion.div>

          {title?.trim() && !isMaximized ? (
            <div
              className={cn(
                'pointer-events-none absolute bottom-5 left-1/2 z-10 max-w-[min(90%,36rem)] -translate-x-1/2',
                'rounded-full border border-white/20 bg-white/15 px-4 py-1.5',
                'truncate text-center text-sm font-medium text-white shadow-lg backdrop-blur-md',
              )}
            >
              {title}
            </div>
          ) : null}
        </motion.div>
      ) : null}
    </AnimatePresence>,
    document.body,
  );
}

PdfViewerDialog.displayName = 'PdfViewerDialog';
