import type { FormSchema } from '@/gradian-ui/schema-manager/types/form-schema';
import { getSingleValueByRole } from '@/gradian-ui/form-builder/form-elements/utils/field-resolver';
import { resolveEntityCodeDisplayValue } from '@/gradian-ui/data-display/utils/entity-code-display.util';
import { ENTITY_CODE_FIELD_NAME } from '@/gradian-ui/schema-manager/utils/builder-utils';
import { resolveEntityFieldRawValue } from '@/gradian-ui/shared/utils/json-utils';
import { getDefaultLanguage, resolveDisplayLabel } from '@/gradian-ui/shared/utils/translation-utils';
import { useLanguageStore } from '@/stores/language.store';
import { normalizeOptionArray } from './option-normalizer';

/** Current UI language for resolving translation arrays on picker cards (assign-to, lookups, etc.). */
function getUiLanguage(): string {
  try {
    const lang = useLanguageStore.getState?.()?.getLanguage?.();
    if (lang) return lang;
  } catch {
    // ignore (e.g. SSR / tests without store)
  }
  return getDefaultLanguage();
}

/** Column → role mapping for lookup option rows (targetSchema=lookups + sourceUrl). */
export const LOOKUPS_SOURCE_COLUMN_ROLES: SourceColumnRole[] = [
  { column: 'label', role: 'title' },
  { column: 'subtitle', role: 'subtitle' },
  { column: 'description', role: 'description' },
  { column: 'code', role: 'code' },
  { column: 'status', role: 'status' },
  { column: 'type', role: 'entityType' },
  { column: 'entityType', role: 'entityType' },
  { column: 'entityCategory', role: 'entityCategory' },
  { column: 'icon', role: 'icon' },
  { column: 'color', role: 'color' },
];

export type SourcePickerBadgeConfig = {
  label: string;
  color?: string;
  icon?: string;
};

export type SourcePickerFlatDisplay = {
  title: string;
  subtitle: string;
  description: string;
  code?: string;
  icon?: string;
  color?: string;
  statusBadge?: SourcePickerBadgeConfig | null;
  entityTypeBadge?: SourcePickerBadgeConfig | null;
  entityCategoryBadge?: SourcePickerBadgeConfig | null;
};

export type SourceColumnRole = { column: string; role?: string };

export type PickerColumnMap = {
  response?: { data?: string };
  item?: Record<string, string>;
};

/** When items come from `sourceUrl`, they are usually pre-shaped — not full `/api/data` entities. */
export function shouldPreferSourceDrivenPickerDisplay(
  sourceUrl: string | undefined,
  staticItems?: unknown,
): boolean {
  return Boolean(sourceUrl?.trim()) && !staticItems;
}

export function buildSourceColumnRolesFromSchema(
  schema: FormSchema | null | undefined,
): SourceColumnRole[] {
  const fields = schema?.fields;
  if (!Array.isArray(fields) || fields.length === 0) return [];

  const sorted = [...fields].sort((a, b) => (a.order ?? 999) - (b.order ?? 999));
  const out: SourceColumnRole[] = [];
  for (const field of sorted) {
    const column = typeof field.name === 'string' ? field.name.trim() : '';
    const role = typeof field.role === 'string' ? field.role.trim() : '';
    if (!column || !role) continue;
    out.push({ column, role });
  }
  return out;
}

function roleValueJoiner(role: string): string {
  return role === 'title' ? ' ' : ' | ';
}

/** Map `columnMap.item` keys to post-mapped item fields (see `applyItemFieldMapping`). */
const COLUMN_MAP_KEY_TO_ROLE: Record<string, { column: string; role: string }> = {
  label: { column: 'title', role: 'title' },
  title: { column: 'title', role: 'title' },
  name: { column: 'name', role: 'title' },
  subtitle: { column: 'subtitle', role: 'subtitle' },
  icon: { column: 'icon', role: 'icon' },
  color: { column: 'color', role: 'color' },
  avatar: { column: 'avatar', role: 'avatar' },
  status: { column: 'status', role: 'status' },
  code: { column: 'code', role: 'code' },
  type: { column: 'type', role: 'entityType' },
  entityType: { column: 'entityType', role: 'entityType' },
  entityCategory: { column: 'entityCategory', role: 'entityCategory' },
  description: { column: 'description', role: 'description' },
};

/** Derive role mappings from PopupPicker `columnMap.item` (e.g. label path → title role). */
export function buildSourceColumnRolesFromColumnMap(
  columnMap?: PickerColumnMap | null,
): SourceColumnRole[] {
  const item = columnMap?.item;
  if (!item || typeof item !== 'object') return [];

  const out: SourceColumnRole[] = [];
  const seen = new Set<string>();
  const add = (entry: SourceColumnRole) => {
    const dedupeKey = `${entry.role ?? ''}:${entry.column}`;
    if (seen.has(dedupeKey)) return;
    seen.add(dedupeKey);
    out.push(entry);
  };

  // Prefer label/title/name map keys; use the mapped path leaf as the source column
  // so Genora flat locale props (`label_en`) still hydrate via resolveEntityFieldRawValue.
  const titleMapKey = (['title', 'label', 'name'] as const).find(
    (key) => typeof item[key] === 'string' && item[key]!.trim(),
  );
  if (titleMapKey) {
    const path = String(item[titleMapKey]).trim();
    add({ column: path.split('.').pop() || titleMapKey, role: 'title' });
  }

  for (const [mapKey, path] of Object.entries(item)) {
    if (mapKey === 'id' || !path || typeof path !== 'string') continue;
    if (mapKey === 'title' || mapKey === 'label' || mapKey === 'name') continue;
    const spec = COLUMN_MAP_KEY_TO_ROLE[mapKey];
    const entry = spec ?? { column: path.split('.').pop() || mapKey, role: mapKey };
    add(entry);
  }
  return out;
}

function getByPath(obj: unknown, path: string | undefined): unknown {
  if (!path || obj == null || typeof obj !== 'object') return undefined;
  return path.split('.').reduce<unknown>((acc, key) => {
    if (acc == null || typeof acc !== 'object') return undefined;
    return (acc as Record<string, unknown>)[key];
  }, obj);
}

export function getValueByRoleFromSourceColumns(
  item: Record<string, unknown> | null | undefined,
  role: string,
  sourceColumnRoles?: SourceColumnRole[],
  language?: string,
): unknown {
  if (!sourceColumnRoles?.length || !item) return undefined;

  const lang = language ?? getUiLanguage();
  const dLang = getDefaultLanguage();
  const joiner = roleValueJoiner(role);
  const mappings = sourceColumnRoles.filter((mapping) => mapping.role === role && mapping.column);

  if (mappings.length > 0) {
    const parts = mappings
      .map((mapping) => {
        const column = mapping.column!;
        const value =
          resolveEntityFieldRawValue(item, column) ??
          // columnMap often maps label → title role; hydrate both names
          (column === 'title' ? resolveEntityFieldRawValue(item, 'label') : undefined);
        if (value === undefined || value === null || value === '') return '';
        return resolveDisplayLabel(value, lang, dLang).trim();
      })
      .filter(Boolean);

    if (parts.length > 0) {
      if (
        role === 'icon' ||
        role === 'color' ||
        role === 'status' ||
        role === 'entityType' ||
        role === 'entityCategory'
      ) {
        return parts[0];
      }
      return parts.join(joiner).trim();
    }
  }

  if (role === 'title') {
    const titleColumn = sourceColumnRoles.find((m) =>
      ['singular_name', 'name', 'title', 'label'].includes(m.column),
    );
    if (titleColumn?.column) {
      const value = item[titleColumn.column];
      if (value !== undefined && value !== null && value !== '') return value;
    }
  }

  return undefined;
}

