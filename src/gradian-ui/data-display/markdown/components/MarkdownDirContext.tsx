'use client';

import React, { createContext, useContext } from 'react';
import { cn } from '@/gradian-ui/shared/utils';
import {
  resolveDirFromFirstWord,
  type MarkdownDirOverride,
} from '../utils/markdown-direction';

export interface MarkdownDirContextValue {
  /** User toggle: auto | rtl | ltr */
  override: MarkdownDirOverride;
  /** Forced block dir when override is rtl/ltr; otherwise null (per-block). */
  forcedDir: 'rtl' | 'ltr' | null;
  /**
   * Effective document body direction (override + content detection).
   * Used for chrome that must match the document language (e.g. جدول / شکل).
   */
  contentDir: 'rtl' | 'ltr' | 'auto';
}

const MarkdownDirContext = createContext<MarkdownDirContextValue>({
  override: 'auto',
  forcedDir: null,
  contentDir: 'auto',
});

export function MarkdownDirProvider({
  override,
  contentDir = 'auto',
  children,
}: {
  override: MarkdownDirOverride;
  /** Resolved body dir from viewer (override + content probe). */
  contentDir?: 'rtl' | 'ltr' | 'auto';
  children: React.ReactNode;
}) {
  const forcedDir = override === 'rtl' || override === 'ltr' ? override : null;
  return (
    <MarkdownDirContext.Provider value={{ override, forcedDir, contentDir }}>
      {children}
    </MarkdownDirContext.Provider>
  );
}

export function useMarkdownDirContext(): MarkdownDirContextValue {
  return useContext(MarkdownDirContext);
}

/**
 * Resolve block `dir` + alignment classes.
 * Forced override wins over first-word detection and disables plaintext bidi.
 */
export function useMarkdownBlockDir(text: string): {
  dir: 'rtl' | 'ltr';
  className: string;
} {
  const { forcedDir } = useMarkdownDirContext();
  const dir = forcedDir ?? resolveDirFromFirstWord(text);

  if (forcedDir) {
    return {
      dir,
      className: cn(
        forcedDir === 'rtl' ? 'text-right' : 'text-left',
        '[unicode-bidi:embed]',
      ),
    };
  }

  return {
    dir,
    className: 'text-start [unicode-bidi:plaintext]',
  };
}
