'use client';

import { useEffect, useState } from 'react';

export type NotebookBreakpoint = 'phone' | 'tablet' | 'desktop';

export function useNotebookResponsive() {
  const [bp, setBp] = useState<NotebookBreakpoint>('desktop');
  const [preferReducedMotion, setPreferReducedMotion] = useState(false);

  useEffect(() => {
    const mqPhone = window.matchMedia('(max-width: 639px)');
    const mqTablet = window.matchMedia('(max-width: 1023px)');
    const mqMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

    const update = () => {
      if (mqPhone.matches) setBp('phone');
      else if (mqTablet.matches) setBp('tablet');
      else setBp('desktop');
      setPreferReducedMotion(mqMotion.matches);
    };
    update();
    mqPhone.addEventListener('change', update);
    mqTablet.addEventListener('change', update);
    mqMotion.addEventListener('change', update);
    return () => {
      mqPhone.removeEventListener('change', update);
      mqTablet.removeEventListener('change', update);
      mqMotion.removeEventListener('change', update);
    };
  }, []);

  return {
    breakpoint: bp,
    isPhone: bp === 'phone',
    preferReducedMotion,
    useScrollLayout: bp === 'phone',
  };
}
