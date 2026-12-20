'use client';

import dynamic from 'next/dynamic';

export const ImageViewer = dynamic(
  () => import('./ImageViewer').then((m) => ({ default: m.ImageViewer })),
  { ssr: false },
);

export type { ImageViewerProps } from './ImageViewer';