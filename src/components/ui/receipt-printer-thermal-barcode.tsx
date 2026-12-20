'use client';

import dynamic from 'next/dynamic';
import { BarcodeCanvas } from '@/gradian-ui/barcode-management/barcode-generator';
import type {
  ReceiptPrinterThermalBarcodeType,
  ReceiptPrinterThermalCode,
  ReceiptPrinterThermalFooter,
} from '@/components/ui/format-receipt-printer-thermal-lines.util';

const QRCodeCanvas = dynamic(
  () =>
    import('@/gradian-ui/barcode-management/barcode-generator/components/QRCodeCanvas').then(
      (m) => m.QRCodeCanvas,
    ),
  { ssr: false },
);

function collectSymbols(
  footer?: ReceiptPrinterThermalFooter | null,
  codes?: ReceiptPrinterThermalCode[] | null,
): ReceiptPrinterThermalCode[] {
  const out: ReceiptPrinterThermalCode[] = [];
  if (footer?.barcodeValue?.trim() && footer.barcodeType) {
    out.push({
      type: footer.barcodeType,
      value: footer.barcodeValue.trim(),
      description: footer.description,
    });
  }
  for (const code of codes ?? []) {
    const value = code.value?.trim();
    if (!value) continue;
    out.push({ type: code.type, value, description: code.description });
  }
  return out;
}

function SymbolGraphic({
  type,
  value,
  paper,
}: {
  type: ReceiptPrinterThermalBarcodeType;
  value: string;
  paper: string;
}) {
  if (type === 'qr') {
    return (
      <div className="mx-auto flex items-center justify-center">
        <QRCodeCanvas
          value={value}
          size={96}
          bgColor={paper}
          bgRounded={false}
          margin={2}
          padding={0}
          compact
        />
      </div>
    );
  }
  return (
    <div className="mx-auto min-w-0 max-w-full overflow-hidden">
      <BarcodeCanvas
        value={value}
        type={type === 'datamatrix' ? 'datamatrix' : 'barcode'}
        showCaption={false}
        showGS1Badge={false}
        plain
        backgroundColor={paper}
      />
    </div>
  );
}

export type ReceiptPrinterThermalBarcodeStripProps = {
  footer?: ReceiptPrinterThermalFooter | null;
  codes?: ReceiptPrinterThermalCode[] | null;
  paper?: string;
  ink?: string;
  className?: string;
};

/** Barcode / QR printed on the slip paper (same sheet background, no white card). */
export function ReceiptPrinterThermalBarcodeStrip({
  footer,
  codes,
  paper = '#eeece0',
  ink = '#1b1712',
  className,
}: ReceiptPrinterThermalBarcodeStripProps) {
  const symbols = collectSymbols(footer, codes);
  if (symbols.length === 0) return null;

  return (
    <div className={className} style={{ color: ink, height: '100%', boxSizing: 'border-box' }}>
      <div className="flex h-full flex-col items-center justify-center gap-2 px-3 pt-1">
        {symbols.map((symbol, index) => (
          <div key={`${symbol.type}-${index}-${symbol.value}`} className="w-full max-w-[240px]">
            <SymbolGraphic type={symbol.type} value={symbol.value} paper={paper} />
            {symbol.description ? (
              <p
                className="mt-1 text-center font-mono text-[9px] tracking-wide"
                style={{ opacity: 0.72 }}
              >
                {symbol.description}
              </p>
            ) : null}
          </div>
        ))}
      </div>
    </div>
  );
}

ReceiptPrinterThermalBarcodeStrip.displayName = 'ReceiptPrinterThermalBarcodeStrip';
