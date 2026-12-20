'use client';

import React, {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useState,
} from 'react';
import { ChevronDown, ScanBarcode } from 'lucide-react';
import { ulid } from 'ulid';
import { Button } from '@/components/ui/button';
import { Tooltip, TooltipContent, TooltipTrigger, TooltipProvider } from '@/components/ui/tooltip';
import { BarcodeScannerWrapper, BarcodeScannerResultDialog } from '@/gradian-ui/barcode-management';
import type { ScannedBarcode as BarcodeValue, BarcodeFormat } from '@/gradian-ui/barcode-management';
import { TRANSLATION_KEYS } from '@/gradian-ui/shared/translations';
import { getDefaultLanguage, getT } from '@/gradian-ui/shared/utils/translation-utils';
import { useLanguageStore } from '@/stores/language.store';
import { cn, validateField } from '../../../shared/utils';
import { getLabelClasses, errorTextClasses, baseInputClasses,
  inputErrorBorderClasses,
} from '../utils/field-styles';
import type { FormElementProps, FormElementRef } from '../types';
import { BadgeRenderer, type BadgeItem } from '../utils/badge-viewer';

export interface BarcodeScannerInputProps
  extends Omit<FormElementProps, 'value' | 'onChange' | 'config'> {
  config: any;
  value?: BarcodeValue[] | null;
  onChange?: (value: BarcodeValue[] | null) => void;
  /** View-only: same UI as the form field, without opening the scanner or editing values. */
  readOnly?: boolean;
  /** Compact read-only: click summary to open scrollable/searchable results dialog (table/card). */
  openInDialogOnClick?: boolean;
}

const buildSingleBarcode = (raw: string, format: string): BarcodeValue => {
  const now = new Date();
  return {
    id: ulid(),
    label: raw,
    format,
    createdAt: now.toISOString(),
    count: 1,
  };
};

function lineSuffix(
  item: BarcodeValue,
  showQty: boolean,
  showAmt: boolean,
): string {
  const c = item.count ?? 1;
  const a = item.amount ?? 1;
  if (showQty && showAmt) return ` x ${c} (${a})`;
  if (showQty) return ` x ${c}`;
  if (showAmt) return ` (${a})`;
  return '';
}

/** `items: n | total quantity: … | total amount: …` — omit segments when flags are off. */
function formatAggregateSummaryPipe(
  items: BarcodeValue[],
  opts: {
    itemsLabel: string;
    totalQtyLabel: string;
    totalAmtLabel: string;
    enableChangeCount: boolean;
    enableAmountChange: boolean;
  },
): string {
  const n = items.length;
  const sumQty = items.reduce((s, item) => s + (item.count ?? 1), 0);
  const sumAmt = items.reduce((s, item) => s + (item.amount ?? 1), 0);
  const parts: string[] = [`${opts.itemsLabel}: ${n}`];
  if (opts.enableChangeCount) {
    parts.push(`${opts.totalQtyLabel}: ${sumQty}`);
  }
  if (opts.enableAmountChange) {
    parts.push(`${opts.totalAmtLabel}: ${sumAmt}`);
  }
  return parts.join(' | ');
}

