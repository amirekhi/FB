import yaml from 'js-yaml';
import { normalizeLlmYamlSource } from '@/components/ui/normalize-llm-yaml.util';
import {
  formatReceiptPrinterThermalLines,
  type ReceiptPrinterThermalBarcodeType,
  type ReceiptPrinterThermalCode,
  type ReceiptPrinterThermalFooter,
  type ReceiptPrinterThermalItem,
  type ReceiptPrinterThermalStructured,
} from '@/components/ui/format-receipt-printer-thermal-lines.util';
import type { ThermalPrinterProps } from '@/components/ui/thermal-printer';

export type ReceiptPrinterThermalYamlConfig = Pick<
  ThermalPrinterProps,
  | 'lines'
  | 'model'
  | 'caption'
  | 'feedLabel'
  | 'tearLabel'
  | 'speed'
  | 'printOnMount'
  | 'autoTear'
  | 'reprint'
  | 'reprintDelay'
  | 'width'
  | 'background'
  | 'body'
  | 'bodyDark'
  | 'paper'
  | 'ink'
  | 'color'
  | 'muted'
  | 'accent'
  | 'busy'
  | 'ariaLabel'
> &
  ReceiptPrinterThermalStructured & {
    showReprintButton?: boolean;
  };

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

function readString(value: unknown): string | undefined {
  if (typeof value === 'string') {
    const trimmed = value.trim();
    return trimmed || undefined;
  }
  if (typeof value === 'number' && Number.isFinite(value)) return String(value);
  if (typeof value === 'boolean') return value ? 'true' : 'false';
  if (value instanceof Date && !Number.isNaN(value.getTime())) {
    return value.toISOString().slice(0, 10);
  }
  return undefined;
}

function readBool(value: unknown): boolean | undefined {
  if (typeof value === 'boolean') return value;
  if (typeof value === 'string') {
    const v = value.trim().toLowerCase();
    if (v === 'true' || v === 'yes' || v === '1') return true;
    if (v === 'false' || v === 'no' || v === '0') return false;
  }
  return undefined;
}

function readNumber(value: unknown): number | undefined {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value === 'string' && value.trim()) {
    const n = Number(value);
    if (Number.isFinite(n)) return n;
  }
  return undefined;
}

function parseBarcodeType(raw: unknown): ReceiptPrinterThermalBarcodeType | undefined {
  const token = readString(raw)?.toLowerCase();
  if (token === 'qr' || token === 'qrcode') return 'qr';
  if (token === 'barcode' || token === 'code128' || token === '1d') return 'barcode';
  if (token === 'datamatrix' || token === 'data-matrix' || token === 'gs1') return 'datamatrix';
  return undefined;
}

function parseRawLines(raw: unknown, errors: string[]): string[] {
  if (!Array.isArray(raw)) {
    errors.push('lines must be a list of strings');
    return [];
  }
  const lines: string[] = [];
  raw.forEach((entry, index) => {
    if (typeof entry === 'string') {
      lines.push(entry);
      return;
    }
    if (typeof entry === 'number' || typeof entry === 'boolean') {
      lines.push(String(entry));
      return;
    }
    errors.push(`lines[${index}] must be a string`);
  });
  return lines;
}

function parseItems(raw: unknown, errors: string[]): ReceiptPrinterThermalItem[] {
  if (!Array.isArray(raw)) {
    errors.push('items must be a list');
    return [];
  }
  const items: ReceiptPrinterThermalItem[] = [];
  raw.forEach((entry, index) => {
    const row = asRecord(entry);
    if (!row) {
      errors.push(`items[${index}] must be an object`);
      return;
    }
    const label = readString(row.label) ?? readString(row.name) ?? '';
    const value = readString(row.value) ?? readString(row.price) ?? readString(row.amount);
    if (!label) {
      errors.push(`items[${index}] requires label`);
      return;
    }
    items.push({
      label,
      value,
      indent: readBool(row.indent),
      bold: readBool(row.bold),
    });
  });
  return items;
}

function parseMessages(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .map((entry) => readString(entry))
    .filter((v): v is string => Boolean(v));
}

function parseFooter(
  raw: unknown,
  errors: string[],
): ReceiptPrinterThermalFooter | undefined {
  const row = asRecord(raw);
  if (!row) return undefined;
  const barcodeValue =
    readString(row['barcode-value'] ?? row.barcodeValue ?? row.value) ?? '';
  const barcodeType = parseBarcodeType(row['barcode-type'] ?? row.barcodeType ?? row.type);
  if (!barcodeValue && !barcodeType) return undefined;
  if (!barcodeValue) {
    errors.push('footer.barcode-value is required when footer is set');
    return undefined;
  }
  if (!barcodeType) {
    errors.push('footer.barcode-type must be qr, barcode, or datamatrix');
    return undefined;
  }
  return {
    barcodeValue,
    barcodeType,
    description: readString(row.description),
  };
}

