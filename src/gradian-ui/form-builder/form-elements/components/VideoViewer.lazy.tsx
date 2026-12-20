'use client';

import dynamic from 'next/dynamic';

export const VideoViewer = dynamic(
  () => import('./VideoViewer').then((m) => ({ default: m.VideoViewer })),
  { ssr: false },
);

export type { VideoViewerProps } from './VideoViewer';