/** Receipt-style lines + total; rendered below the input (no scroll). */
function BarcodeScanReceiptOutside({
  items,
  enableChangeCount,
  enableAmountChange,
  itemsLabel,
  totalQtyLabel,
  totalAmtLabel,
  fullWidthLines = false,
}: {
  items: BarcodeValue[];
  enableChangeCount: boolean;
  enableAmountChange: boolean;
  itemsLabel: string;
  totalQtyLabel: string;
  totalAmtLabel: string;
  fullWidthLines?: boolean;
}) {
  const showQty = enableChangeCount;
  const showAmt = enableAmountChange;

  const sumQty = items.reduce((s, item) => s + (item.count ?? 1), 0);
  const sumAmt = items.reduce((s, item) => s + (item.amount ?? 1), 0);

  return (
    <div className="flex flex-col gap-1 w-full min-w-0 items-start text-start">
      {items.map((item) => {
        const label = item.label ?? '';
        const suffix = lineSuffix(item, showQty, showAmt);
        return (
          <div key={item.id} className="w-full min-w-0">
            {suffix ? (
              <div className="flex w-full min-w-0 items-end justify-start gap-1 text-xs leading-tight">
                <span
                  className={cn(
                    'truncate shrink min-w-0 font-mono text-slate-900 dark:text-slate-100 text-start',
                    fullWidthLines ? 'flex-1' : 'max-w-[55%]',
                  )}
                  dir="auto"
                  title={label}
                >
                  {label}
                </span>
                <span
                  className="flex-1 min-w-[8px] border-b border-dotted border-slate-300 dark:border-slate-600 mb-[3px]"
                  aria-hidden
                />
                <span className="shrink-0 whitespace-nowrap tabular-nums text-slate-800 dark:text-slate-200">
                  {suffix}
                </span>
              </div>
            ) : (
              <div
                className="truncate font-mono text-xs text-slate-900 dark:text-slate-100 text-start"
                dir="auto"
                title={label}
              >
                {label}
              </div>
            )}
          </div>
        );
      })}
      {/* Subtotal row: item count on the start; total qty / amount on the end (input header keeps full pipe aggregate). */}
      <div className="mt-1 pt-1 border-t border-slate-200 dark:border-slate-700 flex w-full min-w-0 flex-row flex-wrap items-center justify-between gap-x-3 gap-y-1">
        <div className="min-w-0 text-[11px] text-slate-600 dark:text-slate-400 text-start tabular-nums">
          <span className="text-slate-500">{itemsLabel}</span>
          <span className="mx-1">:</span>
          <span className="font-medium text-slate-800 dark:text-slate-200">{items.length}</span>
        </div>
        <div className="flex min-w-0 flex-wrap items-center justify-end gap-x-4 gap-y-0.5 text-[11px] tabular-nums ms-auto text-end">
          {enableChangeCount && (
            <span>
              <span className="text-slate-500 dark:text-slate-400">{totalQtyLabel}</span>
              <span className="mx-1">:</span>
              <span className="font-medium text-slate-800 dark:text-slate-200">{sumQty}</span>
            </span>
          )}
          {enableAmountChange && (
            <span>
              <span className="text-slate-500 dark:text-slate-400">{totalAmtLabel}</span>
              <span className="mx-1">:</span>
              <span className="font-medium text-slate-800 dark:text-slate-200">{sumAmt}</span>
            </span>
          )}
        </div>
      </div>
    </div>
  );
}

