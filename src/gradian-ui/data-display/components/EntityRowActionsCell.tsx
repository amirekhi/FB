'use client';

import React, { useMemo, useState } from 'react';
import type { FormSchema, QuickAction } from '@/gradian-ui/schema-manager/types/form-schema';
import { DynamicQuickActions } from './DynamicQuickActions';
import {
  HierarchyActionsMenu,
  type HierarchyActionsMenuProps,
} from '@/gradian-ui/data-display/hierarchy/HierarchyActionsMenu';
import { FieldMoreInfoModal } from '@/gradian-ui/form-builder/form-elements/components/FieldMoreInfoModal';
import { useProcessFlowRequeueEllipsisProps } from '@/domains/process-flow/hooks/use-process-flow-requeue-ellipsis-props';
import { useRecordSecurityForEntity } from '@/gradian-ui/shared/hooks/use-record-security-for-entity';
import { useAttachmentsForEntity } from '@/gradian-ui/attachment-manager';
import { cn } from '@/lib/utils';
import {
  collectFieldMoreInfoActions,
  fieldMoreInfoActionsToQuickActions,
  findFieldMoreInfoSourceByActionId,
  isFieldMoreInfoQuickActionId,
  type FieldMoreInfoActionSource,
} from '@/gradian-ui/data-display/utils/field-more-info-actions.util';
import {
  getEllipsisQuickActions,
  getSurfaceQuickActions,
} from '@/gradian-ui/data-display/utils/surface-quick-actions';
import {
  getDefaultLanguage,
  resolveDisplayLabel,
} from '@/gradian-ui/shared/utils/translation-utils';
import { useLanguageStore } from '@/stores/language.store';

export type EntityRowActionsCellProps = {
  schema: FormSchema;
  data: Record<string, unknown>;
  menuProps: Omit<
    HierarchyActionsMenuProps,
    'ellipsisQuickActions' | 'onEllipsisQuickAction' | 'variant' | 'sectionClassName' | 'sectionTitle' | 'sectionIcon' | 'sectionColorClassName'
  >;
  inlineActionIconDensity?: 'compact' | 'squircle';
  /** When false, schema surface quick actions are omitted (e.g. table uses `row-quick-actions` column). */
  includeSurfaceQuickActions?: boolean;
  /** Merged onto the inline actions row (e.g. form toolbar uses `gap-1.5 sm:gap-2`). */
  className?: string;
  /**
   * `toolbar` — inline quick actions + ellipsis (default).
   * `section` — card listing every HierarchyActionsMenu item with label, icon, color.
   * `both` — toolbar plus the section card below.
   */
  layout?: 'toolbar' | 'section' | 'both';
  /** Section card extras when layout is `section` or `both`. */
  sectionClassName?: string;
  sectionTitle?: string;
  sectionIcon?: string;
  sectionColorClassName?: string;
};

/**
 * Row/card actions: optional inline quick-action icons + ellipsis menu (with schema quick actions inside).
 * Can also render the same actions as a labeled section card (`layout="section"`).
 */
