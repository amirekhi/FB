// Dynamic Card Dialog Component — bottom drawer (prompt-viewer style)

'use client';

import React from 'react';
import { motion } from 'framer-motion';
import {
  resolveInheritedElevatedStack,
  useDialogElevatedHost,
  useDialogStackSize,
} from '@/components/ui/dialog';
import { DrawerDialog } from './DrawerDialog';
import { DynamicCardRenderer } from './DynamicCardRenderer';
import { FormSchema } from '@/gradian-ui/schema-manager/types/form-schema';
import { cn } from '../../shared/utils';
import { EntityRecordCodeLink } from './EntityRecordCodeLink';
import {
  resolveEntityCodeDisplayValue,
  resolveEntityRecordPageHref,
} from '../utils/entity-code-display.util';
import { useLanguageStore } from '@/stores/language.store';
import { getT, getDefaultLanguage } from '@/gradian-ui/shared/utils/translation-utils';
import { TRANSLATION_KEYS } from '@/gradian-ui/shared/translations';
import { ProcessFlowInstanceContext } from '@/gradian-ui/process-flow-admin/components/ProcessFlowInstanceContext';
import { ProcessFlowRecordActions } from '@/gradian-ui/process-flow-admin/components/ProcessFlowRecordActions';
import { useIsProcessFlowEligible } from '@/domains/process-flow/hooks/useProcessFlowEligibility';
import { useProcessFlowRecordEditAccess } from '@/gradian-ui/process-flow-admin/hooks/use-process-flow-record-edit-access';
import { useProcessFlowStepDetailDrawer } from '@/gradian-ui/process-flow-admin/hooks/use-process-flow-step-detail-drawer';
import { useUserStore } from '@/stores/user.store';
import { useSharedSchemaRecordMutationAccess } from '@/gradian-ui/shared/hooks/use-shared-schema-record-mutation-access';
import { resolveProcessFlowStepsContext } from '../utils/resolve-process-flow-steps-context.util';
import { gradianText } from '@/gradian-ui/layout/intro/gradian-tokens';
import { EntityRowActionsCell } from '@/gradian-ui/data-display/components/EntityRowActionsCell';
import { buildEntityRowMenuProps } from '@/gradian-ui/data-display/utils/build-entity-row-menu-props';
import {
  hasEntityGraphAnalysisMenuItem,
  useEntityGraphAnalysisMenuProps,
} from '@/gradian-ui/data-display/graph-navigator';

export interface DynamicCardDialogProps {
  /**
   * Whether the drawer is open
   */
  isOpen: boolean;

  /**
   * Callback to close the drawer
   */
  onClose: () => void;

  /**
   * Schema for the card
   */
  schema: FormSchema;

  /**
   * Data for the card
   */
  data: any;

  /**
   * Title for the drawer (when not provided, uses translated "Details")
   */
  title?: string;

  /**
   * CSS class name merged onto the drawer panel
   */
  className?: string;

  /**
   * Callback when view button is clicked (navigates to detail page)
   */
  onView?: (data: any) => void;

  /**
   * Callback when view detail button is clicked (navigates to detail page)
   */
  onViewDetail?: (data: any) => void;

  /**
   * Callback when edit button is clicked
   */
  onEdit?: (data: any) => void;

  /**
   * Process-flow admin: open editable form bypassing assignee lock.
   */
  onEditAdmin?: (data: any) => void;

  /**
   * Callback when delete button is clicked
   */
  onDelete?: (data: any) => void;

