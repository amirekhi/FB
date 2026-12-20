import type { FormSchema } from '@/gradian-ui/schema-manager/types/form-schema';
import type { HierarchyActionsMenuProps } from '@/gradian-ui/data-display/hierarchy/HierarchyActionsMenu';
import { getDiscussionCount } from '@/gradian-ui/data-display/utils';
import { getEntityPrintUrl } from '@/gradian-ui/printout/printout-schema/utils/get-schema-print-url';
import type { EntityGraphAnalysisMenuProps } from '@/gradian-ui/data-display/graph-navigator';
import { resolveLocalizedField } from '@/gradian-ui/shared/utils/localization';
import { getDefaultLanguage } from '@/gradian-ui/shared/utils/translation-utils';
import { getSchemaTranslatedPluralName } from '@/gradian-ui/schema-manager/utils/schema-utils';
import { normalizeBookmarkFullUrl } from '@/domains/bookmarks/utils/normalize-bookmark-full-url.util';
import { canMutateSharedSchemaRecord } from '@/gradian-ui/shared/utils/record-ownership.util';
import { schemaUiCapabilities } from '@/gradian-ui/shared/utils/schema-access-mappings.util';
import { isEntityDirectEditBlockedByCrudSource } from '@/gradian-ui/schema-manager/utils/crud-source-schema.util';

export interface BuildEntityRowMenuPropsOptions {
  stopPropagation?: boolean;
  outOfEllipsis?: HierarchyActionsMenuProps['outOfEllipsis'];
  minimalButtons?: boolean;
  showBig?: boolean;
  viewHref?: string;
  onView?: () => void;
  onEdit?: () => void;
  /** Process-flow admin bypass edit (ellipsis only). */
  onEditAdmin?: () => void;
  editAdminLabel?: string;
  onDelete?: () => void;
  onDiscussions?: () => void;
  onAuditTrail?: () => void;
  discussionCount?: number;
  includePrint?: boolean;
  graphAnalysis?: EntityGraphAnalysisMenuProps;
  onWhiteboards?: () => void;
  /** Effective user id (view-as subject when active). */
  currentUserId?: string | null;
  /** System admin / elevated bypass for creator-only shared schemas. */
  bypassCreatorOwnership?: boolean;
  /** Opens per-record security dialog when schema.allowRowLevelSecurity. */
  onRecordSecurity?: () => void;
  recordSecurityLabel?: string;
}

/**
 * Shared menu props for table rows, list/grid cards, dialogs, and form headers.
 * Keeps Print, View href, and discussion count consistent across surfaces.
 * For visibleToAllUsers schemas, edit/delete are omitted unless the user created the row
 * (or bypassCreatorOwnership is set).
 */
export function buildEntityRowMenuProps(
  schema: FormSchema | undefined,
  entity: Record<string, unknown> | null | undefined,
  options: BuildEntityRowMenuPropsOptions = {},
): Omit<HierarchyActionsMenuProps, 'ellipsisQuickActions' | 'onEllipsisQuickAction'> {
  const entityId = entity?.id;
  const hasEntityId = entityId != null && String(entityId) !== '';
  const schemaId = schema?.id;

  const defaultViewHref =
    schemaId && hasEntityId
      ? `/page/${schemaId}/${encodeURIComponent(String(entityId))}`
      : undefined;

  const printHref =
    options.includePrint !== false && schema && schemaId && hasEntityId
      ? getEntityPrintUrl(schema, String(entityId))
      : undefined;

  const discussionCount =
    options.discussionCount ??
    (entity?.engagementCounts ? getDiscussionCount(entity.engagementCounts) : undefined);

  const viewHref = options.viewHref ?? defaultViewHref;
  const normalizedViewHref = viewHref ? normalizeBookmarkFullUrl(viewHref) : undefined;
  const defaultLang = getDefaultLanguage();
  const entityLabel =
    resolveLocalizedField(
      entity?.name as Parameters<typeof resolveLocalizedField>[0],
      'en',
      defaultLang,
    ) ||
    resolveLocalizedField(
      entity?.title as Parameters<typeof resolveLocalizedField>[0],
      'en',
      defaultLang,
    ) ||
    String(entityId);
  const schemaLabel = schema ? getSchemaTranslatedPluralName(schema, 'en', defaultLang) : schemaId;
  const bookmarkHref = normalizedViewHref;
  const bookmarkLabel =
    schemaLabel && entityLabel ? `${schemaLabel} / ${entityLabel}` : entityLabel || schemaLabel;

  const ui = schemaUiCapabilities(schema);
  const canMutate = canMutateSharedSchemaRecord({
    schema,
    record: entity,
    userId: options.currentUserId,
    bypassCreatorOwnership: options.bypassCreatorOwnership,
  });
  // Standalone delete stays locked for stamped/schema-level CRUD children.
  // Edit is allowed: FormModal sends x-gradian-crud-source-* headers and
  // becomes read-only when the parent schema is not editable.
  const blockedByCrudSource = isEntityDirectEditBlockedByCrudSource(schema, entity);

  return {
    stopPropagation: options.stopPropagation ?? true,
    outOfEllipsis: options.outOfEllipsis ?? ['view', 'edit'],
    minimalButtons: options.minimalButtons,
    showBig: options.showBig,
    permissions: schema?.permissions,
    viewHref: normalizedViewHref ?? viewHref,
    printHref,
    onView: options.onView,
    onEdit: canMutate && ui.canUpdate ? options.onEdit : undefined,
    onEditAdmin: options.onEditAdmin,
    editAdminLabel: options.editAdminLabel,
    onDelete:
      canMutate && ui.canDelete && !blockedByCrudSource ? options.onDelete : undefined,
    onDiscussions: options.onDiscussions,
    onAuditTrail: options.onAuditTrail,
    discussionCount,
    bookmarkHref: bookmarkHref && hasEntityId ? bookmarkHref : undefined,
    bookmarkKey: bookmarkHref && hasEntityId ? 'record' : undefined,
    bookmarkLabel: bookmarkHref && hasEntityId ? bookmarkLabel : undefined,
    bookmarkMetadata:
      bookmarkHref && hasEntityId
        ? {
            schemaId: schemaId ? String(schemaId) : undefined,
            instanceId: hasEntityId ? String(entityId) : undefined,
            icon: schema?.icon,
          }
        : undefined,
    ...options.graphAnalysis,
    onWhiteboards: options.onWhiteboards,
    onRecordSecurity: options.onRecordSecurity,
    recordSecurityLabel: options.recordSecurityLabel,
  };
}
