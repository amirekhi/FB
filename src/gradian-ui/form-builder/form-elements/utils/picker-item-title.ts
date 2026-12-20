import type { FormSchema } from '@/gradian-ui/schema-manager/types/form-schema';
import { getPrimaryDisplayString } from '@/gradian-ui/data-display/utils/value-display';
import { resolveEntityFieldRawValue } from '@/gradian-ui/shared/utils/json-utils';
import { getSingleValueByRole, getValueByRole } from './field-resolver';

/** Reject coerced garbage from historical String(object) paths. */
function isUsableDisplayText(text: string | null | undefined): boolean {
  if (text == null) return false;
  const trimmed = text.trim();
  return trimmed !== '' && trimmed !== '[object Object]';
}

/** Display string for prefer-code checks — never String(object). */
function displayTextForTitle(raw: unknown): string {
  if (raw == null) return '';
  if (typeof raw === 'string' || typeof raw === 'number' || typeof raw === 'boolean') {
    const text = String(raw).trim();
    return isUsableDisplayText(text) ? text : '';
  }
  const primary = getPrimaryDisplayString(raw);
  return isUsableDisplayText(primary) ? String(primary).trim() : '';
}

/**
 * True when the row has a human-readable label (incl. Genora `label_en` / `label_fa`).
 * When `schema` is provided, also accept schema title/code roles (e.g. equipments
 * `equipmentTitle` / `equipmentCode`) so hierarchy pickers do not prune valid leaves.
 */
export function pickerEntityHasDisplayLabel(
  item: unknown,
  schema?: FormSchema | null,
): boolean {
  if (!item || typeof item !== 'object' || Array.isArray(item)) return false;
  const row = item as Record<string, unknown>;
  if (row.inactive === true || row.deleted === true) return false;
  const idStr = row.id != null ? String(row.id).trim() : '';

  const isDisplayableText = (text: string): boolean => {
    if (!isUsableDisplayText(text)) return false;
    if (idStr && text === idStr) return false;
    if (/^Item\s+\d+$/i.test(text)) return false;
    return true;
  };

  if (schema?.fields?.length) {
    const fromSchema = displayTextForTitle(resolvePickerItemRawTitleChain(schema, row, ''));
    if (isDisplayableText(fromSchema)) return true;
  }

  const raw =
    resolveEntityFieldRawValue(row, 'label') ??
    resolveEntityFieldRawValue(row, 'title') ??
    row.name ??
    row.singular_name ??
    row.equipmentTitle ??
    row.equipmentCode;
  const text =
    getPrimaryDisplayString(raw) ??
    (typeof raw === 'string' || typeof raw === 'number' ? String(raw).trim() : '');
  return isDisplayableText(text);
}

/**
 * Primary label for pickers/hierarchy/cards: prefer `code` when the resolved headline is empty,
 * "Unknown", or the entity id (whether or not the schema defines a title role).
 *
 * Returns raw MultilingualText / translation arrays when possible so callers can run
 * {@link resolveDisplayLabel}. Skips role values that were already coerced to "[object Object]".
 */
export function resolvePickerItemRawTitleChain(
  schema: FormSchema | null | undefined,
  item: any,
  fallback: string
): unknown {
  if (!item) return fallback;
  if (!schema?.fields?.length) {
    return (
      resolveEntityFieldRawValue(item, 'label') ??
      resolveEntityFieldRawValue(item, 'title') ??
      item.name ??
      item.singular_name ??
      fallback
    );
  }

  const fromRoleRaw = getValueByRole(schema, item, 'title');
  // getValueByRole may historically return String(MultilingualText) → "[object Object]"
  const fromRole = isUsableDisplayText(fromRoleRaw) ? fromRoleRaw : '';

  let chain: unknown =
    fromRole ||
    resolveEntityFieldRawValue(item, 'label') ||
    resolveEntityFieldRawValue(item, 'title') ||
    item.name ||
    item.singular_name ||
    fallback;

  const codeVal = getSingleValueByRole(schema, item, 'code');
  const codeStr = displayTextForTitle(codeVal);
  if (codeStr) {
    const idStr = item.id != null ? String(item.id).trim() : '';
    const display = displayTextForTitle(chain);
    const preferCode =
      !display ||
      display === 'Unknown' ||
      (idStr.length > 0 && display === idStr);
    if (preferCode) {
      chain = codeStr;
    }
  }

  return chain;
}
