// Dynamic Card Renderer Component
'use client';

import { motion } from 'framer-motion';
import React, { KeyboardEvent, useEffect, useMemo, useRef, useState } from 'react';
import { Badge } from '@/components/ui/badge';
import type { BadgeProps } from '@/components/ui/badge';
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/components/ui/accordion';
import { IconRenderer } from '@/gradian-ui/shared/utils/icon-renderer';
import { Rating } from '@/gradian-ui/form-builder/form-elements/components/Rating';
import { ForceIcon } from '@/gradian-ui/form-builder/form-elements/components/ForceIcon';
import { TestDataIcon } from '@/gradian-ui/form-builder/form-elements/components/TestDataIcon';
import { OverflowBadgeRow } from '@/gradian-ui/form-builder/form-elements/components/OverflowBadgeRow';
import { getForceIconRowProps } from '@/gradian-ui/form-builder/form-elements/utils/force-group-badge.util';
import {
  schemaAllowsDueDateDisplay,
  resolveRecordDueDateValue,
} from '@/gradian-ui/data-display/utils/due-date-visibility.util';
import { Countdown } from '@/gradian-ui/form-builder/form-elements/components/Countdown';
import { Avatar } from '@/gradian-ui/form-builder/form-elements/components/Avatar';
import {
  createProcessFlowDueDateLabelFormatter,
  isDueDateOnlyInput,
  renderDueDateTableCell,
} from '@/gradian-ui/data-display/table/utils/due-date-table-display';
import { CardSection, FormSchema } from '@/gradian-ui/schema-manager/types/form-schema';
import { cn } from '@/gradian-ui/shared/utils';
import { hasMeaningfulTextSelection } from '@/gradian-ui/shared/utils/dom-utils';
import { useSharedSchemaRecordMutationAccess } from '@/gradian-ui/shared/hooks/use-shared-schema-record-mutation-access';
import { CardContent } from '@/gradian-ui/data-display/card/components/CardContent';
import { CardWrapper } from '@/gradian-ui/data-display/card/components/CardWrapper';
import {
  getArrayValuesByRole,
  getBadgeConfig,
  getSingleValueByRole,
  getValueByRole,
  renderCardSection,
  RoleBasedAvatar,
  getValidBadgeVariant,
  schemaHasCodeDisplay,
  resolveEntityCodeDisplayValue,
  resolveEntityRecordPageHref,
  getInteractiveSurfaceHoverClasses,
  UrlRoleButtons,
  getUrlRoleEntries,
} from '../utils';
import {
  getDynamicCardSurfaceShellClassName,
  getInteractiveSurfaceAccentClassName,
  DYNAMIC_CARD_SURFACE_RADIUS,
} from '../utils/interactive-surface-hover';
import { AvatarUser } from './AvatarUser';
import { BadgeViewer, BadgeRenderer } from '../../form-builder/form-elements/utils/badge-viewer';
import {
  buildCardRoleRichSegments,
  CARD_ROLE_FIELD_JOINER,
  getCardFieldTextSegment,
  getFieldsByRole,
  isSwitchFieldComponent,
} from '../../form-builder/form-elements/utils/field-resolver-card-role';
import { DynamicMetricRenderer } from './DynamicMetricRenderer';
import { UI_PARAMS } from '@/gradian-ui/shared/configs/ui-config';
import { CopyContent } from '../../form-builder/form-elements/components/CopyContent';
import {
  EntityRecordCodeLink,
  ENTITY_RECORD_ACTION_BUTTON_CLASS,
  ENTITY_RECORD_ACTION_ICON_CLASS,
} from '@/gradian-ui/data-display/components/EntityRecordCodeLink';
import {
  shouldShowTranslationView,
  TranslationViewInline,
} from '@/gradian-ui/form-builder/form-elements/components/TranslationViewInline';
import { normalizeOptionArray } from '../../form-builder/form-elements/utils/option-normalizer';
import type { BadgeItem } from '../../form-builder/form-elements/utils/badge-viewer';
import { useRouter } from 'next/navigation';
import { getDisplayStrings, getPrimaryDisplayString, hasDisplayValue } from '../utils/value-display';
import { renderHighlightedText } from '../../shared/utils/highlighter';
import {
  DIALOG_CARD_FIELD_DISPLAY_OPTIONS,
  LIST_CARD_FIELD_DISPLAY_OPTIONS,
  formatFieldValue,
} from '../table/utils/field-formatters';
import { isKeyValueFieldDataEmpty } from '../table/utils/key-value-input-table-cell';
import { resolveGraphFieldId } from '@/gradian-ui/shared/utils/graph-field-value.util';
import { renderChecklistDoneIcon } from '../table/utils/table-primitive-value-display';
import { EntityMetadata } from './CreateUpdateDetail';
import { replaceDynamicContext } from '../../form-builder/utils/dynamic-context-replacer';
import { useLanguageStore } from '@/stores/language.store';
import { useUserStore } from '@/stores/user.store';
import { getDefaultLanguage, getT, resolveDisplayLabel } from '@/gradian-ui/shared/utils/translation-utils';
import { TRANSLATION_KEYS } from '@/gradian-ui/shared/translations';
import { RelationCalculationsSummary } from './RelationCalculationsSummary';
import { getEllipsisQuickActions, getSurfaceQuickActions } from '@/gradian-ui/data-display/utils/surface-quick-actions';
import { EntityRowActionsCell } from '@/gradian-ui/data-display/components/EntityRowActionsCell';
import { buildEntityRowMenuProps } from '@/gradian-ui/data-display/utils/build-entity-row-menu-props';
import { INHIBIT_DYNAMIC_CARD_VIEW_SELECTOR } from '@/gradian-ui/form-builder/form-elements/components/ImageViewerDialog';
import {
  cardSurfaceClickExceededMoveThreshold,
  cardSurfacePointerOriginFromEvent,
  shouldIgnoreCardSurfaceClick,
  type CardSurfacePointerOrigin,
} from '@/gradian-ui/data-display/utils/card-surface-click.util';
import { getSchemaTranslatedSingularName } from '@/gradian-ui/schema-manager/utils/schema-utils';
import { resolveDisplayedFieldLabel } from '@/gradian-ui/shared/utils/entity-system-field-label';
import { RELATION_CALCULATION_SUMMARIES_KEY } from '@/gradian-ui/shared/types/relation-calculation-spec';
import { ProcessFlowInstanceStepsLazy } from '@/gradian-ui/process-flow-admin/components/ProcessFlowInstanceStepsLazy';
import { EntityFlowMetadataDisplay } from '@/gradian-ui/process-flow-admin/components/EntityFlowMetadataDisplay';
import { useIsProcessFlowEligible } from '@/domains/process-flow/hooks/useProcessFlowEligibility';
import { resolveProcessFlowStepsContext } from '../utils/resolve-process-flow-steps-context.util';
import { readEntityFlowMetadata } from '@/domains/process-flow/utils/resolve-entity-flow-metadata.util';
import {
  getRealtimeNewItemHighlightClass,
  getRealtimeNewItemBadgeClass,
} from '../utils/realtime-new-item-highlight.util';
import {
  resolveIsNewlyAdded,
  useNewItemHighlightContext,
} from '../context/new-item-highlight-context';
import {
  hasEntityGraphAnalysisMenuItem,
  useEntityGraphAnalysisMenuProps,
} from '@/gradian-ui/data-display/graph-navigator';
import { resolveSystemGroupBadgeMetadata } from '@/gradian-ui/data-display/utils/resolve-system-group-badge.util';
import { useSystemGroupBadgeOptions } from '@/gradian-ui/data-display/hooks/useSystemGroupBadgeOptions';

function normalizeSchemaComponentId(component: unknown): string {
  return String(component ?? '')
    .toLowerCase()
    .trim()
    .replace(/_/g, '-');
}

function isKeyValueSchemaField(field: { component?: unknown }): boolean {
  const c = normalizeSchemaComponentId(field?.component);
  return c === 'key-value' || c === 'key-value-input' || c === 'keyvalueinput';
}

function fieldIncludedInListLikeCardSections(field: {
  component?: unknown;
  role?: string;
  validation?: unknown;
}): boolean {
  return (
    field?.role === 'list' ||
    field?.role === 'checklist' ||
    isKeyValueSchemaField(field)
  );
}

function getListItemLabel(item: any): string {
  if (item == null) return '';
  if (typeof item === 'string') return item;
  if (typeof item === 'object') {
    return (
      item.content ??
      item.text ??
      item.label ??
      item.name ??
      item.title ??
      item.value ??
      (item.id != null ? String(item.id) : '')
    );
  }
  return String(item);
}

export interface DynamicCardRendererProps {
  schema: FormSchema;
  data: any;
  index: number;
  onView?: (data: any) => void; // Opens dialog (card click)
  onViewDetail?: (data: any) => void; // Navigates to detail page (view button)
  onEdit?: (data: any) => void;
  /** Process-flow admin bypass edit (ellipsis). */
  onEditAdmin?: (data: any) => void;
  onDelete?: (data: any) => void;
  /** Called when user opens discussions from the actions menu; parent should open DiscussionsDialog for this instance */
  onDiscussions?: (data: any) => void;
  /** Called when user opens audit trail from the actions menu; parent should open AuditTrailDialog for this instance */
  onAuditTrail?: (data: any) => void;
  /** Called when user opens graph analysis from the actions menu; parent should open EntityRelationsGraphDialog */
  onOpenGraphAnalysis?: (data: any) => void;
  /** Called when user opens whiteboards from the actions menu; parent should open WhiteboardsListDialog */
  onOpenWhiteboards?: (data: any) => void;
  viewMode?: 'grid' | 'list';
  className?: string;
  maxBadges?: number;
  maxMetrics?: number;
  disableAnimation?: boolean;
  /**
   * When true, applies the same lift/glow hover as list cards even if {@link disableAnimation} is set
   * (e.g. relation cards inside AccordionFormSection).
   */
  enableInteractiveHover?: boolean;
  highlightQuery?: string;
  /**
   * When true, the card is rendered inside a dialog and should not behave like a clickable/focusable card.
   */
  isInDialog?: boolean;
  /**
   * When true, shows user details (created/updated metadata)
   */
  showUserDetails?: boolean;
  cardVariant?: 'default' | 'kanban';
  kanbanDragHandle?: React.ReactNode;
  kanbanDragging?: boolean;
  /** When set, rendered on the opposite side of the action buttons (e.g. code badge). */
  kanbanCodeSlot?: React.ReactNode;
  /** Target schemas for relation-based list calculation labels (bulk-loaded on list page). */
  relationTargetSchemasById?: Record<string, FormSchema | undefined>;
  /** Extra controls beside process-flow steps (e.g. task-inbox send). */
  extraTitleActions?: React.ReactNode;
  /** Icon rendered before the title row (e.g. task-inbox near-due bell). */
  leadingTitleIcon?: React.ReactNode;
  /** When true, applies the realtime “new item” enter glow (also read from context). */
  isNewlyAdded?: boolean;
}

