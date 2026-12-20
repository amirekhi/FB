/**
 * Converts lookup `columnMapping` (fieldRole + parameterName items) into
 * `column_map_*` keys used by sanitizeLookupRows.
 */

export type LookupColumnMapFields = {
  column_map_id?: string;
  column_map_title?: string;
  column_map_code?: string;
  column_map_subtitle?: string;
  column_map_description?: string;
  column_map_color?: string;
  column_map_icon?: string;
  column_map_url?: string;
  column_map_avatar?: string;
  column_map_pagination_page?: string;
  column_map_pagination_limit?: string;
};

export type LookupColumnMappingItem = {
  id?: string;
  values?: {
    fieldRole?: string;
    parameterName?: string;
  };
};

/** fieldRole values from the Lookup Column Mapping checklist → column_map_* keys. */
const FIELD_ROLE_TO_COLUMN_MAP: Record<string, keyof LookupColumnMapFields> = {
  id: 'column_map_id',
  title: 'column_map_title',
  label: 'column_map_title',
  code: 'column_map_code',
  subtitle: 'column_map_subtitle',
  description: 'column_map_description',
  icon: 'column_map_icon',
  color: 'column_map_color',
  avatar: 'column_map_avatar',
  url: 'column_map_url',
};

function normalizeFieldRole(role: string | undefined): string {
  return (role ?? '').trim().toLowerCase();
}

function readMappingItemFields(
  item: LookupColumnMappingItem
): { fieldRole?: string; parameterName?: string } {
  const fromValues = item?.values;
  if (fromValues?.fieldRole || fromValues?.parameterName) {
    return {
      fieldRole: fromValues.fieldRole,
      parameterName: fromValues.parameterName,
    };
  }
  const raw = item as Record<string, unknown>;
  return {
    fieldRole: typeof raw.fieldRole === 'string' ? raw.fieldRole : undefined,
    parameterName: typeof raw.parameterName === 'string' ? raw.parameterName : undefined,
  };
}

/**
 * Build column_map_* overrides from a lookup's columnMapping array.
 * Multiple entries with the same role are concatenated: "ColA, ColB".
 */
export function columnMappingToColumnMaps(
  columnMapping: unknown
): LookupColumnMapFields {
  if (!Array.isArray(columnMapping) || columnMapping.length === 0) {
    return {};
  }

  const byRole = new Map<string, string[]>();

  for (const item of columnMapping as LookupColumnMappingItem[]) {
    const { fieldRole, parameterName: parameterNameRaw } = readMappingItemFields(item);
    const role = normalizeFieldRole(fieldRole);
    const parameterName = parameterNameRaw?.trim();
    if (!role || !parameterName) continue;

    const columnMapKey = FIELD_ROLE_TO_COLUMN_MAP[role];
    if (!columnMapKey) continue;

    const existing = byRole.get(columnMapKey) ?? [];
    existing.push(parameterName);
    byRole.set(columnMapKey, existing);
  }

  const result: LookupColumnMapFields = {};
  for (const [columnMapKey, names] of byRole) {
    if (names.length > 0) {
      (result as Record<string, string>)[columnMapKey] = names.join(', ');
    }
  }
  return result;
}

/** Apply columnMapping-derived column_map_* onto a lookup definition (mapping wins). */
export function applyColumnMappingToDefinition<T extends LookupColumnMapFields>(
  def: T,
  columnMapping: unknown
): T {
  const maps = columnMappingToColumnMaps(columnMapping);
  if (Object.keys(maps).length === 0) return def;

  const merged = { ...def };
  for (const [key, value] of Object.entries(maps)) {
    if (typeof value === 'string' && value.trim()) {
      (merged as Record<string, string>)[key] = value.trim();
    }
  }
  return merged;
}
