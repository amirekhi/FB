import type { BadgeItem } from '@/gradian-ui/form-builder/form-elements/utils/badge-viewer';
import { replaceDynamicContext } from '@/gradian-ui/form-builder/utils/dynamic-context-replacer';
import { sanitizeBadgeHref } from './badge-href-sanitize.util';
import { EXTERNAL_NODES_SCHEMA_ID } from './external-nodes-table.util';

export { sanitizeBadgeHref } from './badge-href-sanitize.util';

type PickerLikeField = {
  name?: string;
  targetSchema?: string;
  sourceUrl?: string;
  referenceEntityId?: string;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return value != null && typeof value === 'object' && !Array.isArray(value);
}

/** Lookup-backed pickers store relations as external_nodes, not lookups records. */
export function isLookupBackedPickerField(field: PickerLikeField | null | undefined): boolean {
  if (!field) return false;
  if (field.targetSchema === 'lookups') return true;
  const sourceUrl = field.sourceUrl;
  if (typeof sourceUrl === 'string') {
    if (sourceUrl.startsWith('lookup-options:')) return true;
    if (sourceUrl.includes('/api/lookups/options/')) return true;
  }
  return false;
}

function matchesPickerRowCandidate(
  rowItem: Record<string, unknown>,
  candidateId: string,
): boolean {
  const keys = ['id', 'businessId', 'externalNodeId'] as const;
  return keys.some((key) => {
    const value = rowItem[key];
    return value != null && String(value) === String(candidateId);
  });
}

function findMatchingPickerRowItem(
  row: Record<string, unknown> | null | undefined,
  fieldName: string | undefined,
  candidateId: string,
): Record<string, unknown> | undefined {
  if (!row || !fieldName) return undefined;
  const fieldValue = row[fieldName];
  if (Array.isArray(fieldValue)) {
    return fieldValue.find(
      (val) => isRecord(val) && matchesPickerRowCandidate(val, candidateId),
    );
  }
  if (isRecord(fieldValue) && matchesPickerRowCandidate(fieldValue, candidateId)) {
    return fieldValue;
  }
  return undefined;
}

function readStringProp(source: unknown, key: string): string | undefined {
  if (!isRecord(source)) return undefined;
  const value = source[key];
  if (value == null) return undefined;
  const trimmed = String(value).trim();
  return trimmed || undefined;
}

/** Prefer an option/item deep-link when present (opens instead of external_nodes). */
export function resolveBadgeItemUrl(params: {
  item: BadgeItem;
  row?: Record<string, unknown> | null;
  fieldName?: string;
  candidateId?: string;
}): string | null {
  const { item, row, fieldName } = params;
  const candidateId =
    params.candidateId?.trim() ||
    item.normalized?.id?.trim() ||
    item.id?.trim() ||
    '';

  const fromItem =
    readStringProp(item.normalized, 'url') ||
    readStringProp(item.original, 'url') ||
    readStringProp(item, 'url');
  if (fromItem) return sanitizeBadgeHref(fromItem);

  if (candidateId) {
    const rowItem = findMatchingPickerRowItem(row, fieldName, candidateId);
    const fromRow = readStringProp(rowItem, 'url');
    if (fromRow) return sanitizeBadgeHref(fromRow);
  }

  return null;
}

function isAbsoluteOrAppUrl(url: string): boolean {
  return (
    /^https?:\/\//i.test(url) ||
    url.startsWith('//') ||
    url.startsWith('/') ||
    /^mailto:/i.test(url) ||
    /^tel:/i.test(url)
  );
}

/** Resolve a deep-link from a picker/select option-like object (`url` attribute). */
export function resolveOptionItemUrl(source: unknown): string | null {
  if (!isRecord(source)) return null;
  const fromUrl = readStringProp(source, 'url');
  if (!fromUrl) return null;
  const sanitized = sanitizeBadgeHref(fromUrl);
  if (sanitized && isAbsoluteOrAppUrl(sanitized)) return sanitized;
  return null;
}

