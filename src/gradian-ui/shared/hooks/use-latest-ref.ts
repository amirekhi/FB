'use client';

import { useLayoutEffect, useRef, type MutableRefObject } from 'react';

/**
 * Keep a ref synchronized with the latest value without writing during render.
 * Prefer this over `ref.current = value` in the render body (react-hooks/refs).
 */
export function useLatestRef<T>(value: T): MutableRefObject<T> {
  const ref = useRef(value);
  useLayoutEffect(() => {
    ref.current = value;
  });
  return ref;
}