  /**
   * Callback when discussions is opened from the actions menu
   */
  onDiscussions?: (data: any) => void;
  /** Callback when audit trail is opened from the actions menu */
  onAuditTrail?: (data: any) => void;
  /** Callback when graph analysis is opened from the actions menu */
  onOpenGraphAnalysis?: (data: any) => void;
  /** Callback when whiteboards is opened from the actions menu */
  onOpenWhiteboards?: (data: any) => void;
  /** Target schemas for relation-based list calculation labels (list page preload). */
  relationTargetSchemasById?: Record<string, FormSchema | undefined>;
  /**
   * When `false`, stack above an existing modal/drawer (nested openers e.g. mega-calendar).
   * Kept for API compatibility with the previous Dialog `modal` prop.
   */
  radixModal?: boolean;
  /**
   * Explicit elevated stacking when opened as a sibling of an elevated host
   * (host context is unavailable outside that host's React tree).
   * e.g. GroupApproval Modal uses elevatedStack={2} → pass 3 here.
   */
  elevated?: boolean;
  elevatedStack?: 1 | 2 | 3 | 4;
  /** Tailwind classes merged onto the overlay (backdrop blur / dimming). */
  overlayClassName?: string;
  /**
   * When `true`, use a near-full-height bottom drawer.
   * Other values keep the auto-height prompt-viewer sheet.
   */
  fullScreen?: boolean;
}

/**
 * DynamicCardDialog - Entity detail card in a bottom drawer (same shell as prompt viewer).
 */
