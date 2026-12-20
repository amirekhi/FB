import yaml from 'js-yaml';
import type {
  QuadrantAxisConfig,
  QuadrantCornerCopy,
  QuadrantCornerKey,
  QuadrantMatrixProps,
  QuadrantPoint,
  QuadrantThresholds,
} from '@/components/ui/quadrant-matrix';
import { normalizeLlmYamlSource } from '@/components/ui/normalize-llm-yaml.util';
import type { FilterGroup } from '@/gradian-ui/data-display/types';
import type { QuadrantAxisThresholdBand } from '@/gradian-ui/data-display/quadrant/quadrant-schema.util';
import { resolveDisplayLabel } from '@/gradian-ui/shared/utils/translation-utils';

export type QuadrantYamlConfig = QuadrantMatrixProps;

export type QuadrantYamlThresholdBand = {
  from: number;
  to: number;
  color: string;
  /** Raw caption (string or translation array) before locale resolve. */
  caption?: string | Array<Record<string, string>>;
};

export type QuadrantSchemaEmbedConfig = {
  schemaId: string;
  xField?: string;
  yField?: string;
  title?: string;
  subtitle?: string;
  thresholds?: Partial<QuadrantThresholds>;
  quadrants?: Partial<Record<QuadrantCornerKey, QuadrantCornerCopy>>;
  /** Optional YAML overrides for axis threshold bands (plot 0–100 or field values). */
  xThresholdBands?: QuadrantYamlThresholdBand[];
  yThresholdBands?: QuadrantYamlThresholdBand[];
  hideRoster?: boolean;
  compact?: boolean;
  filter?: FilterGroup;
};

const CORNER_KEYS: QuadrantCornerKey[] = [
  'topLeft',
  'topRight',
  'bottomLeft',
  'bottomRight',
];

/** Map stakeholder / power-interest aliases onto analytics corner keys. */
const CORNER_ALIASES: Record<string, QuadrantCornerKey> = {
  topleft: 'topLeft',
  top_left: 'topLeft',
  'top-left': 'topLeft',
  keepsatisfied: 'topLeft',
  keep_satisfied: 'topLeft',
  'keep-satisfied': 'topLeft',
  topright: 'topRight',
  top_right: 'topRight',
  'top-right': 'topRight',
  manageclosely: 'topRight',
  manage_closely: 'topRight',
  'manage-closely': 'topRight',
  bottomleft: 'bottomLeft',
  bottom_left: 'bottomLeft',
  'bottom-left': 'bottomLeft',
  monitor: 'bottomLeft',
  bottomright: 'bottomRight',
  bottom_right: 'bottomRight',
  'bottom-right': 'bottomRight',
  keepinformed: 'bottomRight',
  keep_informed: 'bottomRight',
  'keep-informed': 'bottomRight',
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

function readNumber(value: unknown): number | undefined {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value === 'string' && value.trim()) {
    const n = Number(value);
    if (Number.isFinite(n)) return n;
  }
  return undefined;
}

function readBoolean(value: unknown, fallback: boolean): boolean {
  if (typeof value === 'boolean') return value;
  if (typeof value === 'string') {
    const v = value.trim().toLowerCase();
    if (v === 'true' || v === 'yes' || v === '1') return true;
    if (v === 'false' || v === 'no' || v === '0') return false;
  }
  return fallback;
}

function parseCaptionRaw(
  value: unknown,
): string | Array<Record<string, string>> | undefined {
  if (typeof value === 'string') {
    const trimmed = value.trim();
    return trimmed || undefined;
  }
  if (Array.isArray(value)) {
    const rows = value
      .map((entry) => asRecord(entry))
      .filter((row): row is Record<string, unknown> => Boolean(row))
      .map((row) => {
        const out: Record<string, string> = {};
        for (const [k, v] of Object.entries(row)) {
          if (typeof v === 'string' && v.trim()) out[k] = v.trim();
        }
        return out;
      })
      .filter((row) => Object.keys(row).length > 0);
    return rows.length > 0 ? rows : undefined;
  }
  const row = asRecord(value);
  if (!row) return undefined;
  // Single-object caption: { en: "...", fa: "..." }
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(row)) {
    if (typeof v === 'string' && v.trim()) out[k] = v.trim();
  }
  return Object.keys(out).length > 0 ? [out] : undefined;
}

