'use client';

import React, { useState, useEffect, useRef, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ChevronUp } from 'lucide-react';
import { Button } from '../../../../components/ui/button';
import { cn } from '../../../shared/utils';
import {
  AuroraScrollRing,
  GO_TO_TOP_AURORA_BUTTON_CLASS,
} from '@/gradian-ui/layout/go-to-top/components/GoToTop';
import { useLanguageStore } from '@/stores/language.store';
import { isRTL } from '@/gradian-ui/shared/utils/translation-utils';
import { findFormScrollContainer } from './form-scroll-container';

export interface GoToTopFormProps {
  /**
   * Minimum scroll position (in pixels) before showing the button
   * @default 100
   */
  threshold?: number;

  /**
   * CSS class name
   */
  className?: string;

  /**
   * Position of the button
   * @default "bottom-right"
   */
  position?: 'bottom-right' | 'bottom-left' | 'bottom-center';

  /**
   * Whether to show the button
   * @default true
   */
  show?: boolean;

  /**
   * Optional scroll container selector (e.g., '[data-scroll-container="form-dialog-scroll"]')
   * If not provided, auto-detects FormModal / FormDialog scrollports.
   */
  scrollContainerSelector?: string;
}

/**
 * GoToTopForm — scroll-to-top FAB for form dialogs/modals.
 * Progress ring tracks the form scroll container (not the window).
 */
