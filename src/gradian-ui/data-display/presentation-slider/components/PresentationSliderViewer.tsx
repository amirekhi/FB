'use client';

import React from 'react';
import { PresentationSliderWrapper, type PresentationSliderWrapperProps } from './PresentationSliderWrapper';

export type PresentationSliderViewerProps = PresentationSliderWrapperProps;

export function PresentationSliderViewer(props: PresentationSliderViewerProps) {
  return <PresentationSliderWrapper {...props} />;
}