function parseThresholdBandEntry(entry: unknown): QuadrantYamlThresholdBand | null {
  const row = asRecord(entry);
  if (!row) return null;
  const from = readNumber(row.from) ?? readNumber(row.min) ?? readNumber(row.start);
  const to = readNumber(row.to) ?? readNumber(row.max) ?? readNumber(row.end);
  const color = readString(row.color) ?? 'blue';
  if (from == null || to == null || !(to > from)) return null;
  const caption =
    parseCaptionRaw(row.caption) ??
    parseCaptionRaw(row.label) ??
    parseCaptionRaw(row.title);
  return { from, to, color, ...(caption != null ? { caption } : {}) };
}

function parseThresholdBandList(raw: unknown): QuadrantYamlThresholdBand[] | undefined {
  if (!Array.isArray(raw)) return undefined;
  const bands = raw
    .map((entry) => parseThresholdBandEntry(entry))
    .filter((band): band is QuadrantYamlThresholdBand => Boolean(band));
  return bands.length > 0 ? bands : undefined;
}

/** Resolve YAML threshold bands into plot bands with translated labels. */
export function resolveYamlThresholdBands(
  bands: QuadrantYamlThresholdBand[] | undefined,
  language: string,
  defaultLang: string,
): QuadrantAxisThresholdBand[] {
  if (!bands?.length) return [];
  const out: QuadrantAxisThresholdBand[] = [];
  for (const band of bands) {
    const label =
      resolveDisplayLabel(band.caption, language, defaultLang).trim() ||
      (typeof band.caption === 'string' ? band.caption.trim() : '');
    if (!label) continue;
    out.push({
      fromPlot: Math.max(0, Math.min(100, band.from)),
      toPlot: Math.max(0, Math.min(100, band.to)),
      label,
      color: band.color,
    });
  }
  return out;
}

function parseAxisThresholdBands(
  root: Record<string, unknown>,
  config: Record<string, unknown> | null,
  axis: 'x' | 'y',
): QuadrantYamlThresholdBand[] | undefined {
  const axisKey = axis === 'x' ? 'xAxis' : 'yAxis';
  const axisAlt = axis === 'x' ? 'x-axis' : 'y-axis';
  const bandsKey = axis === 'x' ? 'xThresholdBands' : 'yThresholdBands';
  const bandsAlt = axis === 'x' ? 'x-threshold-bands' : 'y-threshold-bands';
  const axisRec = asRecord(root[axisKey] ?? root[axisAlt] ?? config?.[axisKey]);
  const nestedBands = asRecord(root.thresholdBands ?? root['threshold-bands'] ?? config?.thresholdBands);
  return (
    parseThresholdBandList(root[bandsKey]) ??
    parseThresholdBandList(root[bandsAlt]) ??
    parseThresholdBandList(axisRec?.thresholds) ??
    parseThresholdBandList(axisRec?.bands) ??
    parseThresholdBandList(nestedBands?.[axis]) ??
    parseThresholdBandList(config?.[bandsKey])
  );
}

function parseAxis(raw: unknown, fallbackLabel: string): QuadrantAxisConfig | undefined {
  const row = asRecord(raw);
  if (!row) {
    const label = readString(raw);
    return label ? { label } : { label: fallbackLabel };
  }
  return {
    label: readString(row.label) ?? readString(row.name) ?? fallbackLabel,
    low: readString(row.low) ?? readString(row.min),
    high: readString(row.high) ?? readString(row.max),
  };
}

