/**
 * Pure helper: whether the Genora data proxy should send x-data-scope-as-user-id.
 * Redis-backed view-as subject only (never client-forged).
 */
export function resolveViewAsDataScopeAsUserId(effective: {
  isViewAsActive: boolean;
  subjectUserId?: string | null;
}): string | null {
  if (!effective.isViewAsActive) return null;
  const subject =
    typeof effective.subjectUserId === 'string'
      ? effective.subjectUserId.trim()
      : '';
  return subject || null;
}