/** Open option `url` in a new tab when present. Returns true if navigation happened. */
export function openOptionItemUrl(source: unknown): boolean {
  const url = resolveOptionItemUrl(source);
  if (!url || typeof window === 'undefined') return false;
  const isExternal =
    /^https?:\/\//i.test(url) ||
    url.startsWith('//') ||
    /^mailto:/i.test(url) ||
    /^tel:/i.test(url);
  window.open(url, isExternal ? '_blank' : '_self', isExternal ? 'noopener,noreferrer' : undefined);
  return true;
}

export function resolveExternalNodePageEntityId(params: {
  item: BadgeItem;
  row?: Record<string, unknown> | null;
  fieldName?: string;
  candidateId: string;
}): string {
  const fromItem =
    readStringProp(params.item.original, 'externalNodeId') ||
    readStringProp(params.item, 'externalNodeId') ||
    readStringProp(params.item.normalized, 'externalNodeId');
  if (fromItem) return fromItem;

  const rowItem = findMatchingPickerRowItem(params.row, params.fieldName, params.candidateId);
  const fromRow = readStringProp(rowItem, 'externalNodeId');
  if (fromRow) return fromRow;

  return params.candidateId;
}

export function resolveBadgeTargetSchema(params: {
  field?: PickerLikeField | null;
  row?: Record<string, unknown> | null;
  item: BadgeItem;
  candidateId: string;
}): string | undefined {
  const { field, row, item, candidateId } = params;

  let targetSchema =
    readStringProp(findMatchingPickerRowItem(row, field?.name, candidateId), 'targetSchema') ||
    readStringProp(item.normalized, 'targetSchema') ||
    readStringProp(item.original, 'targetSchema') ||
    readStringProp(item, 'targetSchema');

  if (!targetSchema) {
    const rawTargetSchema = field?.targetSchema;
    if (!rawTargetSchema) return undefined;
    targetSchema = replaceDynamicContext(rawTargetSchema, { formData: row ?? {} });
    if (targetSchema.includes('{{') && targetSchema.includes('}}')) {
      return undefined;
    }
  }

  const trimmed = targetSchema.trim();
  if (!trimmed) return undefined;

  if (trimmed === 'lookups' && isLookupBackedPickerField(field)) {
    return EXTERNAL_NODES_SCHEMA_ID;
  }

  return trimmed;
}

export function resolveBadgeEntityPageUrl(params: {
  field?: PickerLikeField | null;
  row?: Record<string, unknown> | null;
  item: BadgeItem;
  candidateId?: string;
}): string | null {
  const candidateId =
    params.candidateId?.trim() ||
    params.item.normalized?.id?.trim() ||
    params.item.id?.trim();

  const itemUrl = resolveBadgeItemUrl({
    item: params.item,
    row: params.row,
    fieldName: params.field?.name,
    candidateId,
  });
  if (itemUrl && isAbsoluteOrAppUrl(itemUrl)) {
    return itemUrl;
  }

  if (!candidateId) return null;

  const targetSchema = resolveBadgeTargetSchema({
    field: params.field,
    row: params.row,
    item: params.item,
    candidateId,
  });
  if (!targetSchema) return null;

  const entityId =
    targetSchema === EXTERNAL_NODES_SCHEMA_ID
      ? resolveExternalNodePageEntityId({
          item: params.item,
          row: params.row,
          fieldName: params.field?.name,
          candidateId,
        })
      : candidateId;

  return sanitizeBadgeHref(
    `/page/${targetSchema}/${encodeURIComponent(entityId)}?showBack=true`,
  );
}

export function openBadgeEntityPage(params: {
  field?: PickerLikeField | null;
  row?: Record<string, unknown> | null;
  item: BadgeItem;
  candidateId?: string;
}): void {
  const url = resolveBadgeEntityPageUrl(params);
  if (!url) return;
  if (typeof window !== 'undefined') {
    const isExternal =
      /^https?:\/\//i.test(url) || url.startsWith('//') || /^mailto:/i.test(url) || /^tel:/i.test(url);
    window.open(url, isExternal ? '_blank' : '_self', isExternal ? 'noopener,noreferrer' : undefined);
  }
}
