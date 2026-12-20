import type { FormField, FormSchema, QuickAction } from '@/gradian-ui/schema-manager/types/form-schema';
import { DEFAULT_FIELD_MORE_INFO_ICON } from '@/gradian-ui/schema-manager/utils/field-data-source-utils';
import { hasNonEmptyFieldValue } from '@/gradian-ui/form-builder/utils/resolve-field-more-info-url';

export const FIELD_MORE_INFO_ACTION_ID_PREFIX = 'field-more-info:';

export type FieldMoreInfoActionSource = {
  field: FormField;
  moreInfo: NonNullable<FormField['moreInfo']>;
  fieldValue: unknown;
};

function resolveFieldValue(
  data: Record<string, unknown> | null | undefined,
  field: FormField,
): unknown {
  if (!data || typeof data !== 'object') return undefined;
  if (field.name && field.name in data) return data[field.name];
  if (field.id && field.id in data) return data[field.id];
  return undefined;
}

/** Fields with moreInfo whose current record value is non-empty. */
export function collectFieldMoreInfoActions(
  schema: FormSchema | null | undefined,
  data: Record<string, unknown> | null | undefined,
): FieldMoreInfoActionSource[] {
  const fields = schema?.fields;
  if (!Array.isArray(fields) || fields.length === 0) return [];

  const out: FieldMoreInfoActionSource[] = [];
  for (const field of fields) {
    if (!field || field.inactive === true) continue;
    const moreInfo = field.moreInfo;
    const url = typeof moreInfo?.url === 'string' ? moreInfo.url.trim() : '';
    if (!moreInfo || !url) continue;
    const fieldValue = resolveFieldValue(data, field);
    if (!hasNonEmptyFieldValue(fieldValue)) continue;
    out.push({ field, moreInfo, fieldValue });
  }
  return out;
}

export function isFieldMoreInfoQuickActionId(id: string | undefined | null): boolean {
  return typeof id === 'string' && id.startsWith(FIELD_MORE_INFO_ACTION_ID_PREFIX);
}

/** Synthetic ellipsis quick actions for schema field moreInfo (label + icon). */
export function fieldMoreInfoActionsToQuickActions(
  sources: FieldMoreInfoActionSource[],
): QuickAction[] {
  return sources.map(({ field, moreInfo }) => ({
    id: `${FIELD_MORE_INFO_ACTION_ID_PREFIX}${field.id}`,
    label: moreInfo.label ?? field.label ?? field.name ?? field.id,
    icon: moreInfo.icon?.trim() || DEFAULT_FIELD_MORE_INFO_ICON,
    action: 'openUrl',
    targetUrl: moreInfo.url,
    // Stay in ellipsis (not surface icon row).
    buttonType: 'none',
  }));
}

export function findFieldMoreInfoSourceByActionId(
  sources: FieldMoreInfoActionSource[],
  actionId: string,
): FieldMoreInfoActionSource | undefined {
  if (!isFieldMoreInfoQuickActionId(actionId)) return undefined;
  const fieldId = actionId.slice(FIELD_MORE_INFO_ACTION_ID_PREFIX.length);
  return sources.find((s) => s.field.id === fieldId);
}