function parseThresholds(
  root: Record<string, unknown>,
  config: Record<string, unknown> | null,
): Partial<QuadrantThresholds> | undefined {
  const raw =
    root.thresholds ??
    root.split ??
    root.quadrantSplit ??
    config?.thresholds ??
    config?.quadrantSplit ??
    config?.split;
  // If thresholds is an array, it's value bands — not the x/y split.
  if (Array.isArray(raw)) return undefined;
  const row = asRecord(raw);
  if (!row) return undefined;
  // Ignore band-shaped objects (from/to/color).
  if (row.from != null || row.to != null || Array.isArray(row.x) || Array.isArray(row.y)) {
    if (Array.isArray(row.x) || Array.isArray(row.y)) {
      // handled via parseAxisThresholdBands nested forms
    }
    if (row.from != null || row.to != null) return undefined;
  }
  const x = readNumber(row.x) ?? readNumber(row.interest) ?? readNumber(row.category);
  const y = readNumber(row.y) ?? readNumber(row.power) ?? readNumber(row.value);
  if (x == null && y == null) return undefined;
  return {
    ...(x != null ? { x } : {}),
    ...(y != null ? { y } : {}),
  };
}

function parseCorner(raw: unknown): QuadrantCornerCopy | undefined {
  if (typeof raw === 'string') {
    const label = raw.trim();
    return label ? { label } : undefined;
  }
  const row = asRecord(raw);
  if (!row) return undefined;
  const label =
    readString(row.label) ??
    readString(row.title) ??
    readString(row.name) ??
    readString(asRecord(row.label)?.en);
  if (!label) return undefined;
  return {
    label,
    description:
      readString(row.description) ??
      readString(row.hint) ??
      readString(row.subtitle) ??
      readString(asRecord(row.description)?.en) ??
      readString(asRecord(row.hint)?.en),
    color: readString(row.color),
  };
}

function parseQuadrants(
  root: Record<string, unknown>,
  config: Record<string, unknown> | null,
): Partial<Record<QuadrantCornerKey, QuadrantCornerCopy>> | undefined {
  const raw = root.quadrants ?? config?.quadrants;
  const row = asRecord(raw);
  if (!row) return undefined;
  const out: Partial<Record<QuadrantCornerKey, QuadrantCornerCopy>> = {};
  for (const [key, value] of Object.entries(row)) {
    const normalized = key.trim().toLowerCase().replace(/\s+/g, '-');
    const corner =
      CORNER_ALIASES[normalized] ??
      (CORNER_KEYS.includes(key as QuadrantCornerKey) ? (key as QuadrantCornerKey) : null);
    if (!corner) continue;
    const parsed = parseCorner(value);
    if (parsed) out[corner] = parsed;
  }
  return Object.keys(out).length > 0 ? out : undefined;
}

function parsePoint(entry: unknown, index: number, errors: string[]): QuadrantPoint | null {
  const row = asRecord(entry);
  if (!row) {
    errors.push(`points[${index}] must be an object`);
    return null;
  }
  const x =
    readNumber(row.x) ??
    readNumber(row.category) ??
    readNumber(row.interest) ??
    readNumber(row.horizontal);
  const y =
    readNumber(row.y) ??
    readNumber(row.value) ??
    readNumber(row.power) ??
    readNumber(row.vertical);
  if (x == null || y == null) {
    errors.push(`points[${index}] requires numeric x/y (or category/value)`);
    return null;
  }
  const label =
    readString(row.label) ??
    readString(row.name) ??
    readString(row.role) ??
    readString(row.title) ??
    readString(asRecord(row.label)?.en) ??
    readString(asRecord(row.name)?.en);
  if (!label) {
    errors.push(`points[${index}] requires label`);
    return null;
  }
  return {
    id: readString(row.id),
    x,
    y,
    label,
    detail:
      readString(row.detail) ??
      readString(row.subtitle) ??
      readString(row.description) ??
      readString(asRecord(row.detail)?.en),
    image:
      readString(row.image) ??
      readString(row.avatar) ??
      readString(row.avatarUrl) ??
      readString(row['avatar-url']),
  };
}