export const EntityRowActionsCell: React.FC<EntityRowActionsCellProps> = ({
  schema,
  data,
  menuProps,
  inlineActionIconDensity = 'compact',
  includeSurfaceQuickActions = true,
  className,
  layout = 'toolbar',
  sectionClassName,
  sectionTitle,
  sectionIcon,
  sectionColorClassName,
}) => {
  const [triggeredEllipsisAction, setTriggeredEllipsisAction] = useState<QuickAction | null>(null);
  const [activeMoreInfo, setActiveMoreInfo] = useState<FieldMoreInfoActionSource | null>(null);
  const language = useLanguageStore((s) => s.language) ?? getDefaultLanguage();
  const defaultLang = getDefaultLanguage();

  const surfaceActions = getSurfaceQuickActions(schema?.detailPageMetadata?.quickActions, data, schema?.id);
  const schemaEllipsisActions = getEllipsisQuickActions(
    schema?.detailPageMetadata?.quickActions,
    data,
    schema?.id,
  );
  const fieldMoreInfoSources = useMemo(
    () => collectFieldMoreInfoActions(schema, data),
    [schema, data],
  );
  const fieldMoreInfoActions = useMemo(
    () => fieldMoreInfoActionsToQuickActions(fieldMoreInfoSources),
    [fieldMoreInfoSources],
  );
  // Field moreInfo first so Part Profile etc. appear near the top of the ⋮ menu.
  const ellipsisActions = useMemo(
    () => [...fieldMoreInfoActions, ...schemaEllipsisActions],
    [fieldMoreInfoActions, schemaEllipsisActions],
  );
  const requeueProcessProps = useProcessFlowRequeueEllipsisProps(schema, data);
  const { onRecordSecurity, recordSecurityLabel, securityDialog } = useRecordSecurityForEntity(
    schema,
    data,
  );
  const { onAttachments, attachmentsLabel, attachmentsDialog } = useAttachmentsForEntity(
    schema,
    data,
  );

  const handleEllipsisQuickAction = (action: QuickAction) => {
    if (isFieldMoreInfoQuickActionId(action.id)) {
      const source = findFieldMoreInfoSourceByActionId(fieldMoreInfoSources, action.id);
      if (source) setActiveMoreInfo(source);
      return;
    }
    setTriggeredEllipsisAction(action);
  };

  const sharedMenuProps: HierarchyActionsMenuProps = {
    ...menuProps,
    ...requeueProcessProps,
    onRecordSecurity,
    recordSecurityLabel,
    onAttachments,
    attachmentsLabel,
    ellipsisQuickActions: ellipsisActions,
    onEllipsisQuickAction: handleEllipsisQuickAction,
  };

  const showToolbar = layout === 'toolbar' || layout === 'both';
  const showSection = layout === 'section' || layout === 'both';

  const moreInfoFieldLabel = activeMoreInfo
    ? resolveDisplayLabel(activeMoreInfo.field.label, language, defaultLang) ||
      activeMoreInfo.field.name
    : undefined;

  return (
    <>
      {showToolbar ? (
        <div
          className={cn('flex items-center justify-end gap-0.5 overflow-visible', className)}
          data-stop-card-click="true"
          data-action-button=""
          onClick={(e) => e.stopPropagation()}
          onMouseDown={(e) => e.stopPropagation()}
          onPointerDown={(e) => e.stopPropagation()}
        >
          {includeSurfaceQuickActions && surfaceActions.length > 0 && (
            <DynamicQuickActions
              actions={surfaceActions}
              schema={schema}
              data={data}
              layout="inline"
              inlineActionIconDensity={inlineActionIconDensity}
              disableAnimation
            />
          )}
          <HierarchyActionsMenu {...sharedMenuProps} variant="ellipsis" />
        </div>
      ) : null}
      {showSection ? (
        <HierarchyActionsMenu
          {...sharedMenuProps}
          variant="section"
          // Section lists every action; ignore toolbar outOfEllipsis split.
          outOfEllipsis={undefined}
          sectionClassName={sectionClassName}
          sectionTitle={sectionTitle}
          sectionIcon={sectionIcon}
          sectionColorClassName={sectionColorClassName}
        />
      ) : null}
      {schemaEllipsisActions.length > 0 && (
        <DynamicQuickActions
          actions={schemaEllipsisActions}
          schema={schema}
          data={data}
          hideActionButtons
          triggeredAction={
            triggeredEllipsisAction &&
            !isFieldMoreInfoQuickActionId(triggeredEllipsisAction.id)
              ? triggeredEllipsisAction
              : null
          }
          onTriggeredActionHandled={() => setTriggeredEllipsisAction(null)}
        />
      )}
      {activeMoreInfo ? (
        <FieldMoreInfoModal
          isOpen
          onClose={() => setActiveMoreInfo(null)}
          moreInfo={activeMoreInfo.moreInfo}
          fieldValue={activeMoreInfo.fieldValue}
          fieldLabel={moreInfoFieldLabel}
        />
      ) : null}
      {securityDialog}
      {attachmentsDialog}
    </>
  );
};