export const GoToTopForm: React.FC<GoToTopFormProps> = ({
  threshold = 100,
  className,
  position = 'bottom-right',
  show = true,
  scrollContainerSelector,
}) => {
  const language = useLanguageStore((s) => s.getLanguage()) ?? 'en';
  const rtl = isRTL(language);
  const [isVisible, setIsVisible] = useState(false);
  const [scrollProgress, setScrollProgress] = useState(0);
  const scrollContainerRef = useRef<HTMLElement | null>(null);
  const isVisibleRef = useRef(false);
  const scrollProgressRef = useRef(0);
  const scrollUpdateRafRef = useRef<number | null>(null);
  const animationFrameRef = useRef<number | null>(null);

  useEffect(() => {
    let mounted = true;
    let retryTimeout: ReturnType<typeof setTimeout> | null = null;
    let cleanupFn: (() => void) | null = null;
    let mutationObserver: MutationObserver | null = null;

    const getScrollInfo = (): { position: number; max: number } => {
      const container = scrollContainerRef.current;
      // Never fall back to window while targeting a form dialog — body scroll is locked
      // and window metrics read as fully scrolled (~100%).
      if (!container) return { position: 0, max: 0 };
      const max = Math.max(container.scrollHeight - container.clientHeight, 0);
      return { position: container.scrollTop, max };
    };

    const updateVisibilityAndProgress = () => {
      if (!mounted) return;
      const { position: scrollPos, max } = getScrollInfo();
      const nextVisible = scrollPos > threshold;
      const nextProgress =
        max > 0 ? Math.min(100, Math.max(0, (scrollPos / max) * 100)) : 0;

      if (nextVisible !== isVisibleRef.current) {
        isVisibleRef.current = nextVisible;
        setIsVisible(nextVisible);
      }
      if (Math.abs(nextProgress - scrollProgressRef.current) > 0.25) {
        scrollProgressRef.current = nextProgress;
        setScrollProgress(nextProgress);
      }
    };

    const scheduleVisibilityUpdate = () => {
      if (scrollUpdateRafRef.current !== null) return;
      scrollUpdateRafRef.current = requestAnimationFrame(() => {
        scrollUpdateRafRef.current = null;
        updateVisibilityAndProgress();
      });
    };

    const setupScrollListener = () => {
      if (!mounted) return null;

      const container = findFormScrollContainer(scrollContainerSelector);
      if (container) {
        scrollContainerRef.current = container;
      }

      const containerToListen = scrollContainerRef.current;
      if (!containerToListen) {
        isVisibleRef.current = false;
        scrollProgressRef.current = 0;
        setIsVisible(false);
        setScrollProgress(0);
        return () => undefined;
      }

      containerToListen.addEventListener('scroll', scheduleVisibilityUpdate, {
        passive: true,
      });

      let resizeObserver: ResizeObserver | null = null;
      if (typeof ResizeObserver !== 'undefined') {
        resizeObserver = new ResizeObserver(scheduleVisibilityUpdate);
        resizeObserver.observe(containerToListen);
        const contentChild = containerToListen.firstElementChild;
        if (contentChild instanceof HTMLElement) {
          resizeObserver.observe(contentChild);
        }
      }

      updateVisibilityAndProgress();

      return () => {
        containerToListen.removeEventListener('scroll', scheduleVisibilityUpdate);
        resizeObserver?.disconnect();
      };
    };

    cleanupFn = setupScrollListener();

    if (!scrollContainerRef.current) {
      const maxRetries = 30;
      let retries = 0;

      const retry = () => {
        if (!mounted || retries >= maxRetries) return;
        retries++;
        cleanupFn?.();
        cleanupFn = setupScrollListener();
        if (!scrollContainerRef.current && retries < maxRetries) {
          retryTimeout = setTimeout(retry, 200);
        }
      };

      if (typeof MutationObserver !== 'undefined') {
        mutationObserver = new MutationObserver(() => {
          if (!scrollContainerRef.current && mounted) {
            const container = findFormScrollContainer(scrollContainerSelector);
            if (container) {
              cleanupFn?.();
              cleanupFn = setupScrollListener();
            }
          }
        });
        mutationObserver.observe(document.body, {
          childList: true,
          subtree: true,
        });
      }

      retryTimeout = setTimeout(retry, 100);
    }

    return () => {
      mounted = false;
      if (retryTimeout) clearTimeout(retryTimeout);
      mutationObserver?.disconnect();
      cleanupFn?.();
      if (scrollUpdateRafRef.current !== null) {
        cancelAnimationFrame(scrollUpdateRafRef.current);
        scrollUpdateRafRef.current = null;
      }
      if (animationFrameRef.current !== null) {
        cancelAnimationFrame(animationFrameRef.current);
        animationFrameRef.current = null;
      }
    };
  }, [threshold, scrollContainerSelector]);

  const scrollToTop = useCallback(() => {
    const container = scrollContainerRef.current;
    if (!container) return;

    if (animationFrameRef.current !== null) {
      cancelAnimationFrame(animationFrameRef.current);
      animationFrameRef.current = null;
    }

    const start = container.scrollTop;
    const duration = 500;
    const startTime = performance.now();
    const easeInOutCubic = (t: number) =>
      t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;

    const frame = (now: number) => {
      const elapsed = now - startTime;
      const progress = Math.min(elapsed / duration, 1);
      container.scrollTop = start * (1 - easeInOutCubic(progress));
      if (progress < 1) {
        animationFrameRef.current = requestAnimationFrame(frame);
      } else {
        animationFrameRef.current = null;
      }
    };

    animationFrameRef.current = requestAnimationFrame(frame);
  }, []);

  const dialogPositionClasses: Record<typeof position, string> = {
    'bottom-right': 'bottom-5 end-5 md:end-10',
    'bottom-left': 'bottom-5 start-5 md:start-10',
    'bottom-center': 'bottom-8 start-1/2 -translate-x-1/2',
  };

  if (!show) return null;

  return (
    <AnimatePresence>
      {isVisible && (
        <motion.div
          dir={rtl ? 'rtl' : 'ltr'}
          initial={{ opacity: 0, scale: 0.5, y: 20 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.5, y: 20 }}
          transition={{
            duration: 0.3,
            ease: [0.25, 0.46, 0.45, 0.94],
          }}
          className={cn('fixed z-100', dialogPositionClasses[position], className)}
        >
          <div className="relative flex h-[46px] w-[46px] items-center justify-center">
            <AuroraScrollRing
              progress={scrollProgress}
              size={46}
              strokeWidth={3.5}
              className="absolute inset-0 drop-shadow-[0_0_10px_rgba(139,92,246,0.35)]"
            />
            <Button
              onClick={scrollToTop}
              size="icon"
              variant="outline"
              className={cn('relative z-[1]', GO_TO_TOP_AURORA_BUTTON_CLASS)}
              aria-label="Scroll to top"
            >
              <ChevronUp
                className={cn(
                  'h-3.5 w-3.5 transition-colors',
                  scrollProgress > 72
                    ? 'text-amber-500 dark:text-amber-300'
                    : 'text-violet-600 dark:text-violet-300',
                )}
              />
            </Button>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

GoToTopForm.displayName = 'GoToTopForm';