/** Badge label/color/icon from [{id,label}], {id,label}, or plain string (e.g. lookup status/type). */
export function resolveSourceItemBadgeConfig(value: unknown): SourcePickerBadgeConfig | null {
  if (value === undefined || value === null || value === '') {
    return null;
  }

  const lang = getUiLanguage();
  const defaultLang = getDefaultLanguage();

  const normalized = normalizeOptionArray(value);
  if (normalized.length > 0) {
    const opt = normalized[0];
    const label = resolveDisplayLabel(opt.label ?? opt.id, lang, defaultLang).trim();
    if (!label) return null;
    return {
      label,
      color: typeof opt.color === 'string' ? opt.color : undefined,
      icon: typeof opt.icon === 'string' ? opt.icon : undefined,
    };
  }

  if (typeof value === 'string') {
    const label = value.trim();
    return label ? { label } : null;
  }

  if (typeof value === 'object' && value !== null) {
    const obj = value as Record<string, unknown>;
    const raw = obj.label ?? obj.title ?? obj.name ?? obj.type ?? obj.id;
    const label = resolveDisplayLabel(raw, lang, defaultLang).trim();
    if (!label) return null;
    return {
      label,
      color: typeof obj.color === 'string' ? obj.color : undefined,
      icon: typeof obj.icon === 'string' ? obj.icon : undefined,
    };
  }

  return null;
}

function toTrimmedCodeString(value: unknown): string {
  if (value == null) return '';
  const text = String(value).trim();
  return text;
}

/** Resolve code badge text from schema role, source columns, `entityCode`, or raw `item.code`. */
export function resolvePickerItemCode(
  item: Record<string, unknown> | null | undefined,
  schema?: FormSchema | null,
  sourceColumnRoles?: SourceColumnRole[],
): string {
  if (!item) return '';

  if (schema?.fields?.length) {
    const fromRole = toTrimmedCodeString(getSingleValueByRole(schema, item, 'code', ''));
    if (fromRole) return fromRole;
  }

  if (sourceColumnRoles?.length) {
    const fromSource = toTrimmedCodeString(
      getValueByRoleFromSourceColumns(item, 'code', sourceColumnRoles),
    );
    if (fromSource) return fromSource;
  }

  // System entity codes (`allowDataEntityCode`) live on `entityCode`, not always `code`.
  // Client-loaded schemas often omit the virtual role=code field, so fall back explicitly.
  if (schema) {
    const fromEntityCodeDisplay = toTrimmedCodeString(
      resolveEntityCodeDisplayValue(schema, item),
    );
    if (fromEntityCodeDisplay) return fromEntityCodeDisplay;
  }

  return (
    toTrimmedCodeString(item.code) ||
    toTrimmedCodeString(item[ENTITY_CODE_FIELD_NAME])
  );
}

