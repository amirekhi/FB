'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { ExternalLink, Maximize2, Minimize2 } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { CopyContent } from '@/gradian-ui/form-builder/form-elements/components/CopyContent';
import {
  buildSafeHtmlDocumentPreview,
  shouldPreviewHtmlDocument,
} from '@/gradian-ui/shared/utils/html-sanitizer';
import { HtmlPreviewFrame } from '@/domains/html-preview/components/HtmlPreviewFrame';
import { toast } from '@/components/ui/sonner';

export type HtmlDocumentPreviewProps = {
  html: string;
  title?: string;
  className?: string;
  /** Show copy-source in header */
  showCopy?: boolean;
};

export function HtmlDocumentPreview({
  html,
  title = 'HTML preview',
  className,
  showCopy = true,
}: HtmlDocumentPreviewProps) {
  const [srcDoc, setSrcDoc] = useState<string | null>(null);
  const [isMaximized, setIsMaximized] = useState(false);
  const [isPublishing, setIsPublishing] = useState(false);

  const canPreview = useMemo(() => shouldPreviewHtmlDocument(html), [html]);

  useEffect(() => {
    if (!canPreview) {
      setSrcDoc(null);
      return;
    }
    setSrcDoc(buildSafeHtmlDocumentPreview(html));
  }, [html, canPreview]);

  const handleOpenInNewPage = useCallback(async () => {
    if (isPublishing) return;
    setIsPublishing(true);
    const toastId = toast.loading('Creating shareable page…');
    try {
      const response = await fetch('/api/html-preview', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ html, title }),
      });
      const result = (await response.json()) as {
        success?: boolean;
        data?: { url?: string };
        error?: string;
      };
      if (!response.ok || !result.success || !result.data?.url) {
        throw new Error(result.error || 'Failed to create preview page');
      }
      window.open(result.data.url, '_blank', 'noopener,noreferrer');
      toast.success('Opened in new tab', { id: toastId });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Failed to open page', {
        id: toastId,
      });
    } finally {
      setIsPublishing(false);
    }
  }, [html, title, isPublishing]);

  if (!canPreview) {
    return null;
  }

  const toolbar = (
    <div className="flex shrink-0 items-center justify-end gap-1 border-b border-slate-200 bg-slate-50/95 px-2 py-1.5 dark:border-slate-700 dark:bg-slate-900/95">
      <Button
        type="button"
        variant="ghost"
        size="sm"
        className="h-8 gap-1.5 px-2 text-xs text-slate-600 hover:text-violet-700 dark:text-slate-300"
        onClick={() => setIsMaximized(true)}
        aria-label="Maximize preview"
      >
        <Maximize2 className="h-3.5 w-3.5" />
        Maximize
      </Button>
      <Button
        type="button"
        variant="ghost"
        size="sm"
        className="h-8 gap-1.5 px-2 text-xs text-slate-600 hover:text-violet-700 dark:text-slate-300"
        onClick={() => void handleOpenInNewPage()}
        disabled={isPublishing}
        aria-label="Open in new page"
      >
        <ExternalLink className="h-3.5 w-3.5" />
        Open page
      </Button>
      {showCopy ? <CopyContent content={html} className="h-8 w-8 text-slate-600" /> : null}
    </div>
  );

  const frame = srcDoc ? (
    <HtmlPreviewFrame
      srcDoc={srcDoc}
      title={title}
      className="h-[min(70vh,640px)] w-full"
    />
  ) : (
    <div className="flex h-[240px] items-center justify-center text-sm text-slate-500">
      Preparing safe HTML preview…
    </div>
  );

  return (
    <>
      <div
        className={cn(
          'overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-950',
          className,
        )}
      >
        {toolbar}
        <div className="min-h-[240px] bg-white dark:bg-slate-950">{frame}</div>
      </div>

      <Dialog open={isMaximized} onOpenChange={setIsMaximized}>
        <DialogContent
          fullScreen
          hideCloseButton
          className="flex h-dvh max-h-dvh w-full max-w-none flex-col gap-0 overflow-hidden rounded-none border-0 p-0"
        >
          <DialogTitle className="sr-only">{title}</DialogTitle>
          <div className="flex shrink-0 items-center justify-between gap-2 border-b border-slate-200 bg-white/95 px-3 py-2 dark:border-slate-800 dark:bg-slate-950/95">
            <span className="truncate text-sm font-medium text-slate-900 dark:text-slate-100">
              {title}
            </span>
            <div className="flex items-center gap-1">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="h-8 gap-1.5 px-2 text-xs"
                onClick={() => void handleOpenInNewPage()}
                disabled={isPublishing}
              >
                <ExternalLink className="h-3.5 w-3.5" />
                Open page
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="h-8 w-8"
                onClick={() => setIsMaximized(false)}
                aria-label="Exit maximize"
              >
                <Minimize2 className="h-4 w-4" />
              </Button>
            </div>
          </div>
          <div className="min-h-0 flex-1">
            {srcDoc ? (
              <HtmlPreviewFrame srcDoc={srcDoc} title={title} className="h-full min-h-0" />
            ) : null}
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
