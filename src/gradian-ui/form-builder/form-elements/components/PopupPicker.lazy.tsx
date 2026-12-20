'use client';

import dynamic from 'next/dynamic';

/**
 * Lazy PopupPicker — keeps the ~4.5k-line dialog out of shared form-elements chunks
 * until a picker is actually opened/mounted.
 */
export const PopupPicker = dynamic(
  () => import('./PopupPicker').then((m) => ({ default: m.PopupPicker })),
  { ssr: false },
);

export type { PopupPickerProps } from './PopupPicker';