function parseCodes(raw: unknown, errors: string[]): ReceiptPrinterThermalCode[] {
  if (raw == null) return [];
  if (!Array.isArray(raw)) {
    errors.push('codes must be a list');
    return [];
  }
  const codes: ReceiptPrinterThermalCode[] = [];
  raw.forEach((entry, index) => {
    const row = asRecord(entry);
    if (!row) {
      errors.push(`codes[${index}] must be an object`);
      return;
    }
    const value = readString(row.value) ?? '';
    const type = parseBarcodeType(row.type ?? row['barcode-type'] ?? row.barcodeType);
    if (!value) {
      errors.push(`codes[${index}] requires value`);
      return;
    }
    if (!type) {
      errors.push(`codes[${index}].type must be qr, barcode, or datamatrix`);
      return;
    }
    codes.push({
      type,
      value,
      description: readString(row.description ?? row.label),
    });
  });
  return codes;
}

/**
 * Parse YAML for ```ui receipt-printer-thermal fences.
 * Accepts either raw `lines` or structured ticket-like fields (header / items / total / messages).
 * Optional `footer` / `codes` for QR, Code128, or DataMatrix graphics.
 */
export function parseReceiptPrinterThermalYaml(source: string): {
  config?: ReceiptPrinterThermalYamlConfig;
  errors: string[];
} {
  const errors: string[] = [];
  const trimmed = source.trim();
  if (!trimmed) {
    errors.push('YAML is empty');
    return { errors };
  }

  let doc: unknown;
  try {
    doc = yaml.load(normalizeLlmYamlSource(trimmed));
  } catch (error) {
    errors.push(error instanceof Error ? error.message : 'Invalid YAML');
    return { errors };
  }

  const root = asRecord(doc);
  if (!root) {
    errors.push('YAML root must be an object');
    return { errors };
  }

  const headerRow = asRecord(root.header);
  const totalRow = asRecord(root.total);
  const footer = parseFooter(root.footer, errors);
  const codes = parseCodes(root.codes, errors);
  const hasStructured =
    Boolean(headerRow) ||
    Array.isArray(root.items) ||
    Boolean(totalRow) ||
    Array.isArray(root.messages) ||
    Boolean(footer) ||
    codes.length > 0 ||
    Boolean(readString(root.closing) || readString(root.badge));

  let lines: string[] | undefined;
  if (Array.isArray(root.lines)) {
    lines = parseRawLines(root.lines, errors);
  } else if (hasStructured) {
    const structured: ReceiptPrinterThermalStructured = {
      header: headerRow
        ? {
            title: readString(headerRow.title),
            description: readString(headerRow.description) ?? readString(headerRow.subtitle),
          }
        : undefined,
      badge: readString(root.badge),
      items: Array.isArray(root.items) ? parseItems(root.items, errors) : undefined,
      total: totalRow
        ? {
            label: readString(totalRow.label),
            value: readString(totalRow.value) ?? '',
          }
        : undefined,
      messages: parseMessages(root.messages),
      closing: readString(root.closing) ?? readString(root.enjoy),
      footer,
      codes: codes.length ? codes : undefined,
    };
    if (structured.total && !structured.total.value) {
      errors.push('total.value is required when total is set');
    }
    lines = formatReceiptPrinterThermalLines(structured);
  }

  if ((!lines || lines.length === 0) && errors.length === 0) {
    errors.push('provide lines[] or structured header/items/total');
  }

  if (errors.length > 0) {
    return { errors };
  }

  return {
    config: {
      lines,
      model: readString(root.model),
      caption: readString(root.caption),
      feedLabel: readString(root['feed-label'] ?? root.feedLabel),
      tearLabel: readString(root['tear-label'] ?? root.tearLabel),
      speed: readNumber(root.speed),
      printOnMount: readBool(root['print-on-mount'] ?? root.printOnMount),
      autoTear: readNumber(root['auto-tear'] ?? root.autoTear),
      reprint: readBool(root.reprint),
      reprintDelay: readNumber(root['reprint-delay'] ?? root.reprintDelay),
      width: readNumber(root.width),
      background: readString(root.background),
      body: readString(root.body),
      bodyDark: readString(root['body-dark'] ?? root.bodyDark),
      paper: readString(root.paper),
      ink: readString(root.ink),
      color: readString(root.color),
      muted: readString(root.muted),
      accent: readString(root.accent),
      busy: readString(root.busy),
      ariaLabel: readString(root['aria-label'] ?? root.ariaLabel),
      showReprintButton: readBool(root['show-reprint-button'] ?? root.showReprintButton),
      header: headerRow
        ? {
            title: readString(headerRow.title),
            description: readString(headerRow.description) ?? readString(headerRow.subtitle),
          }
        : undefined,
      badge: readString(root.badge),
      items: Array.isArray(root.items) ? parseItems(root.items, []) : undefined,
      total: totalRow
        ? {
            label: readString(totalRow.label),
            value: readString(totalRow.value) ?? '',
          }
        : undefined,
      messages: parseMessages(root.messages),
      closing: readString(root.closing) ?? readString(root.enjoy),
      footer,
      codes: codes.length ? codes : undefined,
    },
    errors,
  };
}
