'use client';

import React, { createContext, useContext } from 'react';
import type { CarouselApi } from '@/components/ui/carousel';
import type { PresentationDeckDocument } from '../types/presentation-deck.types';

export interface PresentationSliderContextValue {
  deck: PresentationDeckDocument;
  activeIndex: number;
  setActiveIndex: (index: number) => void;
  goToSlide: (index: number) => void;
  goNext: () => void;
  goPrev: () => void;
  carouselApi: CarouselApi | undefined;
  setCarouselApi: (api: CarouselApi | undefined) => void;
  isMaximized: boolean;
  setIsMaximized: React.Dispatch<React.SetStateAction<boolean>>;
  /** Ask before leaving fullscreen presentation (Esc / minimize). */
  requestExitMaximized: () => void;
  exitConfirmOpen: boolean;
  confirmExitMaximized: () => void;
  cancelExitMaximized: () => void;
  /** Fill parent height in inline viewer (not only fullscreen) */
  fitHeight: boolean;
  /** True when slide area should stretch to available height */
  fillsHeight: boolean;
  showToolbar: boolean;
  showPageNavigation: boolean;
  pageNavigationOpen: boolean;
  setPageNavigationOpen: React.Dispatch<React.SetStateAction<boolean>>;
  lang: string;
  fallbackLang: string;
  setPresentationLanguage: React.Dispatch<React.SetStateAction<string>>;
  isRtl: boolean;
  direction: 'ltr' | 'rtl';
  themeStyle: React.CSSProperties;
  /** Optional custom slide body (e.g. webpage sections). Falls back to SlideRenderer. */
  renderSlide?: (
    slide: import('../types/presentation-deck.types').PresentationSlide,
    slideIndex: number,
    isActive: boolean,
  ) => React.ReactNode;
  /** Prefetched payloads keyed by effective base data-source URL (viewer reuse). */
  prefetchedByBaseUrl?: Record<string, Record<string, unknown>>;
  /** Already-loaded tile datasets keyed by requirement id (viewer reuse). */
  initialChartDataByRequirementId?: Record<string, unknown>;
  /** Dynamic form/context query forwarded to chart/KPI AI controls. */
  contextQuery?: Record<string, unknown> | null;
  /** Loaded semantic models keyed by id (dashboard presentation parity). */
  semanticModelsById?: Map<string, import('@/gradian-ui/analytics/semantic-model/types/semantic-data-model').SemanticDataModel> | null;
}

const PresentationSliderContext = createContext<PresentationSliderContextValue | null>(null);

export function PresentationSliderProvider({
  value,
  children,
}: {
  value: PresentationSliderContextValue;
  children: React.ReactNode;
}) {
  return (
    <PresentationSliderContext.Provider value={value}>{children}</PresentationSliderContext.Provider>
  );
}

export function usePresentationSliderContext(): PresentationSliderContextValue {
  const ctx = useContext(PresentationSliderContext);
  if (!ctx) {
    throw new Error('usePresentationSliderContext must be used within PresentationSliderProvider');
  }
  return ctx;
}
