import yaml from 'js-yaml';
import { normalizeLlmYamlSource } from '@/components/ui/normalize-llm-yaml.util';
import { normalizeBenchmarkTone } from '@/components/ui/benchmark-tone';
import type {
  StageMixSegment,
  StyledTableAlign,
  StyledTableCell,
  StyledTableColumn,
  StyledTableProps,
  StyledTableRow,
} from '@/components/ui/styled-table';

export type StyledTableYamlConfig = StyledTableProps;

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
  if (typeof value === 'number' || typeof value === 'boolean') return String(value);
  return undefined;
}

function readBoolean(value: unknown): boolean | undefined {
  if (typeof value === 'boolean') return value;
  const text = readString(value)?.toLowerCase();
  if (text === 'true' || text === 'yes' || text === '1') return true;
  if (text === 'false' || text === 'no' || text === '0') return false;
  return undefined;
}

function readNumber(value: unknown): number | undefined {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  const text = readString(value);
  if (!text) return undefined;
  const n = Number(text.replace(/,/g, ''));
  return Number.isFinite(n) ? n : undefined;
}

function readAlign(value: unknown): StyledTableAlign | undefined {
  const token = readString(value)?.toLowerCase();
  if (token === 'left' || token === 'start') return 'left';
  if (token === 'center' || token === 'middle') return 'center';
  if (token === 'right' || token === 'end') return 'right';
  return undefined;
}

function parseStageMix(raw: unknown, path: string, errors: string[]): StageMixSegment[] | undefined {
  if (raw == null) return undefined;
  if (!Array.isArray(raw)) {
    errors.push(`${path} must be a list`);
    return undefined;
  }
  const segments: StageMixSegment[] = [];
  raw.forEach((entry, index) => {
    const row = asRecord(entry);
    if (!row) {
      errors.push(`${path}[${index}] must be an object`);
      return;
    }
    const value = readNumber(row.value) ?? readNumber(row.pct) ?? readNumber(row.percent);
    const tone = normalizeBenchmarkTone(row.tone) ?? normalizeBenchmarkTone(row.color);
    if (value == null || !tone) {
      errors.push(`${path}[${index}] requires value and tone`);
      return;
    }
    segments.push({
      value,
      tone,
      label: readString(row.label) ?? readString(row.name),
    });
  });
  return segments.length ? segments : undefined;
}

function parseCell(
  raw: unknown,
  path: string,
  errors: string[],
): StyledTableCell | string | number | null | undefined {
  if (raw == null) return null;
  if (typeof raw === 'string' || typeof raw === 'number') return raw;

  const row = asRecord(raw);
  if (!row) {
    errors.push(`${path} must be a string, number, or object`);
    return undefined;
  }

  const badgesRaw = row.badges;
  const badges: Array<{ text: string; tone?: ReturnType<typeof normalizeBenchmarkTone> }> = [];
  if (Array.isArray(badgesRaw)) {
    badgesRaw.forEach((entry, index) => {
      if (typeof entry === 'string') {
        badges.push({ text: entry });
        return;
      }
      const badgeRow = asRecord(entry);
      const text = badgeRow
        ? readString(badgeRow.text) ?? readString(badgeRow.label) ?? readString(badgeRow.code)
        : undefined;
      if (!text) {
        errors.push(`${path}.badges[${index}] requires text`);
        return;
      }
      badges.push({
        text,
        tone: badgeRow
          ? normalizeBenchmarkTone(badgeRow.tone) ?? normalizeBenchmarkTone(badgeRow.color)
          : undefined,
      });
    });
  }

  const cell: StyledTableCell = {
    text: readString(row.text) ?? readString(row.label) ?? readString(row.value),
    code: readString(row.code),
    badge: readString(row.badge),
    badgeTone: normalizeBenchmarkTone(row.badgeTone) ?? normalizeBenchmarkTone(row.badgeColor),
    badges: badges.length
      ? badges.map((b) => ({ text: b.text, tone: b.tone ?? undefined }))
      : undefined,
    star: readBoolean(row.star) ?? readBoolean(row.best),
    bold: readBoolean(row.bold),
    muted: readBoolean(row.muted),
    highlight: readBoolean(row.highlight) ?? readBoolean(row.bestValue),
    highlightTone:
      normalizeBenchmarkTone(row.highlightTone) ?? normalizeBenchmarkTone(row.highlightColor),
    tone: normalizeBenchmarkTone(row.tone) ?? normalizeBenchmarkTone(row.color),
    swatch: readBoolean(row.swatch) ?? readBoolean(row.dot),
    swatchTone: normalizeBenchmarkTone(row.swatchTone) ?? normalizeBenchmarkTone(row.swatchColor),
    align: readAlign(row.align),
    stageMix: parseStageMix(row.stageMix ?? row.mix ?? row.segments, `${path}.stageMix`, errors),
  };

  return cell;
}