export function resolveSourcePickerFlatDisplay(
  item: Record<string, unknown>,
  sourceColumnRoles?: SourceColumnRole[],
  language?: string,
): SourcePickerFlatDisplay {
  const lang = language ?? getUiLanguage();
  const dLang = getDefaultLanguage();

  const idStr = item.id != null ? String(item.id).trim() : '';

  let rawTitle: unknown =
    (sourceColumnRoles?.length
      ? getValueByRoleFromSourceColumns(item, 'title', sourceColumnRoles, lang)
      : undefined) ??
    resolveEntityFieldRawValue(item, 'title') ??
    resolveEntityFieldRawValue(item, 'label') ??
    item.name ??
    item.singular_name;

  const titleText =
    rawTitle === undefined || rawTitle === null ? '' : String(rawTitle).trim();
  // Prefer person name over ULID/`id` when title role columns are missing (e.g. view-as candidates).
  const titleLooksMissing =
    !titleText || (idStr.length > 0 && titleText === idStr);

  if (titleLooksMissing && (item.firstName !== undefined || item.lastName !== undefined)) {
    const first = resolveDisplayLabel(item.firstName, lang, dLang).trim();
    const last = resolveDisplayLabel(item.lastName, lang, dLang).trim();
    const combined = [first, last].filter(Boolean).join(' ').trim();
    if (combined) rawTitle = combined;
  }

  if (rawTitle === undefined || rawTitle === null || String(rawTitle).trim() === '') {
    rawTitle = item.id;
  }

  const rawSubtitle =
    (sourceColumnRoles?.length
      ? getValueByRoleFromSourceColumns(item, 'subtitle', sourceColumnRoles, lang)
      : undefined) ??
    item.email ??
    item.subtitle;

  let rawDescription =
    (sourceColumnRoles?.length
      ? getValueByRoleFromSourceColumns(item, 'description', sourceColumnRoles, lang)
      : undefined) ?? item.description;

  if (
    (rawDescription === undefined ||
      rawDescription === null ||
      String(rawDescription).trim() === '') &&
    item.postTitle !== undefined
  ) {
    rawDescription = item.postTitle;
  }

  const iconRaw =
    (sourceColumnRoles?.length
      ? getValueByRoleFromSourceColumns(item, 'icon', sourceColumnRoles, lang)
      : undefined) ?? item.icon;

  const colorRaw =
    (sourceColumnRoles?.length
      ? getValueByRoleFromSourceColumns(item, 'color', sourceColumnRoles, lang) ??
        getValueByRoleFromSourceColumns(item, 'status', sourceColumnRoles, lang)
      : undefined) ?? item.color;

  const statusRaw =
    (sourceColumnRoles?.length
      ? getValueByRoleFromSourceColumns(item, 'status', sourceColumnRoles, lang)
      : undefined) ?? item.status;

  const entityTypeRaw =
    (sourceColumnRoles?.length
      ? getValueByRoleFromSourceColumns(item, 'entityType', sourceColumnRoles, lang)
      : undefined) ?? item.entityType ?? item.type;

  const entityCategoryRaw =
    (sourceColumnRoles?.length
      ? getValueByRoleFromSourceColumns(item, 'entityCategory', sourceColumnRoles, lang)
      : undefined) ?? item.entityCategory;

  const codeRaw =
    (sourceColumnRoles?.length
      ? getValueByRoleFromSourceColumns(item, 'code', sourceColumnRoles, lang)
      : undefined) ??
    item.code ??
    item[ENTITY_CODE_FIELD_NAME];
  const code = toTrimmedCodeString(codeRaw);

  return {
    title: resolveDisplayLabel(rawTitle, lang, dLang).trim(),
    subtitle: resolveDisplayLabel(rawSubtitle, lang, dLang).trim(),
    description: resolveDisplayLabel(rawDescription, lang, dLang).trim(),
    code: code || undefined,
    icon: typeof iconRaw === 'string' ? iconRaw : resolveDisplayLabel(iconRaw, lang, dLang) || undefined,
    color:
      typeof colorRaw === 'string' ? colorRaw : resolveDisplayLabel(colorRaw, lang, dLang) || undefined,
    statusBadge: resolveSourceItemBadgeConfig(statusRaw),
    entityTypeBadge: resolveSourceItemBadgeConfig(entityTypeRaw),
    entityCategoryBadge: resolveSourceItemBadgeConfig(entityCategoryRaw),
  };
}

export function mapSourcePickerItemFromColumnMap(
  item: Record<string, unknown>,
  columnMap?: PickerColumnMap | null,
): Record<string, unknown> {
  const itemMap = columnMap?.item;
  if (!itemMap) return item;

  const mappedId = getByPath(item, itemMap.id || 'id');
  const labelPath = itemMap.label || 'label';
  const mappedLabel =
    getByPath(item, labelPath) ??
    resolveEntityFieldRawValue(item, labelPath.split('.').pop() || 'label');
  const mappedIcon = getByPath(item, itemMap.icon || 'icon');
  const mappedColor = getByPath(item, itemMap.color || 'color');

  const fallbackLabel =
    resolveEntityFieldRawValue(item, 'label') ??
    item.name ??
    resolveEntityFieldRawValue(item, 'title') ??
    item.businessId ??
    item.code ??
    item.value;
  const resolvedTitle = mappedLabel ?? item.title ?? fallbackLabel;

  const next: Record<string, unknown> = {
    ...item,
    id: mappedId ?? item.id,
    icon: mappedIcon ?? item.icon,
    color: mappedColor ?? item.color,
  };
  if (resolvedTitle !== undefined && resolvedTitle !== null && resolvedTitle !== '') {
    next.title = resolvedTitle;
    next.label = resolvedTitle;
    next.name = item.name ?? resolvedTitle;
  }
  return next;
}