export const BarcodeScannerInput = forwardRef<FormElementRef, BarcodeScannerInputProps>(
  (
    {
      config,
      value,
      onChange,
      onBlur,
      onFocus,
      error,
      disabled = false,
      readOnly = false,
      openInDialogOnClick: openInDialogOnClickProp,
      required = false,
      className,
      ...rest
    },
    ref,
  ) => {
    const [scannerOpen, setScannerOpen] = useState(false);
    const [resultsDialogOpen, setResultsDialogOpen] = useState(false);
    const isViewOnly = readOnly || disabled;
    const openInDialogOnClick =
      openInDialogOnClickProp ?? (config as any)?.openResultsInDialog ?? false;

    const items: BarcodeValue[] = Array.isArray(value) ? value : value ? [value].flat() as any : [];
    const hasValue = items.length > 0;

    const badgeItems: BadgeItem[] = hasValue
      ? items.map((item) => ({
          id: item.id,
          label: item.label ?? item.id,
        }))
      : [];

    const fieldName = (config as any)?.name || 'barcode-scanner';
    const fieldLabel = (config as any)?.label;
    const placeholder =
      (config as any)?.placeholder ||
      'Scan barcodes';

    const allowedFormats = (config as any)?.allowedFormats as BarcodeFormat[] | undefined;
    const enableBeep = (config as any)?.enableBeep ?? true;
    const enableMultipleScan = (config as any)?.enableMultipleScan ?? true;
    const enableJSONResult = (config as any)?.enableJSONResult ?? false;
    const enableChangeCount = (config as any)?.enableChangeCount ?? false;
    const enableAmountChange = (config as any)?.enableAmountChange ?? false;

    const language = useLanguageStore((s) => s.language) ?? getDefaultLanguage();
    const defaultLang = getDefaultLanguage();
    const itemsLabel = getT(TRANSLATION_KEYS.BARCODE_SCANNER_ITEMS, language, defaultLang);
    const totalQtyLabel = getT(TRANSLATION_KEYS.BARCODE_SCANNER_TOTAL_QUANTITY, language, defaultLang);
    const totalAmtLabel = getT(TRANSLATION_KEYS.BARCODE_SCANNER_TOTAL_AMOUNT, language, defaultLang);

    const initialCollapsed =
      readOnly && openInDialogOnClick
        ? true
        : ((config as any)?.initialCollapsed ?? true);
    const [expanded, setExpanded] = useState(() => !initialCollapsed);

    useEffect(() => {
      if (!hasValue) {
        setExpanded(!initialCollapsed);
      }
    }, [hasValue, initialCollapsed]);

    useImperativeHandle(ref, () => ({
      focus: () => {
        if (!isViewOnly) {
          setScannerOpen(true);
        }
      },
      blur: () => {
        // no-op: no direct input element focus
      },
      validate: () => {
        if (!config?.validation) return true;
        const result = validateField(items, config.validation);
        return result.isValid;
      },
      reset: () => onChange?.(null),
      getValue: () => value,
      setValue: (next) => onChange?.(next),
    }));

    const handleOpenScanner = () => {
      if (isViewOnly) return;
      setScannerOpen(true);
      onFocus?.();
    };

    const handleCloseScanner = (nextOpen: boolean) => {
      setScannerOpen(nextOpen);
      if (!nextOpen) {
        onBlur?.();
      }
    };

    const handleSingleScan = (raw: string, format: string) => {
      const next = [buildSingleBarcode(raw, format)];
      onChange?.(next);
    };

    const handleMultiScan = (barcodes: BarcodeValue[]) => {
      onChange?.(barcodes);
    };

    const compactSummary =
      hasValue && enableMultipleScan
        ? formatAggregateSummaryPipe(items, {
            itemsLabel,
            totalQtyLabel,
            totalAmtLabel,
            enableChangeCount,
            enableAmountChange,
          })
        : '';

    /** Same trigger sizing as DatePickerCalendar (`triggerClasses`: baseInputClasses + flex row + text-sm via base). */
    const inputShellClasses = cn(
      baseInputClasses,
      'relative flex items-center justify-between gap-2 text-start transition-[box-shadow] duration-300 ease-out',
      '[&>svg]:shrink-0 [&>svg]:h-4 [&>svg]:w-4',
      error
        ? inputErrorBorderClasses
        : '',
      disabled && 'cursor-not-allowed bg-slate-100 dark:bg-slate-800/55',
      readOnly && !disabled && (openInDialogOnClick && hasValue ? 'cursor-pointer' : 'cursor-default'),
      isViewOnly ? 'pr-3' : 'pr-11',
      className,
    );

    return (
      <div className="w-full" {...rest}>
        {fieldLabel && !readOnly && (
          <label
            htmlFor={fieldName}
            className={getLabelClasses({ error: Boolean(error), required })}
          >
            {fieldLabel}
          </label>
        )}

        <div className="relative w-full">
          <div id={fieldName} className={inputShellClasses}>
            {hasValue ? (
              enableMultipleScan ? (
                <button
                  type="button"
                  className={cn(
                    'flex w-full min-w-0 flex-1 items-center gap-2 rounded-md py-0 text-left text-sm transition-colors',
                    'hover:bg-slate-50/90 dark:hover:bg-slate-800/60',
                    'outline-none focus-visible:ring-2 focus-visible:ring-slate-400/40 focus-visible:ring-offset-2 focus-visible:ring-offset-background dark:focus-visible:ring-slate-500/35',
                    disabled && 'pointer-events-none opacity-60',
                  )}
                  onClick={() => {
                    if (readOnly && openInDialogOnClick) {
                      setResultsDialogOpen(true);
                      return;
                    }
                    setExpanded((v) => !v);
                  }}
                  disabled={disabled}
                  aria-expanded={readOnly && openInDialogOnClick ? resultsDialogOpen : expanded}
                  aria-controls={
                    readOnly && openInDialogOnClick
                      ? `${fieldName}-results-dialog`
                      : `${fieldName}-receipt`
                  }
                >
                  <ChevronDown
                    className={cn(
                      'h-4 w-4 shrink-0 text-slate-500 transition-transform duration-300 ease-out dark:text-slate-400',
                      readOnly && openInDialogOnClick
                        ? ''
                        : expanded
                          ? 'rotate-0'
                          : '-rotate-90',
                    )}
                    aria-hidden
                  />
                  <span className="min-w-0 flex-1 truncate text-slate-800 dark:text-slate-200">
                    {compactSummary}
                  </span>
                  <span className="h-4 w-9 shrink-0" aria-hidden />
                </button>
              ) : readOnly && openInDialogOnClick ? (
                <button
                  type="button"
                  className={cn(
                    'flex w-full min-w-0 flex-1 items-center rounded-md py-0 text-left text-sm transition-colors',
                    'hover:bg-slate-50/90 dark:hover:bg-slate-800/60',
                    'outline-none focus-visible:ring-2 focus-visible:ring-slate-400/40 focus-visible:ring-offset-2 focus-visible:ring-offset-background dark:focus-visible:ring-slate-500/35',
                  )}
                  onClick={() => setResultsDialogOpen(true)}
                >
                  <BadgeRenderer
                    items={badgeItems}
                    maxBadges={4}
                    badgeVariant="outline"
                    className="flex-1"
                  />
                </button>
              ) : (
                <div className="flex w-full min-w-0 flex-1 items-center">
                  <BadgeRenderer
                    items={badgeItems}
                    maxBadges={4}
                    badgeVariant="outline"
                    className="flex-1"
                  />
                </div>
              )
            ) : (
              <span className="block min-w-0 flex-1 select-none text-sm text-slate-400 dark:text-slate-500">
                {placeholder}
              </span>
            )}
          </div>

          {!readOnly && (
            <div className="absolute right-1 top-1/2 z-10 flex -translate-y-1/2 items-center gap-1">
              <TooltipProvider>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleOpenScanner();
                      }}
                      disabled={disabled}
                      className="h-7 w-7 p-0 hover:bg-slate-100 hover:text-slate-700"
                      aria-label="Open barcode scanner"
                      tabIndex={-1}
                    >
                      <ScanBarcode className="h-4 w-4" />
                    </Button>
                  </TooltipTrigger>
                  <TooltipContent side="top">
                    Open barcode scanner
                  </TooltipContent>
                </Tooltip>
              </TooltipProvider>
            </div>
          )}
        </div>

        {enableMultipleScan && hasValue && !(readOnly && openInDialogOnClick) && (
          <div
            id={`${fieldName}-receipt`}
            className={cn(
              'grid transition-[grid-template-rows] duration-300 ease-in-out motion-reduce:transition-none',
              expanded ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]',
            )}
          >
            <div className="min-h-0 overflow-hidden">
              <div className="mt-2 rounded-2xl border border-slate-200 bg-slate-50/90 px-3 py-2 dark:border-slate-700 dark:bg-slate-900/50">
                <BarcodeScanReceiptOutside
                  items={items}
                  enableChangeCount={enableChangeCount}
                  enableAmountChange={enableAmountChange}
                  itemsLabel={itemsLabel}
                  totalQtyLabel={totalQtyLabel}
                  totalAmtLabel={totalAmtLabel}
                  fullWidthLines={readOnly}
                />
              </div>
            </div>
          </div>
        )}

        {error && (
          <p className={errorTextClasses} role="alert">
            {error}
          </p>
        )}

        {readOnly && openInDialogOnClick && hasValue && (
          <BarcodeScannerResultDialog
            open={resultsDialogOpen}
            onOpenChange={setResultsDialogOpen}
            title={fieldLabel || 'Barcode scan results'}
            items={items}
            enableChangeCount={enableChangeCount}
            enableAmountChange={enableAmountChange}
          />
        )}

        {!readOnly && (
          <BarcodeScannerWrapper
            allowedFormats={allowedFormats}
            enableBeep={enableBeep}
            enableMultipleScan={enableMultipleScan}
            enableChangeCount={enableChangeCount}
            enableAmountChange={enableAmountChange}
            enableJSONResult={enableJSONResult}
            open={scannerOpen}
            onOpenChange={handleCloseScanner}
            title={fieldLabel || 'Barcode Scanner'}
            onScan={!enableMultipleScan ? handleSingleScan : undefined}
            onMultiScan={enableMultipleScan ? handleMultiScan : undefined}
            initialBarcodes={enableMultipleScan ? items : undefined}
          />
        )}
      </div>
    );
  },
);

BarcodeScannerInput.displayName = 'BarcodeScannerInput';