function parseColumns(raw: unknown, errors: string[]): StyledTableColumn[] {
  if (!Array.isArray(raw) || raw.length === 0) {
    errors.push('styled-table requires a non-empty columns list');
    return [];
  }
  const columns: StyledTableColumn[] = [];
  raw.forEach((entry, index) => {
    if (typeof entry === 'string') {
      const id = entry.trim();
      if (!id) {
        errors.push(`columns[${index}] is empty`);
        return;
      }
      columns.push({ id, label: id });
      return;
    }
    const row = asRecord(entry);
    if (!row) {
      errors.push(`columns[${index}] must be a string or object`);
      return;
    }
    const id = readString(row.id) ?? readString(row.key) ?? readString(row.name);
    const label = readString(row.label) ?? readString(row.title) ?? id;
    if (!id || !label) {
      errors.push(`columns[${index}] requires id and label`);
      return;
    }
    columns.push({
      id,
      label,
      align: readAlign(row.align),
      headerTone: normalizeBenchmarkTone(row.headerTone) ?? normalizeBenchmarkTone(row.tone),
      minWidth: readNumber(row.minWidth),
    });
  });
  return columns;
}

function parseRows(
  raw: unknown,
  columnIds: string[],
  errors: string[],
): StyledTableRow[] {
  if (!Array.isArray(raw)) {
    errors.push('styled-table requires a rows list');
    return [];
  }
  const rows: StyledTableRow[] = [];
  raw.forEach((entry, index) => {
    const row = asRecord(entry);
    if (!row) {
      errors.push(`rows[${index}] must be an object`);
      return;
    }

    const cellsSource = asRecord(row.cells) ?? row;
    const cells: StyledTableRow['cells'] = {};
    for (const colId of columnIds) {
      if (colId === 'tone' || colId === 'cells') continue;
      if (!(colId in cellsSource) && colId in row && colId !== 'tone') {
        // already covered via cellsSource = row
      }
      if (colId in cellsSource) {
        cells[colId] = parseCell(cellsSource[colId], `rows[${index}].${colId}`, errors);
      }
    }

    // Allow shorthand: cells keyed under row without nested `cells`
    if (!asRecord(row.cells)) {
      for (const colId of columnIds) {
        if (colId in row && colId !== 'tone') {
          cells[colId] = parseCell(row[colId], `rows[${index}].${colId}`, errors);
        }
      }
    }

    rows.push({
      tone: normalizeBenchmarkTone(row.tone) ?? normalizeBenchmarkTone(row.color),
      cells,
    });
  });
  return rows;
}

export function parseStyledTableYaml(source: string): {
  config: StyledTableYamlConfig | null;
  errors: string[];
} {
  const errors: string[] = [];
  let parsed: unknown;
  try {
    parsed = yaml.load(normalizeLlmYamlSource(source));
  } catch (error) {
    return {
      config: null,
      errors: [`YAML parse error: ${error instanceof Error ? error.message : String(error)}`],
    };
  }

  const root = asRecord(parsed);
  if (!root) {
    return { config: null, errors: ['styled-table root must be an object'] };
  }

  const columns = parseColumns(root.columns, errors);
  if (!columns.length) {
    return { config: null, errors };
  }

  const rows = parseRows(root.rows ?? root.data, columns.map((c) => c.id), errors);
  if (!rows.length) {
    return {
      config: null,
      errors: errors.length ? errors : ['styled-table requires at least one row'],
    };
  }

  const maxWidthRaw = readString(root.maxWidth)?.toLowerCase();
  const maxWidth =
    maxWidthRaw === 'sm' ||
    maxWidthRaw === 'md' ||
    maxWidthRaw === 'lg' ||
    maxWidthRaw === 'full'
      ? maxWidthRaw
      : undefined;

  return {
    config: {
      title: readString(root.title),
      caption: readString(root.caption) ?? readString(root.note),
      columns,
      rows,
      maxWidth,
      id: readString(root.id),
    },
    errors,
  };
}
