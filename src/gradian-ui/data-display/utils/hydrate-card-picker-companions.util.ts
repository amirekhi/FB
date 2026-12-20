import type { FormSchema } from '@/gradian-ui/schema-manager/types/form-schema';
import { apiRequest } from '@/gradian-ui/shared/utils/api';
import { normalizeOptionArray, normalizeOptionId } from '@/gradian-ui/form-builder/form-elements/utils/option-normalizer';
import { isPickerLikeRoleComponent } from '@/gradian-ui/form-builder/form-elements/utils/role-field-display';
import { getPrimaryDisplayString } from '@/gradian-ui/data-display/utils/value-display';

function pickerEntryId(entry: unknown): string | undefined {
  if (entry == null) return undefined;
  if (typeof entry === 'string' || typeof entry === 'number') {
    const id = String(entry).trim();
    return id || undefined;
  }
  if (typeof entry !== 'object' || Array.isArray(entry)) return undefined;
  return normalizeOptionId(entry as Record<string, unknown>);
}

/**
 * For card/dialog display: fetch missing picker labels into `_{field}_resolved`
 * companions so subtitle/description role lines show names instead of raw ids.
 */
export async function hydrateCardPickerCompanions(
  schema: FormSchema | null | undefined,
  data: Record<string, unknown> | null | undefined,
  roleFilter: string[] = ['subtitle'],
): Promise<Record<string, unknown> | null> {
  if (!schema?.fields?.length || !data || typeof data !== 'object') {
    return data ?? null;
  }

  const roleSet = new Set(roleFilter);
  const pickerFields = schema.fields.filter(
    (field: any) =>
      roleSet.has(String(field?.role || '')) &&
      isPickerLikeRoleComponent(field?.component) &&
      typeof field?.targetSchema === 'string' &&
      field.targetSchema.trim() !== '' &&
      typeof field?.name === 'string' &&
      field.name.trim() !== '',
  );

  if (pickerFields.length === 0) return data;

  const next: Record<string, unknown> = { ...data };
  let changed = false;

  for (const field of pickerFields) {
    const fieldName = String(field.name);
    const targetSchema = String(field.targetSchema).trim();
    const raw = next[fieldName];
    let options = normalizeOptionArray(raw);
    if (options.length === 0 && (typeof raw === 'string' || typeof raw === 'number')) {
      options = [{ id: String(raw) }];
    }
    if (options.length === 0) continue;

    const existingCompanion = next[`_${fieldName}_resolved`];
    const companionList: Record<string, unknown>[] = Array.isArray(existingCompanion)
      ? existingCompanion.filter(
          (item): item is Record<string, unknown> =>
            Boolean(item) && typeof item === 'object' && !Array.isArray(item),
        )
      : existingCompanion && typeof existingCompanion === 'object'
        ? [existingCompanion as Record<string, unknown>]
        : [];

    const resolvedById = new Map<string, Record<string, unknown>>();
    for (const item of companionList) {
      const id = item.id != null ? String(item.id).trim() : '';
      if (id) resolvedById.set(id, item);
    }

    for (const opt of options) {
      const id = pickerEntryId(opt) || normalizeOptionId(opt);
      // Always resolve from target when companion is missing (labels on the row can be stale/wrong).
      if (!id || resolvedById.has(id)) continue;

      try {
        const resolvedResponse = await apiRequest<Record<string, unknown>>(
          `/api/data/${encodeURIComponent(targetSchema)}/${encodeURIComponent(id)}`,
          { callerName: 'hydrateCardPickerCompanions' },
        );
        if (!resolvedResponse.success || !resolvedResponse.data) continue;
        const resolvedEntity = resolvedResponse.data;
        const resolvedLabel =
          getPrimaryDisplayString(resolvedEntity.name) ||
          getPrimaryDisplayString(resolvedEntity.title) ||
          getPrimaryDisplayString(resolvedEntity.label) ||
          getPrimaryDisplayString(resolvedEntity.singular_name) ||
          id;

        resolvedById.set(id, {
          ...resolvedEntity,
          id,
          _resolvedLabel: resolvedLabel,
          label: resolvedLabel,
        });
        changed = true;
      } catch {
        // Keep raw id if lookup fails.
      }
    }

    if (resolvedById.size > 0) {
      const resolvedArr = Array.from(resolvedById.values());
      next[`_${fieldName}_resolved`] = resolvedArr.length === 1 ? resolvedArr[0] : resolvedArr;

      // Also stamp labels onto the stored picker values so display helpers see them.
      next[fieldName] = options.map((opt) => {
        const id = normalizeOptionId(opt);
        const match = id ? resolvedById.get(id) : undefined;
        if (!match) return opt;
        return {
          ...(typeof opt === 'object' && opt && !Array.isArray(opt) ? opt : { id }),
          id,
          label: match._resolvedLabel ?? match.label ?? match.name,
          name: match.name ?? match.label,
          icon: match.icon,
        };
      });
      changed = true;
    }
  }

  return changed ? next : data;
}
