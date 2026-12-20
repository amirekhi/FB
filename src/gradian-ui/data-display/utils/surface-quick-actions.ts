import { ensureCmrChangeAssessmentQuickAction } from '@/domains/eqms/utils/cmr-change-assessment-quick-action.util';
import type { QuickAction } from '@/gradian-ui/schema-manager/types/form-schema';
import { isRepeatingSectionAddQuickAction } from './repeating-section-add-quick-action.util';

function isRenderableQuickAction(action: QuickAction): boolean {
  return action.componentType !== 'ai-agent-response';
}

/**
 * Hide Publish to Flow once a process-version is published (server also rejects re-publish).
 * Fork remains available so users can create a draft from the published row.
 */
export function filterProcessVersionLifecycleQuickActions(
  quickActions: QuickAction[] | null | undefined,
  data: Record<string, unknown> | null | undefined,
): QuickAction[] {
  if (!quickActions?.length) return [];
  const isPublished = data?.isPublished === true;
  return quickActions.filter((action) => {
    if (action.id === 'publish-process-version' && isPublished) {
      return false;
    }
    return true;
  });
}

/** Inline row/card icon buttons (explicit surface button types). */
export function getSurfaceQuickActions(
  quickActions?: QuickAction[] | null,
  data?: Record<string, unknown> | null,
  schemaId?: string,
): QuickAction[] {
  const withCmr = ensureCmrChangeAssessmentQuickAction(schemaId, quickActions);
  const actions = filterProcessVersionLifecycleQuickActions(withCmr, data);
  return actions.filter(
    (a) =>
      isRenderableQuickAction(a) &&
      (a.buttonType === 'iconOnly' || a.buttonType === 'iconAndLabel'),
  );
}

/** Schema quick actions shown inside the row/card ellipsis overflow menu. */
export function getEllipsisQuickActions(
  quickActions?: QuickAction[] | null,
  data?: Record<string, unknown> | null,
  schemaId?: string,
): QuickAction[] {
  const withCmr = ensureCmrChangeAssessmentQuickAction(schemaId, quickActions);
  const actions = filterProcessVersionLifecycleQuickActions(withCmr, data);
  return actions.filter(
    (a) =>
      isRenderableQuickAction(a) &&
      !isRepeatingSectionAddQuickAction(a) &&
      a.buttonType !== 'iconOnly' &&
      a.buttonType !== 'iconAndLabel',
  );
}

/**
 * Detail sidebar / form ⋮ menus: all renderable quick actions except those that
 * only drive a repeating-section Add button.
 */
export function getDisplayQuickActions(
  quickActions?: QuickAction[] | null,
  data?: Record<string, unknown> | null,
  schemaId?: string,
): QuickAction[] {
  const withCmr = ensureCmrChangeAssessmentQuickAction(schemaId, quickActions);
  const actions = filterProcessVersionLifecycleQuickActions(withCmr, data);
  return actions.filter(
    (a) => isRenderableQuickAction(a) && !isRepeatingSectionAddQuickAction(a),
  );
}
