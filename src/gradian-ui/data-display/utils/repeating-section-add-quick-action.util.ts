import { ensureCmrChangeAssessmentQuickAction } from '@/domains/eqms/utils/cmr-change-assessment-quick-action.util';
import { replaceDynamicContext } from '@/gradian-ui/form-builder/utils/dynamic-context-replacer';
import type { FormSchema, QuickAction } from '@/gradian-ui/schema-manager/types/form-schema';
import { navigateToResolvedUrl } from './resolve-quick-action-url.util';

export const REPEATING_SECTION_ADD_BUTTON_TYPE = 'repeatingSectionAddButton' as const;

export function isRepeatingSectionAddQuickAction(action: QuickAction | null | undefined): boolean {
  return action?.buttonType === REPEATING_SECTION_ADD_BUTTON_TYPE;
}

/**
 * Resolve the quick action that should drive a repeating section's Add button.
 * Applies CMR injection so tenant schemas without the metadata entry still bind.
 */
export function findRepeatingSectionAddQuickAction(
  schemaId: string | undefined,
  sectionId: string | undefined,
  quickActions: QuickAction[] | null | undefined,
): QuickAction | undefined {
  const sid = String(sectionId ?? '').trim();
  if (!sid) return undefined;
  const withCmr = ensureCmrChangeAssessmentQuickAction(schemaId, quickActions);
  return withCmr.find(
    (action) =>
      isRepeatingSectionAddQuickAction(action) &&
      String(action.repeatingSectionId ?? '').trim() === sid,
  );
}

/**
 * Quick action that also redirects row Edit of a repeating section to a URL
 * (`repeatingSectionEditUrl`) instead of the regular edit form.
 */
export function findRepeatingSectionEditQuickAction(
  schemaId: string | undefined,
  sectionId: string | undefined,
  quickActions: QuickAction[] | null | undefined,
): QuickAction | undefined {
  const action = findRepeatingSectionAddQuickAction(schemaId, sectionId, quickActions);
  return String(action?.repeatingSectionEditUrl ?? '').trim() ? action : undefined;
}

/**
 * Resolve the row-edit URL. `{{referenceData.*}}` is the edited row, `{{formData.*}}` the parent record.
 */
export function resolveRepeatingSectionEditUrl(
  action: QuickAction,
  schema: FormSchema | null | undefined,
  parentData: Record<string, unknown> | null | undefined,
  rowData: Record<string, unknown> | null | undefined,
): string | null {
  const template = String(action.repeatingSectionEditUrl ?? '').trim();
  const rowId = (rowData as { id?: unknown } | null | undefined)?.id;
  if (!template || rowId == null || String(rowId).trim() === '') return null;
  return replaceDynamicContext(template, {
    formSchema: schema as FormSchema,
    formData: parentData,
    referenceData: rowData,
  });
}

/**
 * Open the row-edit URL (must run in the click stack for window.open).
 * Returns true when handled, so callers can skip the regular edit form.
 */
export function executeRepeatingSectionEditUrl(
  action: QuickAction | null | undefined,
  schema: FormSchema | null | undefined,
  parentData: Record<string, unknown> | null | undefined,
  rowData: Record<string, unknown> | null | undefined,
  options?: { routerPush?: (url: string) => void },
): boolean {
  if (!action) return false;
  const url = resolveRepeatingSectionEditUrl(action, schema, parentData, rowData);
  if (!url) return false;
  const openNewTab = action.openInNewTab === true;
  navigateToResolvedUrl(url, {
    openNewTab,
    routerPush: options?.routerPush,
    markCloseOnSave: openNewTab,
  });
  return true;
}

/** Detail sidebar / form menus: hide actions owned by a repeating-section Add button. */
export function filterOutRepeatingSectionAddQuickActions(
  quickActions: QuickAction[] | null | undefined,
): QuickAction[] {
  if (!quickActions?.length) return [];
  return quickActions.filter((action) => !isRepeatingSectionAddQuickAction(action));
}
