/**
 * Post-level mapping rollup helpers.
 * Builds bottom→top distinct code hierarchies from company `postLevelMapping`.
 */

/** Parameter-group id for Target Post Level options (process-activities / system section). */
export const POST_LEVEL_PARAMETER_GROUP_ID = '01KQC2GXB4MYVDABDJB9GS9D8Z';

/** Canonical post-level parameter ids used in company mapping + Flow escalation. */
const POST_LEVEL_PARAMETER_ID_RE = /^POST_LEVEL_[A-Z0-9_]+$/i;

export function isPostLevelParameterId(value: string): boolean {
  return POST_LEVEL_PARAMETER_ID_RE.test(value.trim());
}

/**
 * Read a Target Post Level / Approval To Post Level picker value.
 * Only accepts `POST_LEVEL_*` ids. Genora `includeIds` list envelopes often rewrite
 * parameter-item `id` to the parameter-company ULID — never treat that as the target.
 */
export function readPostLevelParameterId(raw: unknown): string | null {
  if (typeof raw === 'string' && raw.trim()) {
    const trimmed = raw.trim();
    return isPostLevelParameterId(trimmed) ? trimmed : null;
  }
  if (Array.isArray(raw)) {
    for (const item of raw) {
      const id = readPostLevelParameterId(item);
      if (id) return id;
    }
    return null;
  }
  if (!raw || typeof raw !== 'object') return null;
  const row = raw as Record<string, unknown>;
  for (const key of ['value', 'id', 'businessId']) {
    const candidate = row[key];
    if (typeof candidate === 'string' && candidate.trim() && isPostLevelParameterId(candidate)) {
      return candidate.trim();
    }
  }
  return null;
}

/** Localized label array (e.g. `[{ en: "Manager" }, { fa: "مدیر" }]`) or plain string. */
export type PostLevelLabel = string | Array<Record<string, string>>;

export type CalculatedPostLevelHierarchyEntry = {
  postLevelId: string;
  /** Label from `postLevel.label` — localized array or string. */
  postLevelLabel: PostLevelLabel;
  /** Distinct mapped codes from bottom of the org chart up to this level (inclusive). */
  mappedPostLevelHierarchy: number[];
  /** Exact `mappedPostLevelCodes` string for this mapping row. */
  mappedPostLevelCode: string;
};

type PostLevelObject = {
  id?: string | null;
  label?: unknown;
};

type PostLevelRef =
  | string
  | PostLevelObject
  | Array<string | PostLevelObject>
  | null
  | undefined;

type PostLevelMappingValues = {
  mappedPostLevelCodes?: string | number | null;
  postLevel?: PostLevelRef;
};

type PostLevelMappingItem = {
  id?: string;
  values?: PostLevelMappingValues | null;
};

function extractPostLevelId(postLevel: PostLevelRef): string | null {
  if (postLevel == null) return null;
  if (typeof postLevel === 'string') {
    const trimmed = postLevel.trim();
    return trimmed || null;
  }
  if (Array.isArray(postLevel)) {
    for (const entry of postLevel) {
      const id = extractPostLevelId(entry);
      if (id) return id;
    }
    return null;
  }
  if (typeof postLevel === 'object' && postLevel.id != null) {
    const trimmed = String(postLevel.id).trim();
    return trimmed || null;
  }
  return null;
}

function isLocaleEntry(value: unknown): value is Record<string, string> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  const entries = Object.entries(value as Record<string, unknown>);
  if (entries.length === 0) return false;
  return entries.every(([, v]) => typeof v === 'string');
}

/** Preserve `postLevel.label` as localized array or string; default `""`. */
export function extractPostLevelLabel(postLevel: PostLevelRef): PostLevelLabel {
  if (postLevel == null || typeof postLevel === 'string') return '';

  const resolveLabel = (label: unknown): PostLevelLabel | null => {
    if (typeof label === 'string') return label;
    if (Array.isArray(label)) {
      const locales = label.filter(isLocaleEntry);
      return locales.length > 0 ? locales : null;
    }
    if (isLocaleEntry(label)) return [label];
    return null;
  };

  if (Array.isArray(postLevel)) {
    for (const entry of postLevel) {
      if (!entry || typeof entry === 'string') continue;
      const label = resolveLabel(entry.label);
      if (label != null && (typeof label === 'string' ? label.length > 0 : label.length > 0)) {
        return label;
      }
    }
    return '';
  }

  return resolveLabel(postLevel.label) ?? '';
}

/** Parse `"3,13"` / `3` into numeric codes; skips empty / non-numeric tokens. */
export function parseMappedPostLevelCodes(raw: string | number | null | undefined): number[] {
  if (raw == null) return [];
  const text = String(raw).trim();
  if (!text) return [];

  const codes: number[] = [];
  for (const token of text.split(',')) {
    const trimmed = token.trim();
    if (!trimmed) continue;
    const value = Number(trimmed);
    if (!Number.isFinite(value)) continue;
    codes.push(value);
  }
  return codes;
}

function normalizeMappedPostLevelCode(raw: string | number | null | undefined): string {
  if (raw == null) return '';
  return String(raw);
}

/**
 * Roll up `postLevelMapping` from bottom → top.
 * Mapping array order is treated as top → bottom (index 0 = highest rank).
 * For each level, `mappedPostLevelHierarchy` is the distinct code list from the
 * bottom of the chart up through that level, skipping null/empty code rows.
 */
export function calculatePostLevelHierarchy(
  postLevelMapping: unknown,
): CalculatedPostLevelHierarchyEntry[] {
  if (!Array.isArray(postLevelMapping) || postLevelMapping.length === 0) {
    return [];
  }

  const rows = postLevelMapping.map((item) => {
    const mapping = (item ?? {}) as PostLevelMappingItem;
    const values = mapping.values ?? {};
    return {
      postLevelId: extractPostLevelId(values.postLevel),
      postLevelLabel: extractPostLevelLabel(values.postLevel),
      mappedPostLevelCode: normalizeMappedPostLevelCode(values.mappedPostLevelCodes),
      codes: parseMappedPostLevelCodes(values.mappedPostLevelCodes),
    };
  });

  return rows.flatMap((row, index) => {
    if (!row.postLevelId) return [];

    const seen = new Set<number>();
    const mappedPostLevelHierarchy: number[] = [];

    // Bottom → top: walk from last mapping row up to this row (inclusive).
    for (let j = rows.length - 1; j >= index; j -= 1) {
      for (const code of rows[j].codes) {
        if (seen.has(code)) continue;
        seen.add(code);
        mappedPostLevelHierarchy.push(code);
      }
    }

    return [
      {
        postLevelId: row.postLevelId,
        postLevelLabel: row.postLevelLabel,
        mappedPostLevelHierarchy,
        mappedPostLevelCode: row.mappedPostLevelCode,
      },
    ];
  });
}

/** Attach `calculatedPostLevelHierarchy` onto a company (or company-like) entity. */
export function attachCalculatedPostLevelHierarchy<T extends Record<string, unknown>>(
  entity: T,
): T & { calculatedPostLevelHierarchy: CalculatedPostLevelHierarchyEntry[] } {
  return {
    ...entity,
    calculatedPostLevelHierarchy: calculatePostLevelHierarchy(entity.postLevelMapping),
  };
}
