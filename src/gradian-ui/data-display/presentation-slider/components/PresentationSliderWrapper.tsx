'use client';

import React from 'react';
import { cn } from '@/lib/utils';
import { PresentationSliderProvider } from '../contexts/PresentationSliderContext';
import { usePresentationSlider } from '../hooks/usePresentationSlider';
import type { PresentationDeckDocument } from '../types/presentation-deck.types';
import { PresentationSliderContent } from './PresentationSliderContent';
import { PresentationSliderToolbar } from './PresentationSliderToolbar';
import { PresentationSliderPageNavigation } from './PresentationSliderPageNavigation';
import { PresentationSliderDialog } from './PresentationSliderDialog';

export interface PresentationSliderWrapperProps {
  data: PresentationDeckDocument | unknown;
  className?: string;
  showToolbar?: boolean;
  showPageNavigation?: boolean;
  allowFullscreen?: boolean;
  /** Stretch slides to parent height in inline viewer (default: true) */
  fitHeight?: boolean;
  /** Start in fullscreen dialog (e.g. dashboard presentation mode). */
  defaultMaximized?: boolean;
  /** Start with thumbnail strip open. */
  defaultPageNavigationOpen?: boolean;
  /** Fired whenever maximized state changes. */
  onMaximizedChange?: (maximized: boolean) => void;
  /** Prefetched payloads keyed by effective base data-source URL. */
  prefetchedByBaseUrl?: Record<string, Record<string, unknown>>;
  /** Already-loaded tile datasets keyed by requirement id. */
  initialChartDataByRequirementId?: Record<string, unknown>;
  /** Dynamic form/context query forwarded to chart/KPI AI controls. */
  contextQuery?: Record<string, unknown> | null;
  /** Loaded semantic models keyed by id (dashboard presentation parity). */
  semanticModelsById?: Map<
    string,
    import('@/gradian-ui/analytics/semantic-model/types/semantic-data-model').SemanticDataModel
  > | null;
  /** Override default SlideRenderer (keeps toolbar / nav / fullscreen). */
  renderSlide?: (
    slide: import('../types/presentation-deck.types').PresentationSlide,
    slideIndex: number,
    isActive: boolean,
  ) => React.ReactNode;
}

export function PresentationSliderWrapper({
  data,
  className,
  showToolbar = true,
  showPageNavigation = true,
  allowFullscreen = true,
  fitHeight = true,
  defaultMaximized = false,
  defaultPageNavigationOpen = false,
  onMaximizedChange,
  prefetchedByBaseUrl,
  initialChartDataByRequirementId,
  contextQuery,
  semanticModelsById,
  renderSlide,
}: PresentationSliderWrapperProps) {
  const slider = usePresentationSlider({
    data,
    showToolbar,
    showPageNavigation,
    fitHeight,
    defaultMaximized,
    defaultPageNavigationOpen,
    onMaximizedChange,
  });

  if (!slider.deck) {
    return (
      <div className={cn('rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-800', className)}>
        Invalid presentation deck data.
      </div>
    );
  }

  const showNav = showPageNavigation && slider.pageNavigationOpen;

  const contextValue = {
    deck: slider.deck,
    activeIndex: slider.activeIndex,
    setActiveIndex: slider.goToSlide,
    goToSlide: slider.goToSlide,
    goNext: slider.goNext,
    goPrev: slider.goPrev,
    carouselApi: slider.carouselApi,
    setCarouselApi: slider.setCarouselApi,
    isMaximized: slider.isMaximized,
    setIsMaximized: slider.setIsMaximized,
    requestExitMaximized: slider.requestExitMaximized,
    exitConfirmOpen: slider.exitConfirmOpen,
    confirmExitMaximized: slider.confirmExitMaximized,
    cancelExitMaximized: slider.cancelExitMaximized,
    fitHeight: slider.fitHeight,
    fillsHeight: slider.fillsHeight,
    showToolbar,
    showPageNavigation,
    pageNavigationOpen: slider.pageNavigationOpen,
    setPageNavigationOpen: slider.setPageNavigationOpen,
    lang: slider.lang,
    fallbackLang: slider.fallbackLang,
    setPresentationLanguage: slider.setPresentationLanguage,
    isRtl: slider.isRtl,
    direction: slider.direction,
    themeStyle: slider.themeStyle,
    renderSlide,
    prefetchedByBaseUrl,
    initialChartDataByRequirementId,
    contextQuery,
    semanticModelsById,
  };

  return (
    <PresentationSliderProvider value={contextValue}>
      <div
        className={cn(
          'flex min-w-0 flex-col gap-5',
          fitHeight ? 'h-full min-h-0 overflow-hidden' : 'min-h-[420px] overflow-x-hidden',
          className
        )}
        style={slider.themeStyle}
        dir={slider.direction}
      >
        {!slider.isMaximized && showToolbar ? (
          <PresentationSliderToolbar allowFullscreen={allowFullscreen} />
        ) : null}
        {!slider.isMaximized ? (
          <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden rounded-xl">
            <PresentationSliderContent />
          </div>
        ) : null}
        {!slider.isMaximized && showNav ? <PresentationSliderPageNavigation /> : null}
        {allowFullscreen ? <PresentationSliderDialog /> : null}
      </div>
    </PresentationSliderProvider>
  );
}
