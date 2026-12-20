'use client';

import { cn } from '@/lib/utils';

export type HtmlPreviewFrameProps = {
  srcDoc: string;
  title?: string;
  className?: string;
  /** Inline embed height; omit for flex fill parent. */
  minHeight?: string;
};

export function HtmlPreviewFrame({
  srcDoc,
  title = 'HTML preview',
  className,
  minHeight,
}: HtmlPreviewFrameProps) {
  return (
    <iframe
      title={title}
      srcDoc={srcDoc}
      className={cn('block w-full border-0 bg-white', className)}
      style={minHeight ? { minHeight } : undefined}
      // allow-same-origin: Estedad @font-face under /fonts must load in srcdoc
      sandbox="allow-same-origin"
      referrerPolicy="no-referrer"
    />
  );
}
