'use client';

import { useMemo } from 'react';
import { useTheme } from 'next-themes';

/**
 * Resolve whether Milkdown Crepe should use a dark theme (nord-dark)
 * from the app `next-themes` toggle (`attribute="class"`).
 */
export function useCrepeThemeIsDark(mounted = true): boolean {
  const { resolvedTheme } = useTheme();

  return useMemo(() => {
    if (!mounted || typeof window === 'undefined') return false;
    if (resolvedTheme === 'dark') return true;
    if (resolvedTheme === 'light') return false;
    // Before hydration / unresolved: follow document class from ThemeProvider
    return document.documentElement.classList.contains('dark');
  }, [mounted, resolvedTheme]);
}

export function crepeThemeDomProps(isDark: boolean): {
  className: string;
  'data-theme': 'dark' | 'light';
} {
  return {
    className: isDark ? 'crepe-dark' : '',
    'data-theme': isDark ? 'dark' : 'light',
  };
}
