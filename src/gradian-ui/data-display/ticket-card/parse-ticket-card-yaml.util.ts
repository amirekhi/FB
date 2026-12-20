import yaml from 'js-yaml';
import { normalizeLlmYamlSource } from '@/components/ui/normalize-llm-yaml.util';
import type { TicketCardBarcodeType, TicketCardOrientation } from './index';

export type TicketCardYamlItem = {
  label: string;
  value: string;
};

export type TicketCardYamlConfig = {
  showCutouts?: boolean;
  showPrintButton?: boolean;
  orientation?: TicketCardOrientation;
  cutoutClassName?: string;
  colspan?: number;
  mobileColspan?: number | null;
  header?: {
    title?: string;
    description?: string;
  };
  badge?: string;
  items: TicketCardYamlItem[];
  footer?: {
    barcodeValue: string;
    barcodeType: TicketCardBarcodeType;
    description?: string;
  };
};

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

function readString(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined;
  const trimmed = value.trim();
  return trimmed || undefined;
}

/** Coerce YAML scalars (including dates and numbers) to display strings. */
function readScalarString(value: unknown): string | undefined {
  if (value == null) return undefined;
  if (typeof value === 'string') {
    const trimmed = value.trim();
    return trimmed || undefined;
  }
  if (typeof value === 'number' && Number.isFinite(value)) {
    return String(value);
  }
  if (typeof value === 'boolean') {
    return value ? 'true' : 'false';
  }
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

function parseItems(raw: unknown, errors: string[]): TicketCardYamlItem[] {
  if (!Array.isArray(raw)) {
    errors.push('items must be a list');
    return [];
  }
  const items: TicketCardYamlItem[] = [];
  raw.forEach((entry, index) => {
    const row = asRecord(entry);
    if (!row) {
      errors.push(`items[${index}] must be an object`);
      return;
    }
    const label = readScalarString(row.label) ?? '';
    const value = readScalarString(row.value) ?? '';
    if (!label || !value) {
      errors.push(`items[${index}] requires label and value`);
      return;
    }
    items.push({ label, value });
  });
  return items;
}

function parseBarcodeType(raw: unknown): TicketCardBarcodeType | undefined {
  const token = readString(raw)?.toLowerCase();
  if (token === 'qr' || token === 'qrcode') return 'qr';
  if (token === 'barcode' || token === 'code128' || token === '1d') return 'barcode';
  if (token === 'datamatrix' || token === 'data-matrix' || token === 'gs1') return 'datamatrix';
  return undefined;
}

export function parseTicketCardYaml(source: string): {
  config?: TicketCardYamlConfig;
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

  const items = parseItems(root.items, errors);
  const headerRow = asRecord(root.header);

  const orientationRaw = readString(root.orientation);
  const orientation: TicketCardOrientation | undefined =
    orientationRaw === 'landscape' || orientationRaw === 'portrait'
      ? orientationRaw
      : undefined;

  const footerRow = asRecord(root.footer);
  let footer: TicketCardYamlConfig['footer'];
  if (footerRow) {
    const barcodeValue =
      readScalarString(footerRow['barcode-value'] ?? footerRow.barcodeValue) ?? '';
    const barcodeType = parseBarcodeType(footerRow['barcode-type'] ?? footerRow.barcodeType);
    if (!barcodeValue) errors.push('footer.barcode-value is required when footer is set');
    if (!barcodeType) errors.push('footer.barcode-type must be qr, barcode, or datamatrix');
    if (barcodeValue && barcodeType) {
      footer = {
        barcodeValue,
        barcodeType,
        description: readString(footerRow.description ?? footerRow['footer-description']),
      };
    }
  }

  if (items.length === 0 && errors.length === 0) {
    errors.push('at least one item is required');
  }

  if (errors.length > 0) {
    return { errors };
  }

  return {
    config: {
      showCutouts: readBool(root['show-cutouts'] ?? root.showCutouts),
      showPrintButton: readBool(root['show-print-button'] ?? root.showPrintButton),
      orientation,
      cutoutClassName: readString(root['cutout-class-name'] ?? root.cutoutClassName),
      colspan: readNumber(root.colspan),
      mobileColspan: readNumber(root['mobile-colspan'] ?? root.mobileColspan) ?? null,
      header: headerRow
        ? {
            title: readString(headerRow.title),
            description: readString(headerRow.description),
          }
        : undefined,
      badge: readString(root.badge),
      items,
      footer,
    },
    errors,
  };
}