export const DynamicCardDialog: React.FC<DynamicCardDialogProps> = ({
  isOpen,
  onClose,
  schema,
  data,
  title,
  className,
  onView,
  onViewDetail,
  onEdit,
  onEditAdmin,
  onDelete,
  onDiscussions,
  onAuditTrail,
  onOpenGraphAnalysis,
  onOpenWhiteboards,
  relationTargetSchemasById,
  radixModal = true,
  elevated: elevatedProp,
  elevatedStack: elevatedStackProp,
  overlayClassName,
  fullScreen,
}) => {
  const language = useLanguageStore((s) => s.language) ?? 'en';
  const defaultLang = getDefaultLanguage();
  const dialogStackSize = useDialogStackSize();
  const elevatedHost = useDialogElevatedHost();
  // Default radixModal=true previously forced elevated=false (z-126), so the drawer
  // opened behind FormModal / other elevated hosts. Inherit host+1 when nested.
  // Explicit elevatedStack wins when the card is mounted as a sibling of the host
  // (no DialogElevatedHost context).
  const cardElevation = resolveInheritedElevatedStack({
    elevated:
      elevatedProp ??
      (radixModal === false || elevatedHost?.elevated || dialogStackSize > 0
        ? true
        : undefined),
    elevatedStack: elevatedStackProp,
    host: elevatedHost,
  });
  const labelDetails = getT(TRANSLATION_KEYS.LABEL_DETAILS, language, defaultLang);
  const displayTitle = React.useMemo(() => {
    if (title == null) return labelDetails;
    const s = String(title).trim();
    return s !== '' ? s : labelDetails;
  }, [title, labelDetails]);

  const user = useUserStore((s) => s.user);
  const {
    currentUserId: sharedSchemaCurrentUserId,
    bypassCreatorOwnership: sharedSchemaBypassCreatorOwnership,
  } = useSharedSchemaRecordMutationAccess();
  const processFlowEligible = useIsProcessFlowEligible(schema?.id, schema);
  const processFlowStepsContext = React.useMemo(
    () => resolveProcessFlowStepsContext(schema, data as Record<string, unknown>),
    [schema, data, processFlowEligible],
  );
  const processFlowEnabled =
    processFlowEligible && Boolean(processFlowStepsContext);

  const graphAnalysisMenuProps = useEntityGraphAnalysisMenuProps(
    schema?.id,
    (data as any)?.id,
    onOpenGraphAnalysis ? () => onOpenGraphAnalysis(data) : undefined,
  );
  const hasGraphAnalysisMenu = hasEntityGraphAnalysisMenuItem(graphAnalysisMenuProps);

  const schemaForDialog = React.useMemo(() => {
    const fields = Array.isArray(schema?.fields) ? schema.fields : [];
    const normalize = (v: unknown) =>
      String(v ?? '').toLowerCase().trim().replace(/_/g, '-');
    const filteredFields = fields.filter((f: any) => {
      const c = normalize(f?.component);
      // Hide key-value format fields in dialog detail cards (they're noisy and often duplicated)
      return !(c === 'key-value' || c === 'key-value-input' || c === 'keyvalueinput');
    });
    return filteredFields.length === fields.length ? schema : ({ ...schema, fields: filteredFields } as FormSchema);
  }, [schema]);

  const processFlowAccess = useProcessFlowRecordEditAccess(
    schema,
    processFlowEnabled ? processFlowStepsContext!.schemaId : null,
    processFlowEnabled ? processFlowStepsContext!.instanceId : null,
    user?.id,
    { enabled: processFlowEnabled && isOpen },
  );
  const processFlowContext = processFlowAccess;
  const flowCanEdit = processFlowAccess.canEdit;

  const { openStepDetailForActivity, stepDetailDrawer } = useProcessFlowStepDetailDrawer(
    processFlowEnabled ? processFlowStepsContext!.schemaId : null,
    processFlowEnabled ? processFlowStepsContext!.instanceId : null,
    { enabled: processFlowEnabled && isOpen },
  );

  if (!data) {
    return null;
  }

  const headerTitle = (
    <span
      className={cn(
        'line-clamp-3 block min-w-0 select-text wrap-break-word text-sm font-semibold leading-snug tracking-tight sm:line-clamp-2 sm:text-base',
        gradianText({ role: 'headingLight' }),
        'dark:text-slate-100',
      )}
      dir="auto"
      title={displayTitle}
    >
      {displayTitle}
    </span>
  );

  const recordCode = resolveEntityCodeDisplayValue(schema, data as Record<string, unknown>);
  const recordId = data?.id != null ? String(data.id).trim() : '';
  const showRecordId = Boolean(recordId) && recordId !== recordCode;
  const recordPageHref = resolveEntityRecordPageHref(
    data as Record<string, unknown>,
    schema,
  );
  const headerDescription =
    recordCode || showRecordId ? (
      <span
        className="inline-flex max-w-full min-w-0 flex-wrap items-center gap-x-2 gap-y-1"
        data-test-id="dynamic-card-dialog-record-ids"
      >
        {recordCode ? (
          <EntityRecordCodeLink
            code={recordCode}
            href={recordPageHref}
            size="sm"
            stopPropagation
          />
        ) : null}
        {showRecordId ? (
          <EntityRecordCodeLink
            code={recordId}
            href={recordPageHref}
            size="sm"
            tone="muted"
            stopPropagation
          />
        ) : null}
      </span>
    ) : undefined;

  const headerActions = (
    <motion.div
      className="flex max-w-full flex-wrap items-center justify-end gap-2.5"
      initial={{ opacity: 0, scale: 0.92 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ duration: 0.2 }}
      onClick={(e) => e.stopPropagation()}
      onMouseDown={(e) => e.stopPropagation()}
    >
      {processFlowEnabled && processFlowStepsContext ? (
        <ProcessFlowRecordActions
          schema={schema}
          instanceId={processFlowStepsContext.instanceId}
          currentUserId={user?.id}
          contextData={processFlowContext.contextData}
          contextLoading={processFlowContext.contextLoading}
          contextError={processFlowContext.contextError}
          canSend={processFlowContext.canSend}
          reloadContext={processFlowContext.reloadContext}
          hideStatusBox
          hideSendButton
          hideStepsTrigger
        />
      ) : null}
      {/* Always show HierarchyActionsMenu when the record has an id — ACL
          (schema.permissions + ownership) is applied inside buildEntityRowMenuProps.
          View/Print use default hrefs when parent does not pass handlers. */}
      {recordId ||
      onView ||
      onViewDetail ||
      onEdit ||
      onDelete ||
      onDiscussions ||
      onAuditTrail ||
      hasGraphAnalysisMenu ? (
        <EntityRowActionsCell
          schema={schema}
          data={data}
          inlineActionIconDensity="compact"
          menuProps={{
            ...buildEntityRowMenuProps(schema, data as Record<string, unknown>, {
              minimalButtons: true,
              currentUserId: sharedSchemaCurrentUserId,
              bypassCreatorOwnership: sharedSchemaBypassCreatorOwnership,
              graphAnalysis: graphAnalysisMenuProps,
              onView:
                onViewDetail || onView
                  ? () => (onViewDetail ? onViewDetail(data) : onView?.(data))
                  : undefined,
              onEdit: onEdit ? () => onEdit(data) : undefined,
              onEditAdmin: onEditAdmin ? () => onEditAdmin(data) : undefined,
              onDelete:
                onDelete && (!processFlowEnabled || flowCanEdit)
                  ? () => onDelete(data)
                  : undefined,
              onDiscussions:
                onDiscussions && schema?.id && (data as any)?.id
                  ? () => onDiscussions(data)
                  : undefined,
              onAuditTrail:
                onAuditTrail && schema?.id && (data as any)?.id
                  ? () => onAuditTrail(data)
                  : undefined,
              onWhiteboards: onOpenWhiteboards
                ? () => onOpenWhiteboards(data)
                : undefined,
            }),
          }}
        />
      ) : null}
    </motion.div>
  );

  return (
    <>
      <DrawerDialog
        open={isOpen}
        onOpenChange={(open) => {
          if (!open) onClose();
        }}
        title={headerTitle}
        description={headerDescription}
        headerActions={headerActions}
        stackHeader
        alwaysDrawer
        drawerDirection="bottom"
        drawerHeight="auto"
        drawerFullHeight={fullScreen === true}
        drawerClassName={cn(
          '!mx-auto !w-[min(100%,42rem)] !max-w-2xl',
          className,
        )}
        overlayClassName={cn(
          'bg-black/50 backdrop-blur-md supports-[backdrop-filter]:bg-black/28',
          overlayClassName,
        )}
        bodyClassName="select-text px-4 pb-4 pt-2 text-sm sm:px-5 sm:pb-5 dark:bg-[#14101c]"
        bodyScrollable
        noDragOnContent
        showCloseButton={false}
        elevated={cardElevation.elevated}
        elevatedStack={cardElevation.elevatedStack}
      >
        <div data-test-id="dynamic-card-dialog" className="min-w-0 select-text space-y-3 text-sm">
          {processFlowEnabled && processFlowStepsContext ? (
            <div className="min-w-0 max-w-full">
              <ProcessFlowInstanceContext
                schemaId={processFlowStepsContext.schemaId}
                instanceId={processFlowStepsContext.instanceId}
                variant="header"
                className="w-full"
                contextData={processFlowContext.contextData}
                contextLoading={processFlowContext.contextLoading}
                contextError={processFlowContext.contextError}
                onCurrentActivityPress={openStepDetailForActivity}
                showTimelineTrigger
              />
            </div>
          ) : null}
          <div className="min-w-0 max-w-full select-text" data-test-id="dynamic-card-dialog-content">
            <DynamicCardRenderer
              schema={schemaForDialog}
              data={data}
              index={0}
              viewMode="grid"
              maxBadges={0}
              maxMetrics={0}
              onView={onView}
              onViewDetail={onViewDetail}
              onEdit={onEdit}
              onDelete={onDelete}
              onDiscussions={onDiscussions}
              onAuditTrail={onAuditTrail}
              onOpenGraphAnalysis={onOpenGraphAnalysis}
              onOpenWhiteboards={onOpenWhiteboards}
              disableAnimation={true}
              isInDialog={true}
              showUserDetails={false}
              relationTargetSchemasById={relationTargetSchemasById}
            />
          </div>
        </div>
      </DrawerDialog>
      {processFlowEnabled ? stepDetailDrawer : null}
    </>
  );
};

DynamicCardDialog.displayName = 'DynamicCardDialog';
