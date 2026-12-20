'use client';

import dynamic from 'next/dynamic';

export const SignaturePad = dynamic(
  () => import('./SignaturePad').then((m) => ({ default: m.SignaturePad })),
  { ssr: false },
);

export type { SignaturePadProps, SignaturePadConfig, SignaturePadValue } from './SignaturePad';