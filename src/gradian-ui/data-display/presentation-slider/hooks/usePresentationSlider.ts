'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { CarouselApi } from '@/components/ui/carousel';
import { getDefaultLanguage } from '@/gradian-ui/shared/utils/translation-utils';
import {
  getSupportedLocaleByCode,
  resolveAppLanguageCode,
} from '@/gradian-ui/shared/utils/language-availables';
import { useLanguageStore } from '@/stores/language.store';
import type { PresentationDeckDocument } from '../types/presentation-deck.types';
import { parsePresentationDeck } from '../utils/json-to-presentation-deck';
import { deckThemeToCssVars } from '../utils/deck-theme';
import { setPresentationFullscreenActive } from '../utils/presentation-fullscreen';
import { isPresentationInteractiveTarget } from '../utils/presentation-interactive-viewport.util';

export interface UsePresentationSliderOptions {
  data: PresentationDeckDocument | unknown;
  showToolbar?: boolean;
  showPageNavigation?: boolean;
  /** Stretch slides to parent height in inline viewer */
  fitHeight?: boolean;
  /** Start in fullscreen dialog (e.g. dashboard presentation mode). */
  defaultMaximized?: boolean;
  /** Start with thumbnail strip open. */
  defaultPageNavigationOpen?: boolean;
  /** Fired whenever maximized state changes (including initial mount value). */
  onMaximizedChange?: (maximized: boolean) => void;
}

const NAV_LOCK_MS = 420;

export function usePresentationSlider({
  data,
  showToolbar = true,
  showPageNavigation = true,
  fitHeight = true,
  defaultMaximized = false,
  defaultPageNavigationOpen = false,
  onMaximizedChange,
}: UsePresentationSliderOptions) {
  const storeLanguage = useLanguageStore((s) => s.language || getDefaultLanguage());
  const fallbackLang = getDefaultLanguage();

  const deck = useMemo(() => {
    if (data && typeof data === 'object' && 'deck' in data && 'slides' in data) {
      const parsed = parsePresentationDeck(data);
      if (parsed.success) return parsed.data;
    }
    const parsed = parsePresentationDeck(data);
    return parsed.success ? parsed.data : null;
  }, [data]);

  const deckLanguage = deck?.deck.language;
  const [presentationLanguage, setPresentationLanguage] = useState<string>(() =>
    resolveAppLanguageCode(deckLanguage, storeLanguage)
  );

  useEffect(() => {
    if (deckLanguage) {
      setPresentationLanguage(resolveAppLanguageCode(deckLanguage, storeLanguage));
    }
  }, [deckLanguage, storeLanguage]);

  const lang = presentationLanguage;
  const localeMeta = getSupportedLocaleByCode(lang);
  const isRtl = localeMeta?.isRTL ?? false;
  const direction: 'ltr' | 'rtl' = isRtl ? 'rtl' : 'ltr';

  const [activeIndex, setActiveIndex] = useState(0);
  const [carouselApi, setCarouselApi] = useState<CarouselApi>();
  const [isMaximized, setIsMaximized] = useState(defaultMaximized);
  const [pageNavigationOpen, setPageNavigationOpen] = useState(defaultPageNavigationOpen);
  const [exitConfirmOpen, setExitConfirmOpen] = useState(false);
  const onMaximizedChangeRef = useRef(onMaximizedChange);
  useEffect(() => {
    onMaximizedChangeRef.current = onMaximizedChange;
  }, [onMaximizedChange]);
  const navLockUntilRef = useRef(0);
  const carouselApiRef = useRef<CarouselApi | undefined>(undefined);
  useEffect(() => {
    carouselApiRef.current = carouselApi;
  }, [carouselApi]);

  useEffect(() => {
    onMaximizedChangeRef.current?.(isMaximized);
  }, [isMaximized]);

  useEffect(() => {
    if (!isMaximized) setExitConfirmOpen(false);
  }, [isMaximized]);

  const requestExitMaximized = useCallback(() => {
    if (!isMaximized) return;
    setExitConfirmOpen(true);
  }, [isMaximized]);

  const confirmExitMaximized = useCallback(() => {
    setExitConfirmOpen(false);
    setIsMaximized(false);
  }, []);

  const cancelExitMaximized = useCallback(() => {
    setExitConfirmOpen(false);
  }, []);

  const themeStyle = useMemo(
    () => (deck ? deckThemeToCssVars(deck.deck.theme, { maximized: isMaximized }) : {}),
    [deck, isMaximized]
  );

  const withNavLock = useCallback((fn: () => void) => {
    const now = Date.now();
    if (now < navLockUntilRef.current) return;
    navLockUntilRef.current = now + NAV_LOCK_MS;
    fn();
  }, []);

  const goToSlide = useCallback(
    (index: number) => {
      if (!deck) return;
      const api = carouselApiRef.current;
      const clamped = Math.max(0, Math.min(index, deck.slides.length - 1));
      const current = api?.selectedScrollSnap() ?? activeIndex;
      if (clamped === current) {
        setActiveIndex(clamped);
        return;
      }
      withNavLock(() => {
        setActiveIndex(clamped);
        api?.scrollTo(clamped);
      });
    },
    [activeIndex, deck, withNavLock]
  );

  const goNext = useCallback(() => {
    withNavLock(() => {
      carouselApiRef.current?.scrollNext();
    });
  }, [withNavLock]);

  const goPrev = useCallback(() => {
    withNavLock(() => {
      carouselApiRef.current?.scrollPrev();
    });
  }, [withNavLock]);

  useEffect(() => {
    setPresentationFullscreenActive(isMaximized);
    return () => setPresentationFullscreenActive(false);
  }, [isMaximized]);

  useEffect(() => {
    if (!carouselApi) return;
    const onSelect = () => {
      setActiveIndex(carouselApi.selectedScrollSnap());
    };
    onSelect();
    carouselApi.on('select', onSelect);
    return () => {
      carouselApi.off('select', onSelect);
    };
  }, [carouselApi]);

  useEffect(() => {
    if (!carouselApi) return;
    const root = carouselApi.rootNode();
    let wheelLock = false;
    const wheelUnlockTimer = { current: 0 as unknown as number };

    const onWheel = (e: WheelEvent) => {
      if (isPresentationInteractiveTarget(e.target)) return;

      // Trackpad pinch typically sets ctrlKey=true; never treat that as slide navigation.
      if (e.ctrlKey) return;
      if (Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return;
      e.preventDefault();

      // Two-finger horizontal scroll can fire many wheel events and otherwise "race" to ends.
      if (wheelLock) return;
      wheelLock = true;
      if (wheelUnlockTimer.current) window.clearTimeout(wheelUnlockTimer.current);
      wheelUnlockTimer.current = window.setTimeout(() => {
        wheelLock = false;
      }, 220);

      if (e.deltaX > 0) goNext();
      else goPrev();
    };
    root.addEventListener('wheel', onWheel, { passive: false });
    return () => {
      if (wheelUnlockTimer.current) window.clearTimeout(wheelUnlockTimer.current);
      root.removeEventListener('wheel', onWheel);
    };
  }, [carouselApi, goNext, goPrev]);

  useEffect(() => {
    if (!carouselApi) return;
    const root = carouselApi.rootNode();

    // Prevent embla drag from going wild on multi-touch (e.g. two-finger swipe/pinch),
    // which can cause jumps to first/last slide on some touchpads / mobile browsers.
    let multiTouchActive = false;

    const onTouchStart = (e: TouchEvent) => {
      if (isPresentationInteractiveTarget(e.target)) return;
      if (e.touches.length > 1) {
        multiTouchActive = true;
        e.preventDefault();
        e.stopPropagation();
      }
    };

    const onTouchMove = (e: TouchEvent) => {
      if (isPresentationInteractiveTarget(e.target)) return;
      if (!multiTouchActive) return;
      e.preventDefault();
      e.stopPropagation();
    };

    const onTouchEnd = (e: TouchEvent) => {
      if (e.touches.length === 0) {
        multiTouchActive = false;
      }
    };

    root.addEventListener('touchstart', onTouchStart, { passive: false, capture: true });
    root.addEventListener('touchmove', onTouchMove, { passive: false, capture: true });
    root.addEventListener('touchend', onTouchEnd, { passive: true, capture: true });
    root.addEventListener('touchcancel', onTouchEnd, { passive: true, capture: true });

    return () => {
      root.removeEventListener('touchstart', onTouchStart, true);
      root.removeEventListener('touchmove', onTouchMove, true);
      root.removeEventListener('touchend', onTouchEnd, true);
      root.removeEventListener('touchcancel', onTouchEnd, true);
    };
  }, [carouselApi]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (!deck) return;
      if (e.defaultPrevented) return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable)
      ) {
        return;
      }
      if (isMaximized && e.key === 'Escape') {
        // Ask before leaving presentation; ConfirmationMessage owns dismiss while open.
        if (!exitConfirmOpen) {
          e.preventDefault();
          e.stopPropagation();
          setExitConfirmOpen(true);
        }
        return;
      }
      if (exitConfirmOpen) return;
      const nextKey = isRtl ? 'ArrowLeft' : 'ArrowRight';
      const prevKey = isRtl ? 'ArrowRight' : 'ArrowLeft';
      if (e.key === nextKey) {
        // Capture + preventDefault stops Carousel's onKeyDownCapture from also stepping.
        e.preventDefault();
        e.stopPropagation();
        goNext();
      } else if (e.key === prevKey) {
        e.preventDefault();
        e.stopPropagation();
        goPrev();
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [deck, exitConfirmOpen, goNext, goPrev, isMaximized, isRtl]);

  return {
    deck,
    activeIndex,
    setActiveIndex,
    goToSlide,
    goNext,
    goPrev,
    carouselApi,
    setCarouselApi,
    isMaximized,
    setIsMaximized,
    exitConfirmOpen,
    requestExitMaximized,
    confirmExitMaximized,
    cancelExitMaximized,
    fitHeight,
    fillsHeight: fitHeight || isMaximized,
    showToolbar,
    showPageNavigation,
    pageNavigationOpen,
    setPageNavigationOpen,
    lang,
    fallbackLang,
    setPresentationLanguage,
    isRtl,
    direction,
    themeStyle,
  };
}
