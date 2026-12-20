'use client';

import * as React from 'react';
import { Printer } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import {
  estimateReceiptBarcodeFooterHeight,
  formatReceiptPrinterThermalLines,
  type ReceiptPrinterThermalStructured,
} from '@/components/ui/format-receipt-printer-thermal-lines.util';
import { ReceiptPrinterThermalBarcodeStrip } from '@/components/ui/receipt-printer-thermal-barcode';
import {
  estimateThermalPrinterHeight,
  THERMAL_PRINTER_COMPACT_TOP_PAD,
  ThermalPrinter,
  type ThermalPrinterProps,
} from '@/components/ui/thermal-printer';
import type { ReceiptPrinterThermalYamlConfig } from '@/components/ui/parse-receipt-printer-thermal-yaml.util';

const FALLBACK_LINE_COUNT = 16;

export type ReceiptPrinterThermalProps = ThermalPrinterProps &
  ReceiptPrinterThermalStructured & {
    /** When structured fields are set and `lines` is omitted, format them into slip markup. */
    className?: string;
    /** Show a Reprint control that re-triggers print via `printKey`. Default true. */
    showReprintButton?: boolean;
  };

/**
 * Skeuomorphic thermal receipt printer (Louis Studios LS-58).
 * Pass `lines` markup directly, or structured ticket-like fields (`header` / `items` / `total`).
 * Optional `footer` / `codes` print on the same slip paper (QR, Code128, DataMatrix).
 */
export function ReceiptPrinterThermal({
  lines,
  header,
  badge,
  items,
  total,
  messages,
  closing,
  footer,
  codes,
  className,
  style,
  background = 'transparent',
  paper = '#eeece0',
  ink = '#1b1712',
  showReprintButton = true,
  printKey: printKeyProp,
  width = 460,
  ...printerProps
}: ReceiptPrinterThermalProps) {
  const [localPrintKey, setLocalPrintKey] = React.useState(0);
  /** Combine controlled + local so Reprint always re-triggers even when `printKey` is passed. */
  const resolvedPrintKey = `${printKeyProp ?? 'auto'}:${localPrintKey}`;

  const resolvedLines = React.useMemo(() => {
    let next: string[] | undefined;
    if (lines && lines.length > 0) {
      next = lines;
    } else {
      const structured: ReceiptPrinterThermalStructured = {
        header,
        badge,
        items,
        total,
        messages,
        closing,
      };
      const formatted = formatReceiptPrinterThermalLines(structured);
      next = formatted.length > 0 ? formatted : undefined;
    }
    if (!next?.length) return undefined;
    // Leading blanks keep the title below the cutter teeth without changing tear physics.
    return ['', '', ...next];
  }, [lines, header, badge, items, total, messages, closing]);

  const barcodeFooterHeight = estimateReceiptBarcodeFooterHeight(footer, codes);
  const printerHeight = React.useMemo(
    () =>
      estimateThermalPrinterHeight(
        resolvedLines?.length ?? FALLBACK_LINE_COUNT,
        width,
        THERMAL_PRINTER_COMPACT_TOP_PAD,
      ) + barcodeFooterHeight,
    [resolvedLines?.length, width, barcodeFooterHeight],
  );
  /** Extra scroll length so tear-fall can be followed without leaving the frame. */
  const fallRoom = Math.round(width * 0.4);
  const contentHeight = printerHeight + fallRoom;
  /** Cap the visible viewport; full slip + fall stay reachable via scroll. */
  const viewportHeight = Math.min(contentHeight, Math.max(420, Math.round(width * 1.28)));

  const slipFooter =
    barcodeFooterHeight > 0 ? (
      <ReceiptPrinterThermalBarcodeStrip
        footer={footer}
        codes={codes}
        paper={paper}
        ink={ink}
      />
    ) : null;

  const handleReprint = () => {
    setLocalPrintKey((k) => k + 1);
  };

  return (
    <div
      className={cn(
        'relative w-full min-w-0 max-w-full overflow-hidden rounded-2xl',
        className,
      )}
      style={{
        height: viewportHeight,
        maxHeight: viewportHeight,
        ...style,
      }}
    >
      {showReprintButton ? (
        <div className="absolute right-2 top-1 z-10 print:hidden">
          <Button
            type="button"
            size="sm"
            variant="secondary"
            className="h-8 gap-1.5 rounded-lg border border-slate-200 bg-white/90 shadow-sm hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800/90 dark:hover:bg-slate-700"
            onClick={handleReprint}
          >
            <Printer className="h-3.5 w-3.5" aria-hidden />
            Reprint
          </Button>
        </div>
      ) : null}
      <div className="h-full w-full overflow-x-hidden overflow-y-auto overscroll-contain">
        <ThermalPrinter
          {...printerProps}
          width={width}
          topPad={THERMAL_PRINTER_COMPACT_TOP_PAD}
          overflowVisible={false}
          lines={resolvedLines}
          printKey={resolvedPrintKey}
          background={background}
          paper={paper}
          ink={ink}
          slipFooter={slipFooter}
          slipFooterHeight={barcodeFooterHeight}
          style={{
            width: '100%',
            height: contentHeight,
            minHeight: contentHeight,
            overflow: 'hidden',
          }}
        />
      </div>
    </div>
  );
}

export type ReceiptPrinterThermalFromYamlProps = {
  config: ReceiptPrinterThermalYamlConfig;
  className?: string;
};

export function ReceiptPrinterThermalFromYaml({
  config,
  className,
}: ReceiptPrinterThermalFromYamlProps) {
  const {
    header,
    badge,
    items,
    total,
    messages,
    closing,
    footer,
    codes,
    lines,
    showReprintButton,
    ...rest
  } = config;

  return (
    <ReceiptPrinterThermal
      className={className}
      lines={lines}
      header={header}
      badge={badge}
      items={items}
      total={total}
      messages={messages}
      closing={closing}
      footer={footer}
      codes={codes}
      showReprintButton={showReprintButton}
      {...rest}
    />
  );
}

ReceiptPrinterThermal.displayName = 'ReceiptPrinterThermal';
ReceiptPrinterThermalFromYaml.displayName = 'ReceiptPrinterThermalFromYaml';

export default ReceiptPrinterThermal;