function parsePoints(root: Record<string, unknown>, errors: string[]): QuadrantPoint[] {
  const raw = root.points ?? root.data ?? root.items;
  if (raw == null) {
    errors.push('points (or data) must be a list');
    return [];
  }
  if (!Array.isArray(raw)) {
    errors.push('points (or data) must be a list');
    return [];
  }
  const points: QuadrantPoint[] = [];
  raw.forEach((entry, index) => {
    const point = parsePoint(entry, index, errors);
    if (point) points.push(point);
  });
  return points;
}

export function parseQuadrantFromRecord(root: Record<string, unknown>): {
  config?: QuadrantYamlConfig;
  schemaConfig?: QuadrantSchemaEmbedConfig;
  /** Unresolved YAML bands so the embed can translate captions at render time. */
  rawThresholdBands?: {
    x?: QuadrantYamlThresholdBand[];
    y?: QuadrantYamlThresholdBand[];
  };
  errors: string[];
} {
  const errors: string[] = [];
  const configRec = asRecord(root.config);
  const dataModeValue = readString(root.mode)?.toLowerCase();
  const schemaId =
    readString(root.schema) ??
    readString(root.schemaId) ??
    readString(root['schema-id']);
  const isSchemaMode =
    dataModeValue === 'schema' || (dataModeValue !== 'raw' && Boolean(schemaId));

  const xThresholdBandsRaw = parseAxisThresholdBands(root, configRec, 'x');
  const yThresholdBandsRaw = parseAxisThresholdBands(root, configRec, 'y');
  const rawThresholdBands =
    xThresholdBandsRaw || yThresholdBandsRaw
      ? { x: xThresholdBandsRaw, y: yThresholdBandsRaw }
      : undefined;

  if (isSchemaMode) {
    if (!schemaId) {
      return { errors: ['schema mode requires schema (e.g. product-roadmap-items)'] };
    }
    const xField =
      readString(root.xField) ??
      readString(root['x-field']) ??
      readString(root.xAxisField) ??
      readString(asRecord(root.xAxis)?.field);
    const yField =
      readString(root.yField) ??
      readString(root['y-field']) ??
      readString(root.yAxisField) ??
      readString(asRecord(root.yAxis)?.field);
    if (xField && yField && xField === yField) {
      return { errors: ['xField and yField must be different'] };
    }
    return {
      schemaConfig: {
        schemaId,
        xField,
        yField,
        title: readString(root.title) ?? readString(root.name),
        subtitle: readString(root.subtitle) ?? readString(root.description),
        thresholds: parseThresholds(root, configRec),
        quadrants: parseQuadrants(root, configRec),
        xThresholdBands: xThresholdBandsRaw,
        yThresholdBands: yThresholdBandsRaw,
        hideRoster: readBoolean(root.hideRoster ?? root['hide-roster'], true),
        compact:
          readBoolean(root.compact, true) ||
          readString(root.density)?.toLowerCase() === 'compact',
      },
      rawThresholdBands,
      errors: [],
    };
  }

  const points = ensureQuadrantPointIds(parsePoints(root, errors));
  if (points.length === 0 && errors.length === 0) {
    errors.push('points must include at least one item');
  }

  if (errors.length > 0) {
    return { errors };
  }

  const xAxis = parseAxis(
    root.xAxis ?? root['x-axis'] ?? root.x ?? configRec?.xAxis,
    'X',
  );
  const yAxis = parseAxis(
    root.yAxis ?? root['y-axis'] ?? root.y ?? configRec?.yAxis,
    'Y',
  );

  const interaction =
    readString(root.interaction)?.toLowerCase() ??
    (dataModeValue === 'raw' ? undefined : dataModeValue);

  return {
    config: {
      title: readString(root.title) ?? readString(root.name),
      subtitle: readString(root.subtitle) ?? readString(root.description),
      xAxis,
      yAxis,
      thresholds: parseThresholds(root, configRec),
      quadrants: parseQuadrants(root, configRec),
      xThresholdBands: resolveYamlThresholdBands(xThresholdBandsRaw, 'en', 'en'),
      yThresholdBands: resolveYamlThresholdBands(yThresholdBandsRaw, 'en', 'en'),
      points,
      hideRoster: readBoolean(root.hideRoster ?? root['hide-roster'], false),
      compact:
        readBoolean(root.compact, false) ||
        readString(root.density)?.toLowerCase() === 'compact',
      mode: parseMode(interaction ?? root.mode),
    },
    rawThresholdBands,
    errors,
  };
}

