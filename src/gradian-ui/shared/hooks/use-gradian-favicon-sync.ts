'use client';

import { useEffect } from 'react';
import { GRADIAN_FAVICON_URL } from '@/gradian-ui/layout/logo/constants/logo-paths';
import { syncGradianFaviconLinks } from '@/gradian-ui/shared/utils/gradian-favicon.util';

export interface UseGradianFaviconSyncOptions {
  faviconUrl?: string;
}

/** Keep the browser tab icon on the canonical Gradian favicon (matches root layout metadata). */
export function useGradianFaviconSync(options: UseGradianFaviconSyncOptions = {}) {
  const { faviconUrl = GRADIAN_FAVICON_URL } = options;

  useEffect(() => {
    syncGradianFaviconLinks(faviconUrl);
  }, [faviconUrl]);
}
