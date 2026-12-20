'use client';

import React, { useEffect, useRef, useState } from 'react';
import { ChevronDown, FileDown, Loader2 } from 'lucide-react';
// import { FileText } from 'lucide-react'; // Word export — re-enable with menu item later
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { toast } from '@/components/ui/sonner';
import { RENDER_PRINT_TOOLBAR_BTN_CLASS } from '@/gradian-ui/printout/shared/constants/render-print-toolbar';
import { PdfExportError } from '../utils/pdf-export.client';
import { WordExportError } from '../utils/word-export.client';
import { TRANSLATION_KEYS } from '@/gradian-ui/shared/translations';
import { getDefaultLanguage, getT } from '@/gradian-ui/shared/utils/translation-utils';
import { useLanguageStore } from '@/stores/language.store';

export type MarkdownDocumentExportFormat = 'pdf' | 'word';

export interface MarkdownDocumentExportControlsProps {
  onExportPdf?: () => Promise<boolean | void>;
  onExportWord?: () => Promise<boolean | void>;
  disabled?: boolean;
  className?: string;
}

/**
 * Export dropdown (PDF / Word) for markdown document toolbars.
 */
export function MarkdownDocumentExportControls({
  onExportPdf,
  onExportWord,
  disabled = false,
  className,
}: MarkdownDocumentExportControlsProps) {
  const language = useLanguageStore((s) => s.language);
  const defaultLang = getDefaultLanguage();
  const t = (key: string) => getT(key, language, defaultLang);

  const [menuOpen, setMenuOpen] = useState(false);
  const [exportingFormat, setExportingFormat] = useState<MarkdownDocumentExportFormat | null>(
    null,
  );
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const runExport = async (
    format: MarkdownDocumentExportFormat,
    handler?: () => Promise<boolean | void>,
  ) => {
    if (!handler) return;

    setExportingFormat(format);
    setMenuOpen(false);
    try {
      const completed = await handler();
      if (completed !== false) {
        toast.success(
          format === 'pdf'
            ? t(TRANSLATION_KEYS.MARKDOWN_EXPORT_PDF_SUCCESS)
            : t(TRANSLATION_KEYS.MARKDOWN_EXPORT_WORD_SUCCESS),
        );
      }
    } catch (error) {
      const message =
        error instanceof PdfExportError || error instanceof WordExportError
          ? error.message
          : format === 'pdf'
            ? t(TRANSLATION_KEYS.MARKDOWN_EXPORT_PDF_FAILED)
            : t(TRANSLATION_KEYS.MARKDOWN_EXPORT_WORD_FAILED);
      toast.error(message);
    } finally {
      setExportingFormat(null);
    }
  };

  if (!onExportPdf && !onExportWord) {
    return null;
  }

  const isExporting = exportingFormat !== null;
  const isDisabled = disabled || isExporting;

  return (
    <div className={cn('inline-flex flex-wrap items-center gap-2', className)}>
      <div ref={containerRef} className="relative inline-flex items-center">
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => setMenuOpen((open) => !open)}
          disabled={isDisabled || undefined}
          className={cn(RENDER_PRINT_TOOLBAR_BTN_CLASS, 'gap-2 rounded-full')}
          aria-expanded={menuOpen}
          aria-haspopup="menu"
        >
          {isExporting ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              <span>{t(TRANSLATION_KEYS.MARKDOWN_EXPORTING)}</span>
            </>
          ) : (
            <>
              <FileDown className="h-4 w-4" />
              <span>{t(TRANSLATION_KEYS.MARKDOWN_EXPORT)}</span>
              <ChevronDown className="h-3.5 w-3.5 opacity-70" />
            </>
          )}
        </Button>

        {menuOpen && !isExporting ? (
          <div
            role="menu"
            className="absolute start-0 top-full z-50 mt-2 w-52 overflow-hidden rounded-lg border border-slate-200 bg-white shadow-xl dark:border-slate-700 dark:bg-slate-900"
          >
            <div className="p-1">
              {onExportPdf ? (
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => void runExport('pdf', onExportPdf)}
                  className="flex w-full items-center gap-3 rounded-md px-3 py-2 text-start text-sm text-slate-800 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
                >
                  <FileDown className="h-4 w-4 shrink-0" />
                  <span>{t(TRANSLATION_KEYS.MARKDOWN_EXPORT_PDF)}</span>
                </button>
              ) : null}
              {/* Word export — hide for now; re-enable later
              {onExportWord ? (
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => void runExport('word', onExportWord)}
                  className="flex w-full items-center gap-3 rounded-md px-3 py-2 text-start text-sm text-slate-800 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
                >
                  <FileText className="h-4 w-4 shrink-0" />
                  <span>Export Word</span>
                </button>
              ) : null}
              */}
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}

MarkdownDocumentExportControls.displayName = 'MarkdownDocumentExportControls';
