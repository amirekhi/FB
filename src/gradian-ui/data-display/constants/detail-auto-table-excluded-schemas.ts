import { KEY_VALUE_DATA_SCHEMA_ID } from '@/gradian-ui/shared/constants/key-value-relations.constants';

export const PARAMETER_ITEMS_SCHEMA_ID = 'parameter-items';
export const PARAMETER_GROUPS_SCHEMA_ID = 'parameter-groups';
export const WHITEBOARDS_SCHEMA_ID = 'whiteboards';

/**
 * Related schemas that must not render as separate DynamicRepeatingTableViewer /
 * print repeating sections on detail pages (handled elsewhere or accessed via menus).
 */
export const DETAIL_AUTO_TABLE_EXCLUDED_SCHEMA_IDS: readonly string[] = [
  KEY_VALUE_DATA_SCHEMA_ID,
  PARAMETER_ITEMS_SCHEMA_ID,
  WHITEBOARDS_SCHEMA_ID,
];

export const DETAIL_AUTO_TABLE_EXCLUDED_SCHEMA_ID_SET = new Set<string>(
  DETAIL_AUTO_TABLE_EXCLUDED_SCHEMA_IDS,
);

/**
 * Host detail schemas allowed to show an otherwise-excluded related table.
 * Example: parameter-groups owns HAS_PARAMETER_ITEM and should show parameter-items.
 */
export const DETAIL_AUTO_TABLE_EXCLUSION_ALLOWLIST: Readonly<
  Record<string, readonly string[]>
> = {
  [PARAMETER_ITEMS_SCHEMA_ID]: [PARAMETER_GROUPS_SCHEMA_ID],
};

export type DetailAutoTableExclusionOptions = {
  /** Schema id of the detail page currently being viewed. */
  sourceSchemaId?: string | null;
};

export function isDetailAutoTableExcludedSchema(
  schemaId: string | null | undefined,
  options?: DetailAutoTableExclusionOptions,
): boolean {
  if (!schemaId) return false;
  if (!DETAIL_AUTO_TABLE_EXCLUDED_SCHEMA_ID_SET.has(schemaId)) return false;

  const sourceSchemaId = options?.sourceSchemaId?.trim();
  if (sourceSchemaId) {
    const allowedHosts = DETAIL_AUTO_TABLE_EXCLUSION_ALLOWLIST[schemaId];
    if (allowedHosts?.includes(sourceSchemaId)) return false;
  }

  return true;
}
