/**
 * Format structured receipt data into ThermalPrinter line markup.
 * Markup: "# " heading, "^" centred, "a | b" columns, "* " bold, "=" double rule, "-" dashed.
 */

export type ReceiptPrinterThermalItem = {
  label: string;
  value?: string;
  /** Leading spaces indent (modifier lines like oat milk). */
  indent?: boolean;
  /** Bold row (`* left | right`). */
  bold?: boolean;
};

export type ReceiptPrinterThermalBarcodeType = 'qr' | 'barcode' | 'datamatrix';

export type ReceiptPrinterThermalCode = {
  type: ReceiptPrinterThermalBarcodeType;
  value: string;
  description?: string;
};

/** Ticket-card-compatible single footer, or multiple codes. */
export type ReceiptPrinterThermalFooter = {
  barcodeValue: string;
  barcodeType: ReceiptPrinterThermalBarcodeType;
  description?: string;
};

export type ReceiptPrinterThermalStructured = {
  header?: {
    title?: string;
    description?: string;
  };
  badge?: string;
  items?: ReceiptPrinterThermalItem[];
  total?: {
    label?: string;
    value: string;
  };
  messages?: string[];
  closing?: string;
  /** Single barcode/QR/DataMatrix footer (same shape as ticket-card). */
  footer?: ReceiptPrinterThermalFooter;
  /** Extra symbols (e.g. QR + Code128 together). */
  codes?: ReceiptPrinterThermalCode[];
};

/** Extra vertical space reserved under the slip for barcode/QR graphics. */
export function estimateReceiptBarcodeFooterHeight(
  footer?: ReceiptPrinterThermalFooter | null,
  codes?: ReceiptPrinterThermalCode[] | null,
): number {
  const symbols: ReceiptPrinterThermalCode[] = [];
  if (footer?.barcodeValue && footer.barcodeType) {
    symbols.push({
      type: footer.barcodeType,
      value: footer.barcodeValue,
      description: footer.description,
    });
  }
  for (const code of codes ?? []) {
    if (code.value?.trim()) symbols.push(code);
  }
  if (symbols.length === 0) return 0;
  let h = 12;
  for (const symbol of symbols) {
    h += symbol.type === 'barcode' ? 72 : 120;
    h += 14;
  }
  return h;
}

/** Build ThermalPrinter `lines` from ticket-card-like structured fields. */
export function formatReceiptPrinterThermalLines(
  config: ReceiptPrinterThermalStructured,
): string[] {
  const lines: string[] = [];
  const title = config.header?.title?.trim();
  const description = config.header?.description?.trim();
  const badge = config.badge?.trim();
  const items = config.items ?? [];
  const total = config.total;
  const messages = (config.messages ?? []).map((m) => m.trim()).filter(Boolean);
  const closing = config.closing?.trim();

  if (title) lines.push(`# ${title}`);
  if (description) lines.push(`^${description}`);
  if (title || description) lines.push('=');

  if (badge) {
    lines.push(`^${badge}`);
    lines.push('-');
  }

  items.forEach((item) => {
    const label = item.label.trim();
    if (!label) return;
    const left = item.indent ? `  ${label}` : label;
    const value = item.value?.trim();
    const row = value ? `${left} | ${value}` : left;
    lines.push(item.bold ? `* ${row}` : row);
  });

  if (total?.value?.trim()) {
    if (items.length > 0) lines.push('-');
    const label = total.label?.trim() || 'TOTAL';
    lines.push(`* ${label} | ${total.value.trim()}`);
  }

  if (messages.length > 0 || closing) {
    lines.push('=');
    messages.forEach((m) => lines.push(`^${m}`));
    if (closing) lines.push(`# ${closing}`);
  }

  return lines;
}
