/**
 * Build categorized field options for DataFilterDialog field selector.
 * System Section first, then Schema Fields. Dedupes system aliases
 * (e.g. virtual-dueDate-* vs canonical dueDate) so Due Date appears once.
 */

import type { FormSchema } from '@/gradian-ui/schema-manager/types/form-schema';
import { humanizeFieldName } from '@/gradian-ui/shared/utils/field-label';
import { resolveDisplayedFieldLabel } from '@/gradian-ui/shared/utils/entity-system-field-label';

export type FilterFieldOptionBuilt = {
  id: string;
  name: string;
  label: string;
  category: string;
};

function normalizeKey(value: string | null | undefined): string {
  return String(value ?? '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
}

/** Virtual / injected fields that mirror system-section due/start date. */
export function isVirtualSystemDateFieldId(id: string | null | undefined): boolean {
  const raw = String(id ?? '');
  return (
    raw.startsWith('virtual-dueDate') ||
    raw.startsWith('virtual-startDate') ||
    raw === 'system-due-date' ||
    raw === 'system-start-date'
  );
}

export function buildFilterFieldOptions(params: {
  schema: FormSchema | null | undefined;
  systemSectionFields: Array<{ id: string; name: string; label: string }>;
  systemFields: Array<{ id: string; name: string; label: string }>;
  systemSectionCategory: string;
  schemaFieldsCategory: string;
  language: string;
  defaultLang: string;
  excludedFieldIds?: Set<string>;
}): FilterFieldOptionBuilt[] {
  const {
    schema,
    systemSectionFields,
    systemFields,
    systemSectionCategory,
    schemaFieldsCategory,
    language,
    defaultLang,
    excludedFieldIds,
  } = params;

  const seenIds = new Set<string>();
  const seenNames = new Set<string>();
  const options: FilterFieldOptionBuilt[] = [];

  const push = (
    id: string,
    name: string,
    label: string,
    category: string,
  ) => {
    const trimmedId = String(id ?? '').trim();
    const trimmedName = String(name ?? trimmedId).trim() || trimmedId;
    if (!trimmedId || seenIds.has(trimmedId) || excludedFieldIds?.has(trimmedId)) return;
    const nameKey = normalizeKey(trimmedName);
    if (nameKey && seenNames.has(nameKey)) return;
    seenIds.add(trimmedId);
    if (nameKey) seenNames.add(nameKey);
    options.push({
      id: trimmedId,
      name: trimmedName,
      label: label || humanizeFieldName(trimmedName),
      category,
    });
  };

  // 1) System Section first (section configs + audit/system fields)
  for (const f of systemSectionFields) {
    push(f.id, f.name, f.label, systemSectionCategory);
  }
  for (const f of systemFields) {
    push(f.id, f.name, f.label, systemSectionCategory);
  }

  // 2) Schema fields — skip names already covered by system section
  if (schema?.fields?.length) {
    for (const f of schema.fields as Array<{
      id: string;
      name?: string;
      label?: string;
      role?: string | null;
      hidden?: boolean;
    }>) {
      if (f.hidden) continue;

      const roleKey = normalizeKey(f.role);
      const name = f.name ?? f.id;
      const nameKey = normalizeKey(name);
      const label =
        resolveDisplayedFieldLabel(f, schema, language, defaultLang) ||
        humanizeFieldName(name);

      // virtual-dueDate-* / system-due-date: keep a single canonical dueDate entry
      if (isVirtualSystemDateFieldId(f.id) || roleKey === 'duedate' || roleKey === 'startdate') {
        const canonicalName =
          roleKey === 'startdate' || nameKey === 'startdate' ? 'startDate' : 'dueDate';
        const canonicalKey = normalizeKey(canonicalName);
        if (canonicalKey && seenNames.has(canonicalKey)) continue;
        push(canonicalName, canonicalName, label, systemSectionCategory);
        continue;
      }

      push(f.id, name, label, schemaFieldsCategory);
    }
  }

  return options;
}
