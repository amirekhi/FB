'use client';

import dynamic from 'next/dynamic';

export const BarcodeScannerInput = dynamic(
  () => import('./BarcodeScannerInput').then((m) => ({ default: m.BarcodeScannerInput })),
  { ssr: false },
);

export type { BarcodeScannerInputProps } from './BarcodeScannerInput';