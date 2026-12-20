'use client';

import React from 'react';
import { Download, FileSpreadsheet, FileText, Braces, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  DropdownMenuLabel,
  DropdownMenuSeparator,
} from '@/components/ui/dropdown-menu';
import { useLanguageStore } from '@/stores/language.store';
import { getDefaultLanguage } from '@/gradian-ui/shared/utils/translation-utils';
import { cn } from '@/lib/utils';

type ExportFormat = 'excel' | 'csv' | 'json';

interface TableExportProps {
  dataset: unknown;
  fileName: string;
  /** Worksheet tab name (Excel). Defaults to a sanitized `fileName`. */
  sheetName?: string;
  /** When true, locks the export trigger (e.g. while pagination is loading). */
  disabled?: boolean;
  /**
   * Optional async resolver (e.g. hierarchy forest → `{ nodes, edges }`).
   * When set, preferred over the static `dataset` snapshot at export time.
   */
  resolveDataset?: () => Promise<unknown>;
  /** Extra classes for the download trigger (e.g. match a neighboring toolbar). */
  triggerClassName?: string;
}

export function TableExport({
  dataset,
  fileName,
  sheetName,
  disabled = false,
  resolveDataset,
  triggerClassName,
}: TableExportProps) {
  const language = useLanguageStore((s) => s.language) ?? 'en';
  const defaultLanguage = getDefaultLanguage();
  const [exportingFormat, setExportingFormat] = React.useState<ExportFormat | null>(null);
  const [menuOpen, setMenuOpen] = React.useState(false);

  const isExporting = exportingFormat !== null;
  const isDisabled = disabled || isExporting;

  const buildExportFileName = React.useCallback(() => {
    const normalized = (fileName || 'rag_result')
      .trim()
      .replace(/\s+/g, '_')
      .replace(/[^A-Za-z0-9_-]/g, '_')
      .replace(/_+/g, '_')
      .replace(/^_+|_+$/g, '');

    const now = new Date();
    const stamp = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}${String(now.getDate()).padStart(2, '0')}_${String(now.getHours()).padStart(2, '0')}${String(now.getMinutes()).padStart(2, '0')}${String(now.getSeconds()).padStart(2, '0')}`;
    return `${normalized || 'rag_result'}_${stamp}`;
  }, [fileName]);

  const resolveExportDataset = React.useCallback(async () => {
    if (resolveDataset) {
      return resolveDataset();
    }
    return dataset;
  }, [dataset, resolveDataset]);

  const runExport = React.useCallback(
    async (format: ExportFormat, handler: (resolvedDataset: unknown) => Promise<void>) => {
      if (isDisabled) return;
      setExportingFormat(format);
      setMenuOpen(false);
      try {
        const resolvedDataset = await resolveExportDataset();
        await handler(resolvedDataset);
      } finally {
        setExportingFormat(null);
      }
    },
    [isDisabled, resolveExportDataset],
  );

  const handleExportExcel = React.useCallback(() => {
    void runExport('excel', async (resolvedDataset) => {
      const { exportChartDatasetAsExcel } = await import('@/gradian-ui/data-display/utils/chart-export-utils');
      await exportChartDatasetAsExcel({
        dataset: resolvedDataset,
        fileName: buildExportFileName(),
        sheetName: sheetName || fileName,
        language,
        defaultLanguage,
      });
    });
  }, [runExport, buildExportFileName, language, defaultLanguage, sheetName, fileName]);

  const handleExportCsv = React.useCallback(() => {
    void runExport('csv', async (resolvedDataset) => {
      const { exportChartDatasetAsCsv } = await import('@/gradian-ui/data-display/utils/chart-export-utils');
      exportChartDatasetAsCsv({
        dataset: resolvedDataset,
        fileName: buildExportFileName(),
        language,
        defaultLanguage,
      });
    });
  }, [runExport, buildExportFileName, language, defaultLanguage]);

  const handleExportJson = React.useCallback(() => {
    void runExport('json', async (resolvedDataset) => {
      const { exportChartDatasetAsJson } = await import('@/gradian-ui/data-display/utils/chart-export-utils');
      exportChartDatasetAsJson({ dataset: resolvedDataset, fileName: buildExportFileName() });
    });
  }, [runExport, buildExportFileName]);

  return (
    <DropdownMenu open={menuOpen} onOpenChange={(open) => !isDisabled && setMenuOpen(open)}>
      <DropdownMenuTrigger asChild>
        <Button
          type="button"
          variant="outline"
          size="sm"
          className={cn('h-7 w-7 p-0', triggerClassName)}
          disabled={isDisabled}
          aria-label="Export table data"
          title="Export table data"
        >
          {isExporting ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin text-violet-500" aria-hidden />
          ) : (
            <Download className="h-3.5 w-3.5" />
          )}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="min-w-44 rounded-lg p-1">
        <DropdownMenuLabel className="text-xs text-slate-500 dark:text-slate-400">Export</DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem onClick={handleExportExcel} disabled={isDisabled}>
          <FileSpreadsheet className="me-2 h-4 w-4 text-violet-600 dark:text-violet-300" />
          Export Excel
        </DropdownMenuItem>
        <DropdownMenuItem onClick={handleExportCsv} disabled={isDisabled}>
          <FileText className="me-2 h-4 w-4 text-violet-600 dark:text-violet-300" />
          Export CSV
        </DropdownMenuItem>
        <DropdownMenuItem onClick={handleExportJson} disabled={isDisabled}>
          <Braces className="me-2 h-4 w-4 text-violet-600 dark:text-violet-300" />
          Export JSON
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

TableExport.displayName = 'TableExport';