/** Escape a literal for safe use inside a RegExp. */
function escapeRegExpLiteral(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * True when a pipe-segment looks like a SKU / entity code (not a short word like "Merck").
 * Used to peel trailing codes out of dense picker titles into {@link CodeBadge}.
 */
export function looksLikePickerCodeToken(token: string): boolean {
  const t = String(token ?? '').trim();
  if (t.length < 4) return false;
  if (/^\d{6,}$/.test(t)) return true;
  if (/^[A-Za-z]{1,8}\d{4,}/.test(t)) return true;
  if (/^[A-Za-z0-9]+[-_][A-Za-z0-9._-]+$/.test(t) && /\d/.test(t)) return true;
  if (/^[A-Z0-9][A-Z0-9._-]{5,}$/i.test(t) && /\d/.test(t)) return true;
  return false;
}

function prependUnitToLabel(label: string, unit: string | undefined): string {
  const trimmed = label.trim();
  const unitText = typeof unit === 'string' ? unit.trim() : '';
  if (!unitText) return trimmed;
  if (!trimmed) return unitText;
  if (trimmed.startsWith(unitText)) return trimmed;
  return `${unitText} ${trimmed}`.trim();
}

/**
 * Strip an explicit code from the start or end of a dense picker label
 * (and keep a trailing `(unit)` attached to the remaining title).
 */
function stripExplicitCodeFromLabel(
  label: string,
  explicitCode: string,
): { label: string; unit?: string } {
  const trimmedLabel = label.trim();
  const lowerLabel = trimmedLabel.toLowerCase();
  const lowerCode = explicitCode.toLowerCase();

  if (!trimmedLabel || lowerLabel === lowerCode) {
    return { label: '' };
  }

  const pipePrefix = `${explicitCode} | `;
  if (lowerLabel.startsWith(pipePrefix.toLowerCase())) {
    return { label: trimmedLabel.slice(pipePrefix.length).trim() };
  }
  const tightPrefix = `${explicitCode}|`;
  if (lowerLabel.startsWith(tightPrefix.toLowerCase())) {
    return {
      label: trimmedLabel.slice(tightPrefix.length).replace(/^\s*\|\s*/, '').trim(),
    };
  }

  const escaped = escapeRegExpLiteral(explicitCode);
  const trailingWithUnit = new RegExp(
    `^(.*?)(?:\\s*\\|\\s*)?${escaped}\\s*(\\([^)]*\\))?\\s*$`,
    'i',
  );
  const trailingMatch = trimmedLabel.match(trailingWithUnit);
  if (trailingMatch && trailingMatch[1] !== undefined) {
    const rest = trailingMatch[1].replace(/\s*\|\s*$/, '').trim();
    // Only treat as a strip when the code actually appears as its own segment
    // (avoid chopping codes that are substrings of longer title words).
    const codeIndex = lowerLabel.lastIndexOf(lowerCode);
    if (codeIndex >= 0) {
      return { label: rest, unit: trailingMatch[2]?.trim() };
    }
  }

  return { label: trimmedLabel };
}

/**
 * Split picker chip/card text so long "CODE | Title" or "Title | CODE (unit)" labels
 * render as a compact code badge plus a truncatable title.
 */
export function splitPickerChipLabel(
  label: string,
  code?: string | null,
): { code?: string; label: string } {
  const trimmedLabel = String(label ?? '').trim();
  const explicitCode = typeof code === 'string' ? code.trim() : '';

  if (explicitCode) {
    const stripped = stripExplicitCodeFromLabel(trimmedLabel, explicitCode);
    return {
      code: explicitCode,
      label: prependUnitToLabel(stripped.label, stripped.unit),
    };
  }

  // Trailing: "Title | CODE" or "Title | CODE (unit)"
  const trailingMatch = trimmedLabel.match(
    /^(.*?)\s*\|\s*([^\s|]+)\s*(\([^)]*\))?\s*$/,
  );
  if (trailingMatch && looksLikePickerCodeToken(trailingMatch[2])) {
    return {
      code: trailingMatch[2],
      label: prependUnitToLabel(trailingMatch[1].trim(), trailingMatch[3]?.trim()),
    };
  }

  // Leading: "CODE | Title"
  const leadingMatch = trimmedLabel.match(/^([^\s|]+)\s*\|\s*(.+)$/);
  if (leadingMatch && looksLikePickerCodeToken(leadingMatch[1])) {
    return { code: leadingMatch[1], label: leadingMatch[2].trim() };
  }

  return { label: trimmedLabel };
}