export const DynamicCardRenderer: React.FC<DynamicCardRendererProps> = ({
  schema,
  data: dataProp,
  index,
  onView, // Card click - opens dialog
  onViewDetail, // View button - navigates to detail page
  onEdit,
  onEditAdmin,
  onDelete,
  onDiscussions,
  onAuditTrail,
  onOpenGraphAnalysis,
  onOpenWhiteboards,
  viewMode = 'grid',
  className,
  maxBadges = 2,
  maxMetrics = 3,
  disableAnimation = false,
  enableInteractiveHover = false,
  highlightQuery = '',
  isInDialog = false,
  showUserDetails = false,
  cardVariant = 'default',
  kanbanDragHandle,
  kanbanDragging = false,
  kanbanCodeSlot,
  relationTargetSchemasById,
  extraTitleActions,
  leadingTitleIcon,
  isNewlyAdded: isNewlyAddedProp,
}) => {
  const router = useRouter();
  const highlightCtx = useNewItemHighlightContext();
  const cardPointerOriginRef = useRef<CardSurfacePointerOrigin | null>(null);
  const [displayData, setDisplayData] = useState(dataProp);
  useEffect(() => {
    setDisplayData(dataProp);
  }, [dataProp]);
  useEffect(() => {
    if (!isInDialog || !dataProp || typeof dataProp !== 'object') return;
    let cancelled = false;
    void (async () => {
      const { hydrateCardPickerCompanions } = await import(
        '../utils/hydrate-card-picker-companions.util'
      );
      const hydrated = await hydrateCardPickerCompanions(
        schema,
        dataProp as Record<string, unknown>,
        ['subtitle'],
      );
      if (!cancelled && hydrated && hydrated !== dataProp) {
        setDisplayData(hydrated);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [isInDialog, schema, dataProp]);
  const data = displayData ?? dataProp;
  const entityId = data?.id != null ? String(data.id) : undefined;
  const isNewlyAdded = resolveIsNewlyAdded(entityId, isNewlyAddedProp, highlightCtx);
  const language = useLanguageStore((s) => s.language) || getDefaultLanguage();
  const defaultLang = getDefaultLanguage();
  const { entityTypeOptions, entityCategoryOptions } = useSystemGroupBadgeOptions(schema);
  const dueDateLabelFormatter = useMemo(
    () => createProcessFlowDueDateLabelFormatter((key) => getT(key, language, defaultLang)),
    [language, defaultLang],
  );
  const normalizedHighlightQuery = highlightQuery.trim();
  const cardFieldFormatOptions = isInDialog
    ? DIALOG_CARD_FIELD_DISPLAY_OPTIONS
    : LIST_CARD_FIELD_DISPLAY_OPTIONS;
  // Get card metadata from schema
  const cardMetadata = schema?.cardMetadata || [] as CardSection[];
  const surfaceActions = useMemo(
    () => getSurfaceQuickActions(schema?.detailPageMetadata?.quickActions, data as Record<string, unknown>, schema?.id),
    [schema?.detailPageMetadata?.quickActions, schema?.id, data]
  );
  const ellipsisQuickActions = useMemo(
    () => getEllipsisQuickActions(schema?.detailPageMetadata?.quickActions, data as Record<string, unknown>, schema?.id),
    [schema?.detailPageMetadata?.quickActions, schema?.id, data]
  );

  const processFlowEligibleForSteps = useIsProcessFlowEligible(schema?.id, schema);
  const processFlowStepsContext = useMemo(
    () => resolveProcessFlowStepsContext(schema, data as Record<string, unknown>),
    // Re-resolve when bindings eligibility hydrates (sync store check inside util).
    [schema, data, processFlowEligibleForSteps],
  );

  /** Shown in {@link DynamicCardDialog} header instead to keep actions visible on long cards. */
  const showProcessFlowStepsInCard = processFlowStepsContext != null && !isInDialog;

  const processFlowStepsButton =
    showProcessFlowStepsInCard ? (
      <motion.div
        data-inhibit-dynamic-card-view
        initial={disableAnimation ? false : { opacity: 0, scale: 0.9 }}
        animate={disableAnimation ? false : { opacity: 1, scale: 1 }}
        transition={disableAnimation ? {} : { duration: 0.2 }}
        onClick={(e) => e.stopPropagation()}
        onMouseDown={(e) => e.stopPropagation()}
      >
        <ProcessFlowInstanceStepsLazy
          schemaId={processFlowStepsContext.schemaId}
          instanceId={processFlowStepsContext.instanceId}
          triggerSize="sm"
        />
      </motion.div>
    ) : null;

  const showFlowMetadataInCard =
    !isInDialog && readEntityFlowMetadata(data as Record<string, unknown>) != null;
  const flowMetadataDisplay = showFlowMetadataInCard ? (
    <EntityFlowMetadataDisplay data={data as Record<string, unknown>} compact />
  ) : null;

  const flowActionControl =
    processFlowStepsButton || flowMetadataDisplay ? (
      <div className="flex min-w-0 flex-wrap items-center gap-1.5">
        {processFlowStepsButton}
        {flowMetadataDisplay}
      </div>
    ) : null;

  const graphAnalysisMenuProps = useEntityGraphAnalysisMenuProps(
    schema?.id,
    data?.id,
    onOpenGraphAnalysis ? () => onOpenGraphAnalysis(data) : undefined,
  );
  const hasGraphAnalysisMenu = hasEntityGraphAnalysisMenuItem(graphAnalysisMenuProps);
  const hasWhiteboardsMenu = Boolean(
    onOpenWhiteboards && schema?.id && data?.id != null && String(data.id) !== '',
  );

  const hasCardActions =
    Boolean(onView || onViewDetail || onEdit || onDelete || onDiscussions || onAuditTrail) ||
    Boolean(schema?.id && data?.id != null && String(data.id) !== '') ||
    hasGraphAnalysisMenu ||
    hasWhiteboardsMenu ||
    surfaceActions.length > 0 ||
    ellipsisQuickActions.length > 0 ||
    processFlowStepsContext != null ||
    showFlowMetadataInCard ||
    extraTitleActions != null;

  /** Same path as list "view detail" navigation (code hyperlink + View control). */
  const recordPageHref = useMemo(
    () => resolveEntityRecordPageHref(data as Record<string, unknown>, schema),
    [data, schema],
  );

  /** Same path as list "view detail" navigation, for Ctrl/middle-click on the View control. */
  const entityDetailViewHref = onViewDetail ? recordPageHref : undefined;

  /** Preview dialog: use onViewDetail (e.g. window.open) instead of same-tab router.push via viewHref. */
  const actionsViewHref = isInDialog ? undefined : entityDetailViewHref;

  const { currentUserId, bypassCreatorOwnership } = useSharedSchemaRecordMutationAccess();

  // Per-record Security menu is wired inside EntityRowActionsCell for RLS schemas.
  const entityRowMenuProps = useMemo(
    () =>
      buildEntityRowMenuProps(schema, data as Record<string, unknown>, {
        viewHref: actionsViewHref,
        currentUserId,
        bypassCreatorOwnership,
        graphAnalysis: graphAnalysisMenuProps,
        onWhiteboards:
          onOpenWhiteboards && schema?.id && data?.id
            ? () => onOpenWhiteboards(data)
            : undefined,
        onView:
          onViewDetail || onView
            ? () => (onViewDetail ? onViewDetail(data) : onView?.(data))
            : undefined,
        onEdit: onEdit ? () => onEdit(data) : undefined,
        onEditAdmin: onEditAdmin ? () => onEditAdmin(data) : undefined,
        onDelete: onDelete ? () => onDelete(data) : undefined,
        onDiscussions:
          onDiscussions && schema?.id && data?.id ? () => onDiscussions(data) : undefined,
        onAuditTrail:
          onAuditTrail && schema?.id && data?.id ? () => onAuditTrail(data) : undefined,
      }),
    [
      schema,
      data,
      actionsViewHref,
      currentUserId,
      bypassCreatorOwnership,
      graphAnalysisMenuProps,
      onViewDetail,
      onView,
      onEdit,
      onEditAdmin,
      onDelete,
      onDiscussions,
      onAuditTrail,
      onOpenWhiteboards,
    ],
  );

  const renderCardActionControls = (minimalButtons = true) => (
    <>
      {(onView || onViewDetail || onEdit || onEditAdmin || onDelete || onDiscussions || onAuditTrail || hasGraphAnalysisMenu || hasWhiteboardsMenu || Boolean(entityRowMenuProps.printHref) || surfaceActions.length > 0 || ellipsisQuickActions.length > 0) && (
        <EntityRowActionsCell
          schema={schema}
          data={data}
          inlineActionIconDensity="compact"
          menuProps={{
            ...entityRowMenuProps,
            minimalButtons,
          }}
        />
      )}
    </>
  );

  // Default actions configuration
  const showView = !!onView;
  const showEdit = !!onEdit;
  const showDelete = !!onDelete;

  // Find status field options from schema
  const findStatusFieldOptions = () => {
    if (!schema || !schema.fields) return undefined;

    for (const field of schema.fields) {
      if (field.role === 'status' && field.options) {
        return field.options;
      }
    }
    return undefined;
  };

  const statusFieldDef = schema?.fields?.find(field => field.role === 'status');
  const statusRoleValues = getArrayValuesByRole(schema, data, 'status');
  const statusFieldArray = statusRoleValues.length > 0 ? statusRoleValues : [];
  const rawStatusValueFromField = statusFieldDef ? data?.[statusFieldDef.name] : undefined;
  const statusOptions = findStatusFieldOptions();
  
  // Check if schema has statusGroup configured (new status system)
  const hasStatusGroup = Array.isArray(schema?.statusGroup) && schema.statusGroup.length > 0;
  const entityTypeBadge = resolveSystemGroupBadgeMetadata(
    schema,
    data,
    'entityType',
    language,
    getDefaultLanguage(),
    entityTypeOptions,
  );
  const entityCategoryBadge = resolveSystemGroupBadgeMetadata(
    schema,
    data,
    'entityCategory',
    language,
    getDefaultLanguage(),
    entityCategoryOptions,
  );

  // Check if rating, status, entityType, duedate, code, avatar, icon, and person fields exist in schema
  const hasRatingField = schema?.fields?.some(field => field.role === 'rating') || false;
  const hasStatusField = schema?.fields?.some(field => field.role === 'status') || false || hasStatusGroup;
  const hasEntityTypeField = Boolean(entityTypeBadge);
  const hasEntityCategoryField = Boolean(entityCategoryBadge);
  // Due date: schema allowDataDueDate, force-enabled schemas, or explicit duedate role field
  const hasDuedateField = schemaAllowsDueDateDisplay(schema);
  const dueDateField = schema?.fields?.find(field => field.role === 'duedate' || field.name === 'dueDate' || field.name === 'duedate');
  const duedateFieldLabel =
    resolveDisplayLabel(dueDateField?.label) ||
    getT(TRANSLATION_KEYS.LABEL_DUE_DATE, language, defaultLang) ||
    'Due Date';
  const hasCodeField = schemaHasCodeDisplay(schema);
  const hasAvatarField = schema?.fields?.some(field => field.role === 'avatar' || field.role === 'image') || false;
  const hasIconField = schema?.fields?.some(field => field.role === 'icon') || false;
  const iconRoleValue = hasIconField ? getSingleValueByRole(schema, data, 'icon') : undefined;
  const hasIconToShow = hasIconField && iconRoleValue != null && String(getPrimaryDisplayString(iconRoleValue) ?? iconRoleValue ?? '').trim() !== '';
  const hasAvatarImage =
    hasAvatarField &&
    (() => {
      const raw = getSingleValueByRole(schema, data, 'avatar');
      return (
        typeof raw === 'string' &&
        (raw.startsWith('http://') ||
          raw.startsWith('https://') ||
          raw.startsWith('/') ||
          raw.startsWith('data:image/'))
      );
    })();
  // Show entity photo/icon only — schema model icon+label badge lives in the top row (start side).
  const showAvatarInCard = hasIconToShow || hasAvatarImage;
  // Check for person field by role OR by schema allowDataAssignedTo property
  const hasPersonField = schema?.fields?.some(field => field.role === 'person') || schema?.allowDataAssignedTo || false;

  // Filter out performance section from cardMetadata
  const filteredSections = cardMetadata.filter(section =>
    section.id !== 'performance'
  ) || [];

  // Get all badge fields from schema and combine their values
  const badgeFields = getFieldsByRole(schema, 'badge');
  const allBadgeValues: any[] = [];
  const allOptions = new Map<string, any>();
  let combinedBadgeField: any = null;
  const badgeValueTargetSchema = new Map<string, string>();

  // Collect values from all badge fields and combine options
  badgeFields.forEach(field => {
    const value = data[field.name];
    const valuesArray = Array.isArray(value) ? value : value !== undefined && value !== null ? [value] : [];
    if (valuesArray.length > 0) {
      allBadgeValues.push(...valuesArray);
    }

    if (field.targetSchema) {
      // Resolve dynamic targetSchema (e.g., "{{formData.resourceType}}") using data
      // The data contains the formData values, so we can use it to resolve templates
      const resolvedTargetSchema = replaceDynamicContext(field.targetSchema as string, { formSchema: schema, formData: data });
      
      // Only set if resolved (doesn't contain unresolved templates)
      if (!resolvedTargetSchema.includes('{{') || !resolvedTargetSchema.includes('}}')) {
        valuesArray.forEach((entry) => {
          const normalized = normalizeOptionArray(entry)[0];
          const entryId = normalized?.id ?? (typeof entry === 'string' ? entry : undefined);
          if (entryId) {
            badgeValueTargetSchema.set(entryId, resolvedTargetSchema);
          }
        });
      }
    }

    // Collect options from all fields
    if (field.options && Array.isArray(field.options)) {
      field.options.forEach((opt: any) => {
        const optionKey = opt?.id ?? opt?.value;
        if (optionKey && !allOptions.has(optionKey)) {
          allOptions.set(optionKey, opt);
        }
      });
    }

    // Use first badge field as base, but combine options from all
    if (!combinedBadgeField && field) {
      combinedBadgeField = { ...field, options: Array.from(allOptions.values()) };
    }
  });

  // Update combined field with all options
  if (combinedBadgeField && allOptions.size > 0) {
    combinedBadgeField.options = Array.from(allOptions.values());
  }

  // Fallback if no badge fields found
  const badgeValues = allBadgeValues.length > 0
    ? allBadgeValues
    : (getArrayValuesByRole(schema, data, 'badge') || data.categories || []);

  const codeFieldValue = resolveEntityCodeDisplayValue(schema, data);

  const normalizedStatusOption =
    normalizeOptionArray(rawStatusValueFromField)[0] ??
    normalizeOptionArray(statusFieldArray)[0] ??
    normalizeOptionArray(data?.status)[0];
  const statusValueFromRole = getSingleValueByRole(schema, data, 'status', '');

  const statusIdentifier =
    normalizedStatusOption?.id ??
    (typeof rawStatusValueFromField === 'string' || typeof rawStatusValueFromField === 'number'
      ? String(rawStatusValueFromField)
      : undefined) ??
    (typeof data?.status === 'string' || typeof data?.status === 'number'
      ? String(data.status)
      : undefined);

  const statusLabel =
    resolveDisplayLabel(
      normalizedStatusOption?.label ??
        (statusValueFromRole && statusValueFromRole.trim() !== '' ? statusValueFromRole : undefined) ??
        getPrimaryDisplayString(rawStatusValueFromField) ??
        getPrimaryDisplayString(statusFieldArray) ??
        getPrimaryDisplayString(data?.status) ??
        statusIdentifier ??
        'PENDING',
      language,
      getDefaultLanguage(),
    ) || 'PENDING';

  const statusValueForConfig = statusIdentifier ?? statusLabel ?? 'PENDING';
  const configMetadata = getBadgeConfig(statusValueForConfig, statusOptions);

  const normalizedStatusMetadata = {
    color: normalizedStatusOption?.color ?? configMetadata.color ?? 'outline',
    icon: normalizedStatusOption?.icon ?? configMetadata.icon,
    label: statusLabel,
    value: statusValueForConfig,
  };

  // Entity Type / Category badges (system parameter groups)
  const normalizedEntityTypeMetadata = entityTypeBadge
    ? {
        color: entityTypeBadge.color,
        icon: entityTypeBadge.icon,
        label: entityTypeBadge.label,
        value: entityTypeBadge.value,
      }
    : { color: 'purple', icon: 'Tag', label: '', value: '' };
  const normalizedEntityCategoryMetadata = entityCategoryBadge
    ? {
        color: entityCategoryBadge.color,
        icon: entityCategoryBadge.icon,
        label: entityCategoryBadge.label,
        value: entityCategoryBadge.value,
      }
    : { color: 'indigo', icon: 'Layers', label: '', value: '' };

  // Check if subtitle role exists in schema
  const hasSubtitleRole = schema?.fields?.some(field => field.role === 'subtitle') || false;

  const subtitleFields = hasSubtitleRole ? getFieldsByRole(schema, 'subtitle') : [];
  const subtitleContent: React.ReactNode | null = hasSubtitleRole
    ? buildCardRoleRichSegments({
        fields: subtitleFields,
        schema,
        data,
        language,
        highlightQuery: normalizedHighlightQuery,
      })
    : null;

  // Check if description role exists in schema OR if any field label contains "description"
  const hasDescriptionRole = schema?.fields?.some(field =>
    field.role === 'description' ||
    (field.label && typeof field.label === 'string' && field.label.toLowerCase().includes('description'))
  ) || false;

  const descriptionFieldsForCard: any[] = (() => {
    if (!schema?.fields || !hasDescriptionRole) return [];
    const byRole = getFieldsByRole(schema, 'description');
    if (byRole.length > 0) return byRole;
    return schema.fields.filter(
      (field) =>
        field.label &&
        typeof field.label === 'string' &&
        field.label.toLowerCase().includes('description') &&
        !field.role,
    );
  })();

  const descriptionHasSwitch = descriptionFieldsForCard.some(isSwitchFieldComponent);
  const descriptionContent: React.ReactNode | null =
    descriptionFieldsForCard.length > 0
      ? descriptionHasSwitch
        ? buildCardRoleRichSegments({
            fields: descriptionFieldsForCard,
            schema,
            data,
            language,
            highlightQuery: normalizedHighlightQuery,
          })
        : (() => {
            const parts = descriptionFieldsForCard
              .map((field) => getCardFieldTextSegment(field, data, schema))
              .filter((s) => s && s.trim() !== '');
            if (parts.length === 0) return null;
            return renderHighlightedText(parts.join(CARD_ROLE_FIELD_JOINER), normalizedHighlightQuery);
          })()
      : null;

  // List / checklist / key-value checklist: shown after description (ordered like schema fields)
  const listLikeRoleFields = useMemo(() => {
    const fields = schema?.fields ?? [];
    const candidates = fields.filter(fieldIncludedInListLikeCardSections);
    candidates.sort((a, b) => (a.order ?? 999) - (b.order ?? 999));
    const seen = new Set<string>();
    const out: typeof fields = [];
    for (const f of candidates) {
      const k = String(f.id ?? f.name);
      if (seen.has(k)) continue;
      seen.add(k);
      out.push(f);
    }
    return out;
  }, [schema]);
  const hasListLikeRole = listLikeRoleFields.length > 0;
  const detailsAccordionLabel = getT(TRANSLATION_KEYS.LABEL_DETAILS, language, defaultLang) || 'Details';

  const listLikeRoleSections: React.ReactNode = !hasListLikeRole
    ? null
    : (() => {
      const keyValueFields = listLikeRoleFields.filter((f) => isKeyValueSchemaField(f));
      const otherListFields = listLikeRoleFields.filter((f) => !isKeyValueSchemaField(f));

      const renderKeyValueField = (listField: (typeof listLikeRoleFields)[number]) => {
        const raw = data?.[listField.name];
        if (
          !isInDialog &&
          LIST_CARD_FIELD_DISPLAY_OPTIONS.hideEmptyKeyValue &&
          isKeyValueFieldDataEmpty(raw, listField)
        ) {
          return null;
        }
        return (
          <motion.div
            key={listField.id ?? listField.name}
            initial={disableAnimation ? false : { opacity: 0, y: 5 }}
            animate={disableAnimation ? false : { opacity: 1, y: 0 }}
            transition={disableAnimation ? {} : { duration: 0.3 }}
            className="w-full mb-1"
            onClick={(e) => e.stopPropagation()}
            onMouseDown={(e) => e.stopPropagation()}
            onKeyDown={(e) => e.stopPropagation()}
          >
            <div className="w-full min-w-0">
              {formatFieldValue(
                listField,
                raw,
                data,
                false,
                normalizedHighlightQuery,
                schema,
                cardFieldFormatOptions,
              )}
            </div>
          </motion.div>
        );
      };

      const keyValueNodes = keyValueFields.map(renderKeyValueField).filter(Boolean);
      const keyValueSection =
        keyValueNodes.length === 0
          ? null
          : isInDialog
            ? <>{keyValueNodes}</>
            : (
              <motion.div
                key="card-key-value-details"
                initial={disableAnimation ? false : { opacity: 0, y: 5 }}
                animate={disableAnimation ? false : { opacity: 1, y: 0 }}
                transition={disableAnimation ? {} : { duration: 0.3 }}
                className="w-full mb-1"
                onClick={(e) => e.stopPropagation()}
                onMouseDown={(e) => e.stopPropagation()}
                onKeyDown={(e) => e.stopPropagation()}
              >
                <Accordion type="single" collapsible className="w-full min-w-0">
                  <AccordionItem value="details" className="border-b-0 border-none">
                    <AccordionTrigger className="py-1.5 text-xs font-medium text-slate-600 hover:no-underline dark:text-slate-300">
                      <span className="min-w-0 truncate text-start">{detailsAccordionLabel}</span>
                    </AccordionTrigger>
                    <AccordionContent className="pb-1 pt-0">
                      <div className="flex flex-col gap-1.5">{keyValueNodes}</div>
                    </AccordionContent>
                  </AccordionItem>
                </Accordion>
              </motion.div>
            );

      const otherNodes = otherListFields.map((listField) => {
        const fieldLabel =
          resolveDisplayedFieldLabel(
            {
              name: listField.name,
              role: listField.role,
              label: listField.label,
              translations: listField.translations,
            },
            schema,
            language,
            defaultLang,
          ) ||
          resolveDisplayLabel(listField.label) ||
          listField.name ||
          'List';

        const listValue = data[listField.name];
        const items = Array.isArray(listValue) ? listValue : listValue != null ? [listValue] : [];
        if (items.length === 0) return null;
        const isChecklist =
          listField.component === 'checklist' ||
          items.some(
            (item: any) =>
              typeof item === 'object' && item != null && ('isCompleted' in item || 'completed' in item),
          );

        const listBody = isChecklist ? (
          <ul
            className={cn(
              'list-none w-full min-w-0 ps-0 text-slate-600 dark:text-slate-300',
              isInDialog ? 'space-y-1 text-xs sm:text-sm select-text' : 'space-y-1 text-xs',
            )}
          >
            {items.map((item: any, idx: number) => {
              const text = getListItemLabel(item);
              const isDone =
                typeof item === 'object' && item != null
                  ? item.isCompleted === true || item.completed === true
                  : false;
              if (!text && !isDone) return null;
              return (
                <li
                  key={item?.id ?? idx}
                  className="flex items-center gap-2 wrap-break-word overflow-wrap-anywhere"
                >
                  <span className="shrink-0 text-slate-500 dark:text-slate-400" aria-hidden>
                    {renderChecklistDoneIcon(isDone, isInDialog ? 'md' : 'sm')}
                  </span>
                  <span
                    dir="auto"
                    className={cn(
                      'min-w-0 flex-1 text-start',
                      isDone && 'line-through text-slate-500 dark:text-slate-400',
                    )}
                  >
                    {text ? renderHighlightedText(text, normalizedHighlightQuery) : '—'}
                  </span>
                </li>
              );
            })}
          </ul>
        ) : (
          <ul
            className={cn(
              'list-inside list-disc w-full min-w-0 text-slate-600 dark:text-slate-300',
              isInDialog ? 'space-y-1 text-xs sm:text-sm select-text' : 'space-y-0.5 text-xs',
            )}
          >
            {items.map((item: any, idx: number) => {
              const label = getListItemLabel(item);
              if (label == null || String(label).trim() === '') return null;
              return (
                <li
                  key={idx}
                  dir="auto"
                  className="text-start wrap-break-word overflow-wrap-anywhere"
                >
                  {renderHighlightedText(label, normalizedHighlightQuery)}
                </li>
              );
            })}
          </ul>
        );

        // List/grid cards: collapse Definition of Done (and other checklists) like budget codes.
        if (!isInDialog) {
          return (
            <motion.div
              key={listField.name}
              initial={disableAnimation ? false : { opacity: 0, y: 5 }}
              animate={disableAnimation ? false : { opacity: 1, y: 0 }}
              transition={disableAnimation ? {} : { duration: 0.3 }}
              className="mb-1 w-full"
              data-inhibit-dynamic-card-view
              onClick={(e) => e.stopPropagation()}
              onMouseDown={(e) => e.stopPropagation()}
              onKeyDown={(e) => e.stopPropagation()}
            >
              <Accordion type="single" collapsible className="w-full min-w-0">
                <AccordionItem
                  value={String(listField.id ?? listField.name)}
                  className="border-b-0 border-none"
                >
                  <AccordionTrigger className="py-1.5 text-xs font-medium text-slate-600 hover:no-underline dark:text-slate-300">
                    <span className="min-w-0 truncate text-start" dir="auto">
                      {fieldLabel}
                    </span>
                  </AccordionTrigger>
                  <AccordionContent className="pb-1 pt-0">{listBody}</AccordionContent>
                </AccordionItem>
              </Accordion>
            </motion.div>
          );
        }

        return (
          <motion.div
            key={listField.name}
            initial={disableAnimation ? false : { opacity: 0, y: 5 }}
            animate={disableAnimation ? false : { opacity: 1, y: 0 }}
            transition={disableAnimation ? {} : { duration: 0.3 }}
            className="mb-1 w-full"
          >
            <div
              className={cn(
                'flex min-w-0 flex-wrap items-baseline gap-x-2 gap-y-0.5',
                isInDialog ? 'text-xs sm:text-sm select-text' : 'text-sm sm:text-[0.9375rem]',
              )}
            >
              <span
                dir="auto"
                className="shrink-0 font-medium text-slate-600 dark:text-slate-300"
              >
                {fieldLabel}:
              </span>
              {listBody}
            </div>
          </motion.div>
        );
      });

      return (
        <>
          {keyValueSection}
          {otherNodes}
        </>
      );
    })();

  const handleNavigateToEntity = (schemaId: string, entityId: string) => {
    if (!schemaId || !entityId) {
      return;
    }
    router.push(`/page/${schemaId}/${encodeURIComponent(entityId)}?showBack=true`);
  };

  const isBadgeItemClickable = (item: BadgeItem): boolean => {
    const candidateId = item.normalized?.id ?? item.id;
    if (!candidateId) return false;
    
    // Check if item has targetSchema from enriched value (from relation)
    // Check normalized, original, and direct item properties
    const hasTargetSchemaFromItem = Boolean(
      item.normalized?.targetSchema || 
      (item.original as any)?.targetSchema ||
      (item as any).targetSchema
    );
    
    // Check if badgeValueTargetSchema map has this item
    const hasTargetSchemaFromMap = badgeValueTargetSchema.has(candidateId) || badgeValueTargetSchema.has(item.id);
    
    return hasTargetSchemaFromItem || hasTargetSchemaFromMap;
  };

  const handleBadgeClick = (item: BadgeItem) => {
    const candidateId = item.normalized?.id ?? item.id;
    if (!candidateId) return;
    
    // For dynamic fields, use targetSchema from the enriched value item (from relation)
    // This is the resolved targetSchema from /api/relations, not the template
    // Check normalized, original, and direct item properties
    let targetSchema: string | undefined = 
      item.normalized?.targetSchema || 
      (item.original as any)?.targetSchema ||
      (item as any).targetSchema;
    
    // Fallback to badgeValueTargetSchema map if not available in item
    if (!targetSchema) {
      targetSchema =
        badgeValueTargetSchema.get(candidateId) ||
        badgeValueTargetSchema.get(item.id);
    }
    
    if (!targetSchema) return;
    handleNavigateToEntity(targetSchema, candidateId);
  };

  // Get duedate value — role field, allowDataDueDate/allowDataForce, or direct data keys
  const duedateField = resolveRecordDueDateValue(
    data as Record<string, unknown>,
    schema,
  );

  const taskDueDateCompletedAt =
    typeof data?.taskDueDateCompletedAt === 'string' ? data.taskDueDateCompletedAt : null;

  const renderCardDueDate = (dueValue: string | Date) => {
    const fieldIsDateOnly =
      dueDateField?.component === 'date' ||
      (!dueDateField && schemaAllowsDueDateDisplay(schema));
    const includeTime = !fieldIsDateOnly && !isDueDateOnlyInput(dueValue);
    if (schema?.id === 'task-inbox') {
      return renderDueDateTableCell(dueValue, {
        lang: language,
        includeTime,
        completedAt: taskDueDateCompletedAt,
        labelFormatter: dueDateLabelFormatter,
      });
    }
    return (
      <Countdown
        expireDate={dueValue}
        includeTime={includeTime}
        size="sm"
        showIcon={true}
        density="minimal"
        fieldLabel={duedateFieldLabel}
      />
    );
  };

  // Get person value (assignedTo) - check by role 'person' or by name 'assignedTo', or use schema.allowDataAssignedTo
  const personFieldDef = schema?.fields?.find(field => field.role === 'person' || field.name === 'assignedTo');
  const personValue = personFieldDef ? (data[personFieldDef.name] || data.assignedTo) : (schema?.allowDataAssignedTo ? (data.assignedTo || null) : null);
  let personField: any = null;
  if (personValue) {
    // Normalize person value
    const normalizedPerson = normalizeOptionArray(personValue)[0];
    if (normalizedPerson) {
      const personObject =
        personValue && typeof personValue === 'object' && !Array.isArray(personValue)
          ? personValue
          : Array.isArray(personValue) && personValue[0] && typeof personValue[0] === 'object'
            ? personValue[0]
            : {};
      const displayNameFromParts = [personObject.firstName, personObject.lastName]
        .map((part) => (typeof part === 'string' ? part.trim() : ''))
        .filter(Boolean)
        .join(' ')
        .trim();
      personField = {
        ...normalizedPerson,
        ...normalizedPerson.normalized,
        ...personObject,
        label:
          normalizedPerson.label ||
          normalizedPerson.normalized?.label ||
          personObject?.label ||
          personObject?.name ||
          displayNameFromParts ||
          personObject?.email ||
          'Unknown',
        avatar: normalizedPerson.avatar || normalizedPerson.normalized?.avatar || personObject?.avatar || personObject?.image || personObject?.avatarUrl || null,
        avatarUrl: normalizedPerson.avatar || normalizedPerson.normalized?.avatar || personObject?.avatar || personObject?.image || personObject?.avatarUrl || null,
        id: normalizedPerson.id || normalizedPerson.normalized?.id || personObject?.id || null,
        email: normalizedPerson.email || normalizedPerson.normalized?.email || personObject?.email || null,
        firstName: normalizedPerson.firstName || normalizedPerson.normalized?.firstName || personObject?.firstName || null,
        lastName: normalizedPerson.lastName || normalizedPerson.normalized?.lastName || personObject?.lastName || null,
        username: normalizedPerson.username || normalizedPerson.normalized?.username || personObject?.username || null,
        postTitle: normalizedPerson.postTitle || normalizedPerson.normalized?.postTitle || personObject?.postTitle || null,
        company: normalizedPerson.company || normalizedPerson.normalized?.company || personObject?.company || null,
      };
    } else if (personValue && typeof personValue === 'object') {
      personField = {
        label: personValue.label || personValue.name || personValue.email || 'Unknown',
        avatar: personValue.avatar || personValue.image || personValue.avatarUrl || null,
        avatarUrl: personValue.avatar || personValue.image || personValue.avatarUrl || null,
        id: personValue.id || null,
        email: personValue.email || null,
        firstName: personValue.firstName || null,
        lastName: personValue.lastName || null,
        username: personValue.username || null,
        postTitle: personValue.postTitle || null,
        company: personValue.company || null,
        ...personValue,
      };
    }
  }

  // Get title - check if role "title" exists, otherwise use first text field
  const hasTitleRole = schema?.fields?.some(field => field.role === 'title') || false;
  const titleField = schema?.fields?.find((field) => field.role === 'title');
  const titleTranslationRaw =
    titleField?.name != null ? data?.[titleField.name] : undefined;
  const showTitleTranslation = shouldShowTranslationView(titleTranslationRaw, titleField);
  let title: string | unknown = '';

  if (hasTitleRole) {
    // Use title role value
    title = getValueByRole(schema, data, 'title') || data.name || 'Unknown';
  } else {
    // Find first text field that doesn't have excluded roles (sorted by order)
    const excludedRoles = ['code', 'subtitle', 'description', 'list', 'checklist', 'avatar', 'image', 'icon', 'color', 'url'];
    const textFields = schema?.fields
      ?.filter(field =>
        field.component === 'text' &&
        (!field.role || !excludedRoles.includes(field.role)) &&
        hasDisplayValue(data[field.name])
      )
      .sort((a, b) => (a.order || 999) - (b.order || 999)) || [];

    const firstTextField = textFields[0];

    if (firstTextField) {
      const fieldValue = data[firstTextField.name];
      const primaryText = getPrimaryDisplayString(fieldValue);
      title = primaryText ?? (fieldValue ? String(fieldValue).trim() : (data.name || 'Unknown'));
    } else {
      title = data.name || 'Unknown';
    }
  }

  // Prefer code when headline is empty, "Unknown", or the raw entity id (covers hasTitleRole + missing title)
  const codeStrForTitle =
    getPrimaryDisplayString(codeFieldValue) ??
    (codeFieldValue != null && String(codeFieldValue).trim() !== ''
      ? String(codeFieldValue).trim()
      : '');
  const headline =
    getPrimaryDisplayString(title) ??
    (title != null && String(title).trim() !== '' ? String(title).trim() : '');
  const idStr = data?.id != null ? String(data.id).trim() : '';
  if (
    codeStrForTitle &&
    (!headline || headline === 'Unknown' || (idStr.length > 0 && headline === idStr))
  ) {
    title = codeStrForTitle;
  } else {
    title = headline || 'Unknown';
  }

  // Coerce to a strongly-typed string so downstream consumers (CopyContent/title attrs)
  // receive a guaranteed string. Note: `let title: string | unknown` collapses to `unknown`,
  // so TS will not narrow the `let` itself after the ternary — capture into a new `const`.
  const titleStr: string = typeof title === 'string' ? title : String(title ?? 'Unknown');

  // Truncate title for card/grid view (max 150 characters)
  const MAX_TITLE_LENGTH = 150;
  const truncatedTitle: string = viewMode === 'grid' && titleStr.length > MAX_TITLE_LENGTH
    ? `${titleStr.substring(0, MAX_TITLE_LENGTH).trim()}...`
    : titleStr;


  // Check if entity is incomplete
  const isIncomplete = data.incomplete === true;

  // Check if entity is forced (badge + hover via ForceIcon; not plain text)
  const isForce = data.isForce === true;
  const isTestData = data.isTestData === true;

  const cardConfig = {
    title: viewMode === 'grid' ? truncatedTitle : titleStr, // Use truncated title for grid view
    subtitle: subtitleContent,
    avatarField: getSingleValueByRole(schema, data, 'avatar', data.name) || data.name || 'V',
    statusField: normalizedStatusMetadata.value,
    statusMetadata: normalizedStatusMetadata,
    badgeField: combinedBadgeField,
    badgeValues,
    ratingField: getSingleValueByRole(schema, data, 'rating') || data.rating || 0,
    codeField: codeFieldValue,
    metricsField: data.performanceMetrics || null,
    duedateField,
    personField,
    sections: filteredSections,
    statusOptions,
    isIncomplete
  };

  const urlRoleEntries = getUrlRoleEntries(
    schema,
    data as Record<string, unknown>,
    language,
    defaultLang,
  );
  const urlRoleButtons =
    urlRoleEntries.length > 0 ? (
      <UrlRoleButtons
        schema={schema}
        data={data as Record<string, unknown>}
        language={language}
        defaultLang={defaultLang}
        size="sm"
        variant="outline"
      />
    ) : null;

  const renderFlowAndExtraActions = () => (
    <>
      {extraTitleActions}
      {urlRoleButtons}
      {flowActionControl}
    </>
  );

  const hasTitleSideActions = Boolean(flowActionControl || extraTitleActions || urlRoleButtons);

  const schemaTitleLabel = getSchemaTranslatedSingularName(
    schema,
    language,
    schema?.singular_name || schema?.name || 'Entity',
  );

  const schemaIconName =
    typeof schema?.icon === 'string' && schema.icon.trim() ? schema.icon.trim() : null;

  /** Schema identity badge (icon + label) for the top row start side. */
  const renderSchemaBadge = () => {
    if (!schemaIconName) return null;
    return (
      <motion.div
        className={cardMetaBadgeMotionClass}
        initial={disableAnimation ? false : { opacity: 0, scale: 0.9 }}
        animate={disableAnimation ? false : { opacity: 1, scale: 1 }}
        transition={disableAnimation ? {} : { duration: 0.2 }}
        data-inhibit-dynamic-card-view
        onClick={(e) => e.stopPropagation()}
        onPointerDown={(e) => e.stopPropagation()}
      >
        {renderCardMetaBadge(schemaTitleLabel, {
          color: 'slate',
          icon: schemaIconName,
        })}
      </motion.div>
    );
  };

  const renderEntityCodeHeaderCluster = () => {
    const hasCode = hasCodeField && cardConfig.codeField;
    if (!hasCode) return null;

    // Match purchase-requests / tables: code as visible mono text, not a cyan pill.
    return (
      <span
        className="inline-flex min-w-0 max-w-full items-center"
        data-inhibit-dynamic-card-view
        onClick={(e) => e.stopPropagation()}
        onMouseDown={(e) => e.stopPropagation()}
      >
        <EntityRecordCodeLink
          code={cardConfig.codeField}
          href={recordPageHref}
          highlightQuery={normalizedHighlightQuery}
          stopPropagation
        />
      </span>
    );
  };

  const hasCategoryBadges =
    Boolean(
      cardConfig.badgeField &&
        Array.isArray(cardConfig.badgeValues) &&
        cardConfig.badgeValues.length > 0,
    ) || cardConfig.badgeValues.length > 0;

  /** Status / type / category always sit on the first badge row (not beside Assigned To). */
  const showHeaderRoleBadgesInTopRow = hasRatingField || hasStatusField;

  const showStatusInTopRow =
    hasStatusField &&
    (statusFieldDef || hasStatusGroup) &&
    Boolean(normalizedStatusMetadata.label);

  const showEntityTypeInTopRow =
    hasEntityTypeField && Boolean(normalizedEntityTypeMetadata.label);

  const showEntityCategoryInTopRow =
    hasEntityCategoryField && Boolean(normalizedEntityCategoryMetadata.label);

  const showTopBadgeRow =
    showHeaderRoleBadgesInTopRow ||
    showEntityTypeInTopRow ||
    showEntityCategoryInTopRow ||
    Boolean(schemaIconName) ||
    hasCategoryBadges;

  const badgeRowStopPropagation = {
    onClick: (e: React.MouseEvent) => e.stopPropagation(),
    onMouseDown: (e: React.MouseEvent) => e.stopPropagation(),
    onKeyDown: (e: React.KeyboardEvent) => e.stopPropagation(),
  };

  const cardMetaBadgeClass = 'max-w-full h-auto max-h-none items-center gap-1 whitespace-nowrap';
  const cardMetaBadgeLabelClass = 'min-w-0 max-w-full truncate text-xs text-start';
  const cardMetaBadgeMotionClass = 'min-w-0 max-w-full';

  const renderCardMetaBadge = (
    label: string,
    options: { color?: string; icon?: string },
  ) => (
    <Badge variant={getValidBadgeVariant(options.color)} className={cardMetaBadgeClass}>
      {options.icon ? (
        <IconRenderer iconName={options.icon} className="h-3 w-3 shrink-0 me-1" />
      ) : null}
      <span className={cardMetaBadgeLabelClass}>{label}</span>
    </Badge>
  );

  /** `0` = show every badge (no +N overflow) on card / list / hierarchy surfaces. */
  const cardBadgeLimit = 0;

  const renderCategoryBadges = () => {
    if (cardConfig.badgeField && Array.isArray(cardConfig.badgeValues) && cardConfig.badgeValues.length > 0) {
      return (
        <BadgeViewer
          field={cardConfig.badgeField}
          value={cardConfig.badgeValues}
          maxBadges={cardBadgeLimit}
          className="flex min-w-0 flex-wrap items-center justify-start gap-1.5"
          badgeVariant="default"
          enforceVariant={false}
          animate={!disableAnimation}
          onBadgeClick={badgeValueTargetSchema.size > 0 ? handleBadgeClick : undefined}
          isItemClickable={isBadgeItemClickable}
        />
      );
    }
    if (cardConfig.badgeValues.length > 0) {
      return (
        <BadgeRenderer
          items={cardConfig.badgeValues}
          maxBadges={cardBadgeLimit}
          className="flex min-w-0 flex-wrap items-center justify-start gap-1.5"
          badgeVariant="default"
          animate={!disableAnimation}
          onBadgeClick={badgeValueTargetSchema.size > 0 ? handleBadgeClick : undefined}
          isItemClickable={isBadgeItemClickable}
        />
      );
    }
    return null;
  };

  const renderHeaderRoleBadges = () => (
    <>
      {showStatusInTopRow && (
        <motion.div
          className={cardMetaBadgeMotionClass}
          initial={disableAnimation ? false : { opacity: 0, scale: 0.9 }}
          animate={disableAnimation ? false : { opacity: 1, scale: 1 }}
          transition={disableAnimation ? {} : { duration: 0.2 }}
        >
          {renderCardMetaBadge(normalizedStatusMetadata.label, normalizedStatusMetadata)}
        </motion.div>
      )}
      {hasRatingField && (
        <motion.div
          initial={disableAnimation ? false : { opacity: 0, y: -10 }}
          animate={disableAnimation ? false : { opacity: 1, y: 0 }}
          transition={disableAnimation ? {} : { duration: 0.3 }}
          whileHover={{ x: 2, transition: { duration: 0.15, delay: 0 } }}
        >
          <Rating value={cardConfig.ratingField} size="sm" showValue={true} />
        </motion.div>
      )}
    </>
  );

  const renderEntityTypeBadge = () => {
    if (!showEntityTypeInTopRow) return null;
    return (
      <motion.div
        className={cardMetaBadgeMotionClass}
        initial={disableAnimation ? false : { opacity: 0, scale: 0.9 }}
        animate={disableAnimation ? false : { opacity: 1, scale: 1 }}
        transition={disableAnimation ? {} : { duration: 0.2 }}
      >
        {renderCardMetaBadge(normalizedEntityTypeMetadata.label, normalizedEntityTypeMetadata)}
      </motion.div>
    );
  };

  const renderEntityCategoryBadge = () => {
    if (!showEntityCategoryInTopRow) return null;
    return (
      <motion.div
        className={cardMetaBadgeMotionClass}
        initial={disableAnimation ? false : { opacity: 0, scale: 0.9 }}
        animate={disableAnimation ? false : { opacity: 1, scale: 1 }}
        transition={disableAnimation ? {} : { duration: 0.2 }}
      >
        {renderCardMetaBadge(normalizedEntityCategoryMetadata.label, normalizedEntityCategoryMetadata)}
      </motion.div>
    );
  };

  const cardAvatar = showAvatarInCard ? (
    <motion.div
      initial={disableAnimation ? false : { opacity: 0, scale: 0.8 }}
      animate={disableAnimation ? false : { opacity: 1, scale: 1 }}
      transition={disableAnimation ? {} : { duration: 0.3 }}
      whileHover={disableAnimation ? undefined : { scale: 1.01, transition: { type: 'spring', stiffness: 300, damping: 30 } }}
      className="shrink-0"
    >
      <RoleBasedAvatar
        schema={schema}
        data={data}
        size="lg"
        showBorder={true}
        showShadow={true}
      />
    </motion.div>
  ) : null;

  const hasCodeValue = hasCodeField && Boolean(cardConfig.codeField);
  const hasDueDateValue = hasDuedateField && Boolean(cardConfig.duedateField);
  const hasAssigneeValue = hasPersonField && Boolean(cardConfig.personField);
  const showIncompleteInTopRow = Boolean(cardConfig.isIncomplete);
  /** Badge cluster only — process-flow trigger sits opposite the title. */
  const showStartBadgeCluster =
    Boolean(schemaIconName) ||
    showEntityTypeInTopRow ||
    showEntityCategoryInTopRow ||
    showStatusInTopRow ||
    hasRatingField ||
    showIncompleteInTopRow ||
    hasCategoryBadges;
  /** Badge cluster shown under the title (with subtitle / due / assignee meta row). */
  const showTopRow =
    showTopBadgeRow ||
    showAvatarInCard ||
    showStartBadgeCluster ||
    showIncompleteInTopRow;

  const renderAssigneeCluster = () => {
    if (!hasAssigneeValue || !cardConfig.personField) return null;
    return (
      <div
        className="flex min-w-0 max-w-[7.5rem] shrink-0 items-center gap-1.5 @sm:max-w-[10rem] sm:max-w-44"
        onClick={(e) => e.stopPropagation()}
        onMouseDown={(e) => e.stopPropagation()}
      >
        <AvatarUser
          user={cardConfig.personField}
          avatarType="user"
          size="sm"
          showDialog={true}
        />
        <span
          className="min-w-0 truncate text-xs text-slate-600 dark:text-slate-400"
          title={cardConfig.personField.label}
        >
          {cardConfig.personField.label}
        </span>
      </div>
    );
  };

  const renderBadgeCluster = () => {
    if (!showTopRow) return null;
    return (
      <>
        {cardAvatar}
        {showStartBadgeCluster ? (
          <>
            <OverflowBadgeRow className="min-w-0 max-w-full justify-start">
              {renderSchemaBadge()}
              {renderEntityCategoryBadge()}
              {renderEntityTypeBadge()}
            </OverflowBadgeRow>
            {renderCategoryBadges()}
            {showIncompleteInTopRow ? (
              <Badge variant="warning" className="flex items-center gap-1 px-1.5 py-0.5 shadow-sm">
                <IconRenderer iconName="AlertTriangle" className="h-3 w-3" />
                <span className="text-xs whitespace-nowrap">Incomplete</span>
              </Badge>
            ) : null}
            {renderHeaderRoleBadges()}
          </>
        ) : null}
      </>
    );
  };

  const hasTitleRow = Boolean(cardConfig.title && String(cardConfig.title).trim());
  const hasSubtitleRow = Boolean(cardConfig.subtitle);
  const hasDescriptionRow = Boolean(descriptionContent);
  const hasMetaRow =
    showTopRow || hasSubtitleRow || hasDueDateValue || hasAssigneeValue;

  const showUnifiedLastRow = (hasCardActions || showUserDetails) && !isInDialog;

  const renderUnifiedLastRow = () => {
    if (!showUnifiedLastRow) return null;
    return (
      <motion.div
        className="mt-auto flex w-full min-w-0 flex-wrap items-center justify-end gap-x-2 gap-y-1 border-t border-slate-100 pt-2 dark:border-slate-800"
        initial={disableAnimation ? false : { opacity: 0, y: 4 }}
        animate={disableAnimation ? false : { opacity: 1, y: 0 }}
        transition={disableAnimation ? {} : { duration: 0.2 }}
        onClick={(e) => e.stopPropagation()}
        onMouseDown={(e) => e.stopPropagation()}
        onKeyDown={(e) => e.stopPropagation()}
      >
        {showUserDetails ? (
          <EntityMetadata
            createdAt={data.createdAt}
            createdBy={data.createdBy}
            updatedAt={data.updatedAt}
            updatedBy={data.updatedBy}
            variant="minimal"
            avatarType="user"
            className="min-w-0"
          />
        ) : null}
        {hasCardActions ? (
          <div className="flex shrink-0 flex-wrap items-center justify-end gap-1.5">
            {renderCardActionControls(true)}
          </div>
        ) : null}
      </motion.div>
    );
  };

  const unifiedTitleClass = cn(
    'text-start font-semibold text-slate-900 dark:text-slate-50 transition-colors duration-100 wrap-break-word min-w-0 leading-normal py-0.5',
    isInDialog
      ? 'line-clamp-5 select-text text-sm sm:line-clamp-6 sm:text-base'
      : 'line-clamp-2 text-sm @sm:line-clamp-3 @sm:text-[0.95rem]',
    !isInDialog && 'group-hover:text-slate-900 dark:group-hover:text-slate-100',
  );

  const unifiedSubtitleClass = cn(
    'text-start [&_strong]:text-slate-700 dark:[&_strong]:text-slate-300',
    isInDialog
      ? 'text-xs sm:text-sm text-slate-600 dark:text-slate-300 wrap-break-word select-text'
      : 'text-xs text-slate-500 dark:text-slate-400 truncate',
    !isInDialog &&
      'transition-colors duration-200 group-hover:text-slate-700 dark:group-hover:text-slate-200',
  );

  const unifiedDescriptionClass = cn(
    'text-start wrap-break-word [&_strong]:text-slate-800 dark:[&_strong]:text-slate-200',
    isInDialog
      ? 'text-xs sm:text-sm leading-relaxed text-slate-700 dark:text-slate-200 select-text'
      : 'text-xs text-slate-600 dark:text-slate-300 line-clamp-2 transition-colors duration-200 group-hover:text-slate-800 dark:group-hover:text-slate-100',
  );

  const renderUnifiedPrimaryRows = () => (
    <>
      {/* Title row: [title][copy][code]……[flow actions] */}
      {(hasTitleRow || hasCodeValue || hasTitleSideActions) ? (
        <motion.div
          className="mb-1 flex w-full min-w-0 flex-col gap-1.5 @sm:flex-row @sm:items-start @sm:justify-between @sm:gap-x-2"
          initial={disableAnimation ? false : { opacity: 0, x: 5 }}
          animate={disableAnimation ? false : { opacity: 1, x: 0 }}
          transition={disableAnimation ? {} : { duration: 0.3 }}
        >
          <div className="flex min-w-0 flex-1 flex-wrap items-center gap-1.5 @sm:pe-1">
            {leadingTitleIcon}
            {hasTitleRow ? (
              <div className="flex min-w-0 max-w-full items-center gap-1">
                <motion.h3
                  dir="auto"
                  className={unifiedTitleClass}
                  whileHover={isInDialog ? undefined : { x: 2, transition: { duration: 0.15, delay: 0 } }}
                  title={titleStr}
                >
                  {renderHighlightedText(cardConfig.title, normalizedHighlightQuery)}
                </motion.h3>
                <span
                  onClick={(e) => e.stopPropagation()}
                  onMouseDown={(e) => e.stopPropagation()}
                  onKeyDown={(e) => e.stopPropagation()}
                  className="shrink-0"
                >
                  <CopyContent
                    content={cardConfig.title}
                    iconClassName={ENTITY_RECORD_ACTION_ICON_CLASS}
                    className={ENTITY_RECORD_ACTION_BUTTON_CLASS}
                  />
                </span>
                {isForce ? (
                  <span
                    className="shrink-0"
                    onClick={(e) => e.stopPropagation()}
                    onMouseDown={(e) => e.stopPropagation()}
                  >
                    <ForceIcon
                      isForce
                      size="md"
                      {...getForceIconRowProps(data as Record<string, unknown>)}
                    />
                  </span>
                ) : null}
                {isTestData ? (
                  <span
                    className="shrink-0"
                    onClick={(e) => e.stopPropagation()}
                    onMouseDown={(e) => e.stopPropagation()}
                  >
                    <TestDataIcon isTestData size="md" />
                  </span>
                ) : null}
                {showTitleTranslation ? (
                  <TranslationViewInline
                    rawValue={titleTranslationRaw}
                    field={titleField}
                    fieldLabel={titleField?.label}
                    isTextarea={
                      titleField?.component === 'textarea' ||
                      titleField?.component === 'markdown' ||
                      titleField?.component === 'markdown-input'
                    }
                  />
                ) : null}
              </div>
            ) : null}
            {hasCodeValue ? renderEntityCodeHeaderCluster() : null}
          </div>
          {hasTitleSideActions ? (
            <div
              className="flex w-full shrink-0 flex-wrap items-center justify-end gap-1.5 @sm:w-auto"
              onClick={(e) => e.stopPropagation()}
              onMouseDown={(e) => e.stopPropagation()}
              onKeyDown={(e) => e.stopPropagation()}
            >
              {renderFlowAndExtraActions()}
            </div>
          ) : null}
        </motion.div>
      ) : null}

      {/* Meta row: [badges][subtitle]……[due date][assigned to] */}
      {hasMetaRow ? (
        <motion.div
          className="mb-1.5 flex w-full min-w-0 flex-col gap-1.5 @sm:flex-row @sm:flex-wrap @sm:items-center @sm:justify-between @sm:gap-x-2"
          initial={disableAnimation ? false : { opacity: 0, x: 5 }}
          animate={disableAnimation ? false : { opacity: 1, x: 0 }}
          transition={disableAnimation ? {} : { duration: 0.3 }}
          {...badgeRowStopPropagation}
        >
          <div className="flex min-w-0 flex-1 flex-wrap items-center gap-1.5">
            {renderBadgeCluster()}
            {hasSubtitleRow ? (
              <p
                dir="auto"
                className={cn(
                  unifiedSubtitleClass,
                  'min-w-0 max-w-full',
                  !isInDialog && 'truncate leading-normal',
                )}
              >
                {cardConfig.subtitle}
              </p>
            ) : null}
          </div>
          <div className="flex w-full shrink-0 flex-wrap items-center justify-start gap-1.5 @sm:ms-auto @sm:w-auto @sm:justify-end">
            {hasDueDateValue && cardConfig.duedateField ? (
              <div className="min-w-0 max-w-full">{renderCardDueDate(cardConfig.duedateField)}</div>
            ) : null}
            {renderAssigneeCluster()}
          </div>
        </motion.div>
      ) : null}

      {/* Description on its own line */}
      {hasDescriptionRow ? (
        <motion.div
          initial={disableAnimation ? false : { opacity: 0, y: 5 }}
          animate={disableAnimation ? false : { opacity: 1, y: 0 }}
          transition={disableAnimation ? {} : { duration: 0.3 }}
          className="mb-2 w-full"
          whileHover={isInDialog ? undefined : { x: 2, transition: { duration: 0.15 } }}
        >
          <p dir="auto" className={unifiedDescriptionClass}>
            {descriptionContent}
          </p>
        </motion.div>
      ) : null}
    </>
  );

  const isInteractiveSurface =
    !isInDialog && (!disableAnimation || enableInteractiveHover);

  const cardClasses = cn(
    'group min-w-0',
    !isInDialog && 'h-full',
    isInDialog && 'select-text',
    DYNAMIC_CARD_SURFACE_RADIUS,
    isInteractiveSurface && 'cursor-pointer',
    viewMode === 'list' && 'w-full',
    className
  );

  if (cardVariant === 'kanban') {
    return (
      <motion.div
        initial={disableAnimation ? false : isNewlyAdded ? { opacity: 0, y: 12, scale: 0.98 } : { opacity: 0, y: 8 }}
        animate={disableAnimation ? false : { opacity: 1, y: 0, scale: 1 }}
        transition={disableAnimation ? {} : { duration: isNewlyAdded ? 0.35 : 0.2 }}
        className={cn(
          DYNAMIC_CARD_SURFACE_RADIUS,
          'relative min-w-0 border border-slate-300/90 bg-gradient-to-br from-white via-white to-slate-50/90 p-2.5 shadow-[0_1px_2px_rgba(15,23,42,0.05),0_10px_28px_-14px_rgba(15,23,42,0.16)] sm:p-3 dark:border-white/[0.08] dark:bg-none dark:bg-[#14101c] dark:shadow-none',
          kanbanDragging &&
            'border-slate-400/70 bg-slate-50 ring-1 ring-slate-300/50 dark:border-white/20 dark:bg-white/[0.06] dark:ring-white/10',
          getRealtimeNewItemHighlightClass(isNewlyAdded),
          isNewlyAdded && 'overflow-hidden',
          className
        )}
      >
        {isNewlyAdded ? <span className={getRealtimeNewItemBadgeClass()}>New</span> : null}
        <div
          role={isInDialog ? undefined : 'button'}
          tabIndex={isInDialog ? -1 : 0}
          className={cn(!isInDialog && 'cursor-pointer')}
          onPointerDown={(e) => {
            if (isInDialog || e.button !== 0) {
              cardPointerOriginRef.current = null;
              return;
            }
            cardPointerOriginRef.current = cardSurfacePointerOriginFromEvent(e);
          }}
          onClick={(e) => {
            if (isInDialog) return;
            const origin = cardPointerOriginRef.current;
            cardPointerOriginRef.current = null;
            if (shouldIgnoreCardSurfaceClick(e.target)) return;
            if (e.target instanceof Element && e.target.closest(INHIBIT_DYNAMIC_CARD_VIEW_SELECTOR)) {
              return;
            }
            if (hasMeaningfulTextSelection()) return;
            if (cardSurfaceClickExceededMoveThreshold(origin, e)) return;
            if (onView) onView(data);
          }}
          onKeyDown={(e: KeyboardEvent) => {
            if (isInDialog) return;
            if (shouldIgnoreCardSurfaceClick(e.target)) return;
            if (e.target instanceof Element && e.target.closest(INHIBIT_DYNAMIC_CARD_VIEW_SELECTOR)) {
              return;
            }
            if ((e.key === 'Enter' || e.key === ' ') && onView) {
              e.preventDefault();
              onView(data);
            }
          }}
        >
          <div className="mb-1 flex min-w-0 items-start gap-1.5 sm:gap-2">
            {kanbanDragHandle}
            <h4
              dir="auto"
              className="line-clamp-3 min-w-0 flex-1 py-0.5 text-start text-[13px] font-medium leading-normal text-slate-800 dark:text-slate-200"
            >
              {renderHighlightedText(cardConfig.title, normalizedHighlightQuery)}
            </h4>
            {isForce ? (
              <span
                className="shrink-0"
                onClick={(e) => e.stopPropagation()}
                onMouseDown={(e) => e.stopPropagation()}
              >
                <ForceIcon
                  isForce
                  size="sm"
                  {...getForceIconRowProps(data as Record<string, unknown>)}
                />
              </span>
            ) : null}
            {isTestData ? (
              <span
                className="shrink-0"
                onClick={(e) => e.stopPropagation()}
                onMouseDown={(e) => e.stopPropagation()}
              >
                <TestDataIcon isTestData size="sm" />
              </span>
            ) : null}
            {showTitleTranslation ? (
              <TranslationViewInline
                rawValue={titleTranslationRaw}
                field={titleField}
                fieldLabel={titleField?.label}
                isTextarea={
                  titleField?.component === 'textarea' ||
                  titleField?.component === 'markdown' ||
                  titleField?.component === 'markdown-input'
                }
              />
            ) : null}
          </div>
          {hasDuedateField && cardConfig.duedateField ? (
            <div className="mb-2 w-full min-w-0">{renderCardDueDate(cardConfig.duedateField)}</div>
          ) : null}
          {cardConfig.subtitle ? (
            <p
              dir="auto"
              className="mb-2 line-clamp-2 text-start text-xs text-slate-500 dark:text-slate-400"
            >
              {cardConfig.subtitle}
            </p>
          ) : null}
          {(showEntityCategoryInTopRow || showEntityTypeInTopRow || showStatusInTopRow) ? (
            <div className="mb-2 flex w-full min-w-0 flex-wrap items-center gap-1">
              {showEntityCategoryInTopRow
                ? renderCardMetaBadge(
                    normalizedEntityCategoryMetadata.label,
                    normalizedEntityCategoryMetadata,
                  )
                : null}
              {showEntityTypeInTopRow
                ? renderCardMetaBadge(
                    normalizedEntityTypeMetadata.label,
                    normalizedEntityTypeMetadata,
                  )
                : null}
              {showStatusInTopRow
                ? renderCardMetaBadge(normalizedStatusMetadata.label, normalizedStatusMetadata)
                : null}
            </div>
          ) : null}
          <div
            className="flex w-full justify-end"
            onClick={(e) => e.stopPropagation()}
            onMouseDown={(e) => e.stopPropagation()}
            onKeyDown={(e) => e.stopPropagation()}
          >
            {cardConfig.badgeField && Array.isArray(cardConfig.badgeValues) && cardConfig.badgeValues.length > 0 ? (
              <BadgeViewer
                field={cardConfig.badgeField}
                value={cardConfig.badgeValues}
                maxBadges={0}
                className="w-full justify-end"
                badgeVariant="default"
                enforceVariant={false}
                animate={!disableAnimation}
                onBadgeClick={badgeValueTargetSchema.size > 0 ? handleBadgeClick : undefined}
                isItemClickable={isBadgeItemClickable}
              />
            ) : null}
          </div>
          {hasCardActions && (
            <motion.div
              className="mt-2 flex min-w-0 flex-wrap items-center justify-between gap-2"
              onClick={(e) => e.stopPropagation()}
              onMouseDown={(e) => e.stopPropagation()}
            >
              {kanbanCodeSlot ?? (hasCodeField && cardConfig.codeField ? (
                <EntityRecordCodeLink
                  code={cardConfig.codeField}
                  href={recordPageHref}
                  highlightQuery={normalizedHighlightQuery}
                  stopPropagation
                />
              ) : null)}
              <div className="ms-auto flex shrink-0 flex-wrap items-center justify-end gap-1.5">
                {renderCardActionControls(true)}
              </div>
            </motion.div>
          )}
        </div>
      </motion.div>
    );
  }

  return (
    <motion.div
      initial={disableAnimation ? false : isNewlyAdded ? { opacity: 0, y: 12, scale: 0.985 } : { opacity: 0, y: 8 }}
      animate={disableAnimation ? false : { opacity: 1, y: 0, scale: 1 }}
      transition={
        disableAnimation
          ? {}
          : isNewlyAdded
            ? { duration: 0.38, ease: 'easeOut' }
            : {
            duration: 0.3,
            delay: Math.min(
              index * UI_PARAMS.CARD_INDEX_DELAY.STEP,
              UI_PARAMS.CARD_INDEX_DELAY.MAX
            ),
            ease: 'easeOut',
          }
      }
      className={cn(
        cardClasses,
        getRealtimeNewItemHighlightClass(isNewlyAdded),
        'relative',
        isNewlyAdded && 'overflow-hidden',
        isInDialog && 'focus:outline-none focus-visible:outline-none'
      )}
      role={isInDialog ? undefined : 'button'}
      tabIndex={isInDialog ? -1 : 0}
      onPointerDown={(e) => {
        if (isInDialog || e.button !== 0) {
          cardPointerOriginRef.current = null;
          return;
        }
        cardPointerOriginRef.current = cardSurfacePointerOriginFromEvent(e);
      }}
      onClick={(e) => {
        if (isInDialog) {
          // In dialog mode, clicking the card itself should not trigger view navigation
          return;
        }
        const origin = cardPointerOriginRef.current;
        cardPointerOriginRef.current = null;
        if (hasMeaningfulTextSelection()) return;
        if (shouldIgnoreCardSurfaceClick(e.target)) return;
        if (e.target instanceof Element && e.target.closest(INHIBIT_DYNAMIC_CARD_VIEW_SELECTOR)) {
          return;
        }
        // Ignore press+drag (and hit-target shifts from old scale effects).
        if (cardSurfaceClickExceededMoveThreshold(origin, e)) return;
        e.preventDefault();
        e.stopPropagation();
        if (onView) {
          requestAnimationFrame(() => {
            onView(data);
          });
        }
      }}
      aria-label={`Vendor card for ${cardConfig.title}`}
    >
      {isNewlyAdded && !isInDialog ? (
        <span className={getRealtimeNewItemBadgeClass()}>New</span>
      ) : null}
      <CardWrapper
        config={{
          id: `dynamic-card-${data.id || index}`,
          name: `Dynamic Card ${cardConfig.title}`,
          styling: { variant: 'default', size: 'md' },
          behavior: {
            hoverable: isInteractiveSurface,
            clickable: isInteractiveSurface,
          }
        }}
        className={cn(
          isInDialog && 'flex min-h-0 w-full flex-col',
          isInDialog
            ? cn(
                'overflow-visible',
                DYNAMIC_CARD_SURFACE_RADIUS,
                !className?.includes('border-none') && !className?.includes('border ') && 'border',
                isIncomplete
                  ? 'border-amber-400/90 bg-amber-50/50 shadow-[0_1px_2px_rgba(15,23,42,0.05),0_10px_28px_-14px_rgba(15,23,42,0.16)] dark:border-amber-500/45 dark:bg-amber-950/20 dark:shadow-none'
                  : cn(
                      'border-slate-300/90 bg-gradient-to-br from-white via-white to-slate-50/90 shadow-[0_1px_2px_rgba(15,23,42,0.05),0_10px_28px_-14px_rgba(15,23,42,0.16)]',
                      'dark:border-white/[0.08] dark:bg-none dark:bg-[#14101c] dark:shadow-none',
                    ),
              )
            : isInteractiveSurface
              ? getDynamicCardSurfaceShellClassName({
                  isIncomplete,
                  className: !className?.includes('border-none') ? className : undefined,
                })
              : cn(
                  'h-full bg-gradient-to-br from-white via-white to-slate-50/90 dark:bg-none dark:bg-[#14101c]',
                  DYNAMIC_CARD_SURFACE_RADIUS,
                  'shadow-[0_1px_2px_rgba(15,23,42,0.05),0_10px_28px_-14px_rgba(15,23,42,0.16)] dark:shadow-none',
                  !className?.includes('border-none') && !className?.includes('border ') && 'border',
                  isIncomplete
                    ? 'border-amber-400/90 bg-amber-50/40 dark:border-amber-500/55 dark:bg-amber-950/20'
                    : 'border-slate-300/90 dark:border-white/[0.08]',
                  className,
                ),
          className?.includes('border-none')
            ? 'focus-within:ring-0 border-none'
            : isInDialog && 'focus-within:ring-0',
        )}
        onKeyDown={(e: KeyboardEvent) => {
          if (isInDialog) return;
          const target = e.target as HTMLElement | null;
          if (target?.closest?.(INHIBIT_DYNAMIC_CARD_VIEW_SELECTOR)) return;
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            e.stopPropagation();
            if (onView) onView(data);
          }
        }}
      >
        {isInteractiveSurface ? (
          <div
            aria-hidden
            className={getInteractiveSurfaceAccentClassName(
              viewMode === 'list' ? 'edge' : 'hairline',
            )}
          />
        ) : null}
        <CardContent className={cn(
          // @container for title/meta/section @sm: queries; padding stays viewport-based
          // (container variants cannot target the same element as @container)
          '@container flex min-w-0 flex-col',
          isInDialog
            ? 'min-h-0 w-full p-3 sm:p-4 md:p-5'
            : 'h-full p-2.5 sm:p-3 md:p-4',
        )}>
          {viewMode === 'grid' ? (
            <>
              {renderUnifiedPrimaryRows()}

              {Array.isArray(data?.[RELATION_CALCULATION_SUMMARIES_KEY]) &&
                (data[RELATION_CALCULATION_SUMMARIES_KEY] as unknown[]).length > 0 && (
                  <motion.div
                    initial={disableAnimation ? false : { opacity: 0, y: 4 }}
                    animate={disableAnimation ? false : { opacity: 1, y: 0 }}
                    transition={disableAnimation ? {} : { duration: 0.25 }}
                    className="mb-2 w-full"
                  >
                    <RelationCalculationsSummary
                      summaries={data[RELATION_CALCULATION_SUMMARIES_KEY]}
                      language={language}
                      defaultLang={getDefaultLanguage()}
                      targetSchemasById={relationTargetSchemasById}
                      compact
                      wrapDirection="row"
                      aggregationInTitle
                    />
                  </motion.div>
                )}

              {/* Dialog has no action footer — keep user metadata under the header block. */}
              {isInDialog && showUserDetails ? (
                <motion.div
                  initial={disableAnimation ? false : { opacity: 0, x: 5 }}
                  animate={disableAnimation ? false : { opacity: 1, x: 0 }}
                  transition={disableAnimation ? {} : { duration: 0.3 }}
                  className="mt-1.5 mb-2 border-t border-slate-100 pt-1.5 dark:border-slate-800"
                >
                  <EntityMetadata
                    createdAt={data.createdAt}
                    createdBy={data.createdBy}
                    updatedAt={data.updatedAt}
                    updatedBy={data.updatedBy}
                    variant="compact"
                    avatarType="user"
                  />
                </motion.div>
              ) : null}

              {/* Graph fields: full width in card dialog (same as detail / DynamicInfoCard) */}
              {isInDialog &&
                schema.fields
                  ?.filter((f) => f.component === 'graph')
                  .map((field) => {
                    const raw = data[field.name];
                    const gid = resolveGraphFieldId(raw);
                    if (!gid) return null;
                    const fieldLabel =
                      resolveDisplayedFieldLabel(field, schema, language, getDefaultLanguage()) ||
                      resolveDisplayLabel(field.label) ||
                      field.name;
                    return (
                      <motion.div
                        key={field.id ?? field.name}
                        initial={disableAnimation ? false : { opacity: 0, y: 5 }}
                        animate={disableAnimation ? false : { opacity: 1, y: 0 }}
                        transition={disableAnimation ? {} : { duration: 0.3 }}
                        className="w-full min-w-0 max-w-full mb-2"
                        onClick={(e) => e.stopPropagation()}
                        onMouseDown={(e) => e.stopPropagation()}
                        onKeyDown={(e) => e.stopPropagation()}
                      >
                        <p className="text-xs font-medium text-slate-700 dark:text-slate-200 mb-1">
                          {fieldLabel}
                        </p>
                        <div className="w-full min-w-0">
                          {formatFieldValue(
                            field,
                            raw,
                            data,
                            false,
                            normalizedHighlightQuery,
                            schema,
                          )}
                        </div>
                      </motion.div>
                    );
                  })}

              {/* Barcode scanner: collapsed summary; full list in dialog on click */}
              {isInDialog &&
                schema.fields
                  ?.filter((f) => {
                    const key = (f.component || '').toString().toLowerCase().replace(/_/g, '-');
                    return key === 'barcode-scanner' || key === 'barcodescanner';
                  })
                  .map((field) => {
                    const raw = data[field.name];
                    if (
                      raw == null ||
                      raw === '' ||
                      (Array.isArray(raw) && raw.length === 0)
                    ) {
                      return null;
                    }
                    const fieldLabel =
                      resolveDisplayedFieldLabel(field, schema, language, getDefaultLanguage()) ||
                      resolveDisplayLabel(field.label) ||
                      field.name;
                    return (
                      <motion.div
                        key={field.id ?? field.name}
                        initial={disableAnimation ? false : { opacity: 0, y: 5 }}
                        animate={disableAnimation ? false : { opacity: 1, y: 0 }}
                        transition={disableAnimation ? {} : { duration: 0.3 }}
                        className="w-full min-w-0 max-w-full mb-2"
                        onClick={(e) => e.stopPropagation()}
                        onMouseDown={(e) => e.stopPropagation()}
                        onKeyDown={(e) => e.stopPropagation()}
                      >
                        <p className="text-xs font-medium text-slate-700 dark:text-slate-200 mb-1">
                          {fieldLabel}
                        </p>
                        <div className="w-full min-w-0">
                          {formatFieldValue(
                            field,
                            raw,
                            data,
                            false,
                            normalizedHighlightQuery,
                            schema,
                            cardFieldFormatOptions,
                          )}
                        </div>
                      </motion.div>
                    );
                  })}

              {/* Performance Metrics */}
              {Array.isArray(cardConfig.metricsField) && cardConfig.metricsField.length > 0 && (
                <motion.div
                  initial={disableAnimation ? false : { opacity: 0, y: 10 }}
                  animate={disableAnimation ? false : { opacity: 1, y: 0 }}
                  transition={disableAnimation ? {} : { duration: 0.3 }}
                  className="w-full mb-2 border-t border-slate-100 dark:border-slate-800 pt-2 mt-2"
                >
                  <div className="text-xs text-slate-500 dark:text-slate-400 mb-1">Performance:</div>
                  <DynamicMetricRenderer
                    metrics={cardConfig.metricsField}
                    maxMetrics={maxMetrics}
                    className="w-full"
                    animate={!disableAnimation}
                  />
                </motion.div>
              )}

              {/* Separator after metrics */}
              {Array.isArray(cardConfig.metricsField) && cardConfig.metricsField.length > 0 && (
                <div className="w-full border-t border-slate-100 dark:border-slate-800 mb-3"></div>
              )}

              {/* Definition of Done / checklists (assignee + due date live in header rows) */}
              {listLikeRoleSections}

              {/* Content Sections — @container on CardContent drives @sm: for narrow grid cards */}
              <div className={cn('min-w-0 flex-1', isInDialog && 'min-h-0')}>
                <motion.div
                  className={cn(
                    'grid min-w-0 text-xs',
                    filteredSections.length === 1
                      ? 'grid-cols-1 gap-3 @sm:gap-4'
                      : isInDialog
                        ? 'grid-cols-1 gap-3 sm:gap-4 md:grid-cols-2'
                        : 'grid-cols-1 gap-3 @sm:grid-cols-2 @sm:gap-4',
                  )}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.2 }}
                >
                  {filteredSections.map((section, index) => (
                    <div
                      key={section.id || `section-${index}`}
                      className={cn(
                        'min-w-0 overflow-hidden',
                        section.colSpan === 2
                          ? isInDialog
                            ? 'col-span-1 md:col-span-2'
                            : 'col-span-1 @sm:col-span-2'
                          : 'col-span-1',
                      )}
                    >
                      {renderCardSection({
                        section,
                        schema,
                        data,
                        maxMetrics,
                        onBadgeNavigate: handleNavigateToEntity,
                        language,
                        formatFieldValueOptions: cardFieldFormatOptions,
                      })}
                    </div>
                  ))}
                </motion.div>
              </div>
            </>
          ) : (
            <div className="flex w-full min-w-0 flex-col gap-1.5">
              {renderUnifiedPrimaryRows()}

              <div className="min-w-0 flex-1">
                  {Array.isArray(data?.[RELATION_CALCULATION_SUMMARIES_KEY]) &&
                    (data[RELATION_CALCULATION_SUMMARIES_KEY] as unknown[]).length > 0 && (
                      <motion.div
                        initial={disableAnimation ? false : { opacity: 0, y: 4 }}
                        animate={disableAnimation ? false : { opacity: 1, y: 0 }}
                        transition={disableAnimation ? {} : { duration: 0.25 }}
                        className="mb-2 w-full"
                      >
                        <RelationCalculationsSummary
                          summaries={data[RELATION_CALCULATION_SUMMARIES_KEY]}
                          language={language}
                          defaultLang={getDefaultLanguage()}
                          targetSchemasById={relationTargetSchemasById}
                          compact
                          wrapDirection="row"
                          aggregationInTitle
                        />
                      </motion.div>
                    )}
                  {isInDialog && showUserDetails ? (
                    <motion.div
                      initial={disableAnimation ? false : { opacity: 0, x: 5 }}
                      animate={disableAnimation ? false : { opacity: 1, x: 0 }}
                      transition={disableAnimation ? {} : { duration: 0.3 }}
                      className="mt-1 border-t border-slate-100 pt-1 dark:border-slate-800"
                    >
                      <EntityMetadata
                        createdAt={data.createdAt}
                        createdBy={data.createdBy}
                        updatedAt={data.updatedAt}
                        updatedBy={data.updatedBy}
                        variant="compact"
                        avatarType="user"
                      />
                    </motion.div>
                  ) : null}
                </div>

              {hasListLikeRole && (
                <div
                  className="w-full mt-1.5 space-y-1"
                  onClick={(e) => e.stopPropagation()}
                  onMouseDown={(e) => e.stopPropagation()}
                  onKeyDown={(e) => e.stopPropagation()}
                >
                  {listLikeRoleSections}
                </div>
              )}
            </div>
          )}
          {renderUnifiedLastRow()}
        </CardContent>
      </CardWrapper>
    </motion.div>
  );
};

DynamicCardRenderer.displayName = 'DynamicCardRenderer';
