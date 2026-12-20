'use client';

import React, { useCallback } from 'react';
import {
  Carousel,
  CarouselContent,
  CarouselItem,
} from '@/components/ui/carousel';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { usePresentationSliderContext } from '../contexts/PresentationSliderContext';
import { SlideRenderer } from './SlideRenderer';
import { allowPresentationCarouselDrag } from '../utils/presentation-interactive-viewport.util';

export function PresentationSliderContent() {
  const {
    deck,
    activeIndex,
    goNext,
    goPrev,
    setCarouselApi,
    direction,
    isRtl,
    fillsHeight,
    isMaximized,
    renderSlide,
  } = usePresentationSliderContext();
  const slideCount = deck.slides.length;
  const canGoPrev = activeIndex > 0;
  const canGoNext = activeIndex < slideCount - 1;
  // In RTL, forward is toward the left — mirror control sides and chevrons.
  const prevSideClass = isRtl ? 'right-2' : 'left-2';
  const nextSideClass = isRtl ? 'left-2' : 'right-2';
  const PrevIcon = isRtl ? ArrowRight : ArrowLeft;
  const NextIcon = isRtl ? ArrowLeft : ArrowRight;

  const watchDrag = useCallback(
    (_emblaApi: unknown, evt: MouseEvent | TouchEvent | PointerEvent) =>
      allowPresentationCarouselDrag(evt.target),
    [],
  );

  return (
    <Carousel
      key={direction}
      opts={{
        align: 'start',
        loop: false,
        watchDrag,
        // One slide per step — avoid skip from fractional/gap snaps.
        skipSnaps: false,
        dragFree: false,
        containScroll: 'trimSnaps',
        direction,
      }}
      setApi={setCarouselApi}
      className={cn(
        'relative w-full min-w-0 touch-pan-y select-none',
        fillsHeight && 'flex h-full min-h-0 flex-1 flex-col [&>div]:h-full [&>div]:min-h-0'
      )}
      // Let the hook own arrow keys (avoids Carousel capture + window = double step).
      onKeyDownCapture={(e) => {
        if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
          e.preventDefault();
          e.stopPropagation();
        }
      }}
    >
      <CarouselContent
        className={cn(
          // Cancel default carousel gap so each snap is exactly one full slide.
          '!-ms-0',
          fillsHeight && 'h-full min-h-0 flex-1 [&>div]:h-full [&>div]:min-h-0 [&>div>div]:h-full'
        )}
      >
        {deck.slides.map((slide, index) => {
          // Mount only the active slide and its neighbors — mounting every
          // analytics chart at once freezes dashboard presentation mode.
          const shouldMount = Math.abs(index - activeIndex) <= 1;
          return (
            <CarouselItem
              key={slide.id}
              className={cn(
                'basis-full !ps-0',
                fillsHeight && 'h-full',
              )}
            >
              <div
                className={cn(
                  'w-full max-w-full',
                  fillsHeight
                    ? 'h-full min-h-0'
                    : 'aspect-16/10 min-h-[240px] sm:min-h-[280px] md:min-h-[420px]'
                )}
              >
                <div className={cn('h-full min-h-0', fillsHeight && 'overflow-hidden')}>
                  {shouldMount ? (
                    renderSlide ? (
                      renderSlide(slide, index, index === activeIndex)
                    ) : (
                      <SlideRenderer slide={slide} slideIndex={index} isActive={index === activeIndex} />
                    )
                  ) : (
                    <div className="h-full min-h-0 w-full" aria-hidden />
                  )}
                </div>
              </div>
            </CarouselItem>
          );
        })}
      </CarouselContent>

      <Button
        type="button"
        variant="outline"
        size="icon"
        className={cn(
          'absolute top-1/2 z-10 hidden h-9 w-9 -translate-y-1/2 rounded-full md:flex',
          prevSideClass,
          'border border-slate-900/15 bg-white/95 text-slate-900 shadow-md backdrop-blur-sm',
          'hover:bg-white hover:text-slate-950 hover:shadow-lg',
          'disabled:opacity-40',
          isMaximized &&
            'border-white/30 bg-black/45 text-white hover:bg-black/60 hover:text-white',
        )}
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          goPrev();
        }}
        disabled={!canGoPrev}
        aria-label="Previous slide"
      >
        <PrevIcon className="h-4 w-4" strokeWidth={2.25} />
      </Button>

      <Button
        type="button"
        variant="outline"
        size="icon"
        className={cn(
          'absolute top-1/2 z-10 hidden h-9 w-9 -translate-y-1/2 rounded-full md:flex',
          nextSideClass,
          'border border-slate-900/15 bg-white/95 text-slate-900 shadow-md backdrop-blur-sm',
          'hover:bg-white hover:text-slate-950 hover:shadow-lg',
          'disabled:opacity-40',
          isMaximized &&
            'border-white/30 bg-black/45 text-white hover:bg-black/60 hover:text-white',
        )}
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          goNext();
        }}
        disabled={!canGoNext}
        aria-label="Next slide"
      >
        <NextIcon className="h-4 w-4" strokeWidth={2.25} />
      </Button>
    </Carousel>
  );
}
