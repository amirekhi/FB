'use client';

import dynamic from 'next/dynamic';

export const GalleryViewer = dynamic(
  () => import('./GalleryViewer').then((m) => ({ default: m.GalleryViewer })),
  { ssr: false },
);

export type { GalleryViewerProps } from './GalleryViewer';