function parseMode(raw: unknown): 'view' | 'edit' | undefined {
  const value = readString(raw)?.toLowerCase();
  if (value === 'edit' || value === 'editing') return 'edit';
  if (value === 'view' || value === 'readonly' || value === 'read-only') return 'view';
  return undefined;
}

/** Serialize points as a YAML list for the edit-mode data panel. Always includes `id`. */
export function dumpQuadrantDataYaml(points: QuadrantPoint[]): string {
  const withIds = ensureQuadrantPointIds(points);
  const rows = withIds.map((point) => {
    const row: Record<string, string | number> = {
      id: point.id!.trim(),
      x: clampDumpScore(point.x),
      y: clampDumpScore(point.y),
      label: point.label,
    };
    if (point.detail?.trim()) row.detail = point.detail.trim();
    if (point.image?.trim()) row.image = point.image.trim();
    return row;
  });
  return yaml.dump(rows, { lineWidth: 100, noRefs: true, quotingType: '"' }).trimEnd();
}

function clampDumpScore(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(100, Math.round(value)));
}

function slugifyPointId(label: string, index: number): string {
  const base =
    label
      .toLowerCase()
      .normalize('NFKD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 40) || `point-${index + 1}`;
  return base;
}

/** Ensure every point has a stable unique `id` (slug from label when missing). */
export function ensureQuadrantPointIds(points: QuadrantPoint[]): QuadrantPoint[] {
  const used = new Set<string>();
  return points.map((point, index) => {
    const trimmed = point.id?.trim();
    if (trimmed && !used.has(trimmed)) {
      used.add(trimmed);
      return { ...point, id: trimmed };
    }
    let id = trimmed && used.has(trimmed) ? `${trimmed}-${index + 1}` : slugifyPointId(point.label, index);
    if (used.has(id)) {
      let n = 2;
      while (used.has(`${id}-${n}`)) n += 1;
      id = `${id}-${n}`;
    }
    used.add(id);
    return { ...point, id };
  });
}

/** Parse a YAML list (or `{ data: [...] }` / `{ points: [...] }`) into quadrant points. */
export function parseQuadrantDataListYaml(source: string): {
  points: QuadrantPoint[];
  errors: string[];
} {
  const errors: string[] = [];
  try {
    const loaded = yaml.load(normalizeLlmYamlSource(source));
    if (Array.isArray(loaded)) {
      return { points: ensureQuadrantPointIds(parsePoints({ data: loaded }, errors)), errors };
    }
    const root = asRecord(loaded);
    if (!root) {
      return { points: [], errors: ['YAML must be a list of points'] };
    }
    return { points: ensureQuadrantPointIds(parsePoints(root, errors)), errors };
  } catch (error) {
    return {
      points: [],
      errors: [error instanceof Error ? error.message : 'Invalid YAML'],
    };
  }
}

export function parseQuadrantYaml(source: string): {
  config?: QuadrantYamlConfig;
  schemaConfig?: QuadrantSchemaEmbedConfig;
  rawThresholdBands?: {
    x?: QuadrantYamlThresholdBand[];
    y?: QuadrantYamlThresholdBand[];
  };
  errors: string[];
} {
  try {
    const loaded = yaml.load(normalizeLlmYamlSource(source));
    const root = asRecord(loaded);
    if (!root) {
      return { errors: ['YAML root must be an object'] };
    }
    return parseQuadrantFromRecord(root);
  } catch (error) {
    return {
      errors: [error instanceof Error ? error.message : 'Invalid YAML'],
    };
  }
}
