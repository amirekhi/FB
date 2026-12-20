import type { QuickAction } from '@/gradian-ui/schema-manager/types/form-schema';

function normalizeTargetPath(targetUrl?: string): string {
  if (!targetUrl) return '';
  return targetUrl.split('?')[0].replace(/\/+$/, '');
}

/** Schema-builder shortcut — not useful on `/page/[schema-id]` entity lists. */
export function isSchemaBuilderBackButton(action: Pick<QuickAction, 'id' | 'targetUrl'>): boolean {
  if (action.id === 'go-to-schemas') return true;
  return normalizeTargetPath(action.targetUrl) === '/builder/schemas';
}

export function visibleListPageCustomButtons(buttons: QuickAction[] | undefined): QuickAction[] {
  if (!Array.isArray(buttons) || buttons.length === 0) return [];
  return buttons.filter((action) => !isSchemaBuilderBackButton(action));
}
