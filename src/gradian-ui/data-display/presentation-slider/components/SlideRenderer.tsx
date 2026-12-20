'use client';

import React from 'react';
import type { PresentationSlide } from '../types/presentation-deck.types';
import { CoverSlide } from './slides/CoverSlide';
import { SectionSlide } from './slides/SectionSlide';
import { TableSlide } from './slides/TableSlide';
import { ImageTextSlide } from './slides/ImageTextSlide';
import { RecommendationSlide } from './slides/RecommendationSlide';
import { AnalyticsSlide } from './slides/AnalyticsSlide';
import { ComposedSlide } from './slides/ComposedSlide';
import { MermaidSlide } from './slides/MermaidSlide';
import { InfographicSlide } from './slides/InfographicSlide';
import { GenericSlide } from './slides/GenericSlide';

export function SlideRenderer({
  slide,
  slideIndex,
  isActive,
}: {
  slide: PresentationSlide;
  slideIndex: number;
  isActive: boolean;
}) {
  switch (slide.type) {
    case 'cover':
      return <CoverSlide slide={slide as import('../types/presentation-deck.types').PresentationCoverSlide} slideIndex={slideIndex} />;
    case 'section':
      return <SectionSlide slide={slide as import('../types/presentation-deck.types').PresentationSectionSlide} slideIndex={slideIndex} />;
    case 'table':
      return <TableSlide slide={slide as import('../types/presentation-deck.types').PresentationTableSlide} slideIndex={slideIndex} />;
    case 'image-text':
      return <ImageTextSlide slide={slide as import('../types/presentation-deck.types').PresentationImageTextSlide} slideIndex={slideIndex} />;
    case 'recommendation':
      return <RecommendationSlide slide={slide as import('../types/presentation-deck.types').PresentationRecommendationSlide} slideIndex={slideIndex} />;
    case 'analytics':
      return <AnalyticsSlide slide={slide as import('../types/presentation-deck.types').PresentationAnalyticsSlide} slideIndex={slideIndex} isActive={isActive} />;
    case 'content':
      return <GenericSlide slide={slide} slideIndex={slideIndex} />;
    case 'composed':
      return <ComposedSlide slide={slide as import('../types/presentation-deck.types').PresentationComposedSlide} slideIndex={slideIndex} />;
    case 'mermaid':
      return <MermaidSlide slide={slide as import('../types/presentation-deck.types').PresentationMermaidSlide} slideIndex={slideIndex} />;
    case 'infographic':
      return <InfographicSlide slide={slide as import('../types/presentation-deck.types').PresentationInfographicSlide} slideIndex={slideIndex} />;
    default:
      return <GenericSlide slide={slide} slideIndex={slideIndex} />;
  }
}
