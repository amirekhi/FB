// Dynamic Detail Page Renderer
// Renders detail pages dynamically based on schema metadata

'use client';

import { motion } from 'framer-motion';
import React from 'react';
import dynamic from 'next/dynamic';
import { RefreshCw, LayoutList, Loader2 } from 'lucide-react';
import { Button } from '../../../components/ui/button';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '../../../components/ui/tooltip';
import { EntityRowActionsCell } from './EntityRowActionsCell';
import { AvatarUser } from './AvatarUser';
import { Badge } from '../../../components/ui/badge';
import { GridBuilder } from '../../layout/grid-builder';
import { FormSchema, DetailPageSection, QuickAction } from '@/gradian-ui/schema-manager/types/form-schema';
import { ComponentRenderer } from './ComponentRenderer';
import { resolveFieldById, getFieldsByRole } from '../../form-builder/form-elements/utils/field-resolver';
import {
  formatLabeledSubtitleFieldSegment,
  mergePickerCompanionValue,
  resolveRoleFieldLabel,
  subtitleFieldCanRenderAsBadge,
} from '@/gradian-ui/form-builder/form-elements/utils/role-field-display';
import { getValueByRole, getSingleValueByRole, getArrayValuesByRole, RoleBasedAvatar, schemaHasAvatarLikeDisplay } from '../utils';
import { resolveEntityCodeDisplayValue } from '../utils/entity-code-display.util';
import { getDisplayStrings, getPrimaryDisplayString } from '../utils/value-display';
import { IconRenderer } from '@/gradian-ui/shared/utils/icon-renderer';
import { getBadgeConfig, getValidBadgeVariant } from '../utils';
import {
  hasSystemGroupBadgeConfigured,
  resolveSystemGroupBadgeMetadata,
} from '@/gradian-ui/data-display/utils/resolve-system-group-badge.util';
import { useSystemGroupBadgeOptions } from '@/gradian-ui/data-display/hooks/useSystemGroupBadgeOptions';
import type { BadgeOption } from '@/gradian-ui/form-builder/form-elements/utils/badge-utils';
import { cn } from '../../shared/utils';
import { getDefaultSections } from '../../schema-manager/utils/badge-utils';
import { DynamicQuickActions } from './DynamicQuickActions';
import { Rating } from '../../form-builder/form-elements/components/Rating';
import { Countdown } from '../../form-builder/form-elements/components/Countdown';
import { CopyContent } from '../../form-builder/form-elements/components/CopyContent';
import { TestDataIcon } from '../../form-builder/form-elements/components/TestDataIcon';
import { OverflowTooltip } from '@/gradian-ui/shared/components/OverflowTooltip';
import { EntityRecordCodeLink } from './EntityRecordCodeLink';
import { CrudSourceParentSection } from './CrudSourceParentSection';
import {
  isCrudSourceChildSchema,
  isEntityDirectEditBlockedByCrudSource,
  parseCrudSourceInstanceStamp,
} from '@/gradian-ui/schema-manager/utils/crud-source-schema.util';
import { useState, useCallback, useEffect, useMemo, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { useBackIcon } from '@/gradian-ui/shared/hooks/use-back-icon';
import { getT, getDefaultLanguage, resolveDisplayLabel } from '@/gradian-ui/shared/utils/translation-utils';
import { TRANSLATION_KEYS } from '@/gradian-ui/shared/translations';
import { getEntityPrintUrl } from '@/gradian-ui/printout/printout-schema/utils/get-schema-print-url';
import { useLanguageStore } from '@/stores/language.store';
import { Skeleton } from '../../../components/ui/skeleton';
import Link from 'next/link';
import { loggingCustom } from '@/gradian-ui/shared/utils/logging-custom';
import { LogType } from '@/gradian-ui/shared/configs/log-config';
import { apiRequest } from '@/gradian-ui/shared/utils/api';
import { normalizeSchemaPermissions } from '@/gradian-ui/shared/utils/schema-permissions';
import { filterProcessVersionLifecycleQuickActions } from '@/gradian-ui/data-display/utils/surface-quick-actions';
import { ensureCmrChangeAssessmentQuickAction } from '@/domains/eqms/utils/cmr-change-assessment-quick-action.util';
import { useSharedSchemaRecordMutationAccess } from '@/gradian-ui/shared/hooks/use-shared-schema-record-mutation-access';
import { canMutateSharedSchemaRecord } from '@/gradian-ui/shared/utils/record-ownership.util';
import { schemaUiCapabilities } from '@/gradian-ui/shared/utils/schema-access-mappings.util';
import { getSchemasWithClientCache } from '@/gradian-ui/schema-manager/utils/client-schema-cache';
import { cacheSchemaClientSide } from '@/gradian-ui/schema-manager/utils/schema-client-cache';
import { QueryClientContext } from '@tanstack/react-query';
import { RepeatingTableRendererConfig } from '@/gradian-ui/schema-manager/types/form-schema';
import { normalizeOptionArray } from '../../form-builder/form-elements/utils/option-normalizer';
import { isReferenceEntityFeatureConfigured } from '@/gradian-ui/form-builder/utils/reference-entity-system-section.util';
import { RELATION_TYPE_HAS_REFERENCE_ENTITY } from '@/gradian-ui/shared/domain/utils/system-section-outgoing-relation-kinds.util';
import { resolvePickerItemRawTitleChain } from '@/gradian-ui/form-builder/form-elements/utils/picker-item-title';
import { toast } from '@/components/ui/sonner';
import { EntityMetadata } from './CreateUpdateDetail';
import { BadgeViewer } from '../../form-builder/form-elements/utils/badge-viewer';
import { resolveBadgeEntityPageUrl } from '@/gradian-ui/data-display/table/utils/badge-entity-navigation.util';
import { CardWrapper, CardHeader, CardContent, CardTitle } from '../card/components/CardWrapper';
import { EndLine } from '../../layout/end-line/components/EndLine';
import { EntityNotFound } from '@/gradian-ui/schema-manager/components';
import { AccessDenied } from '@/gradian-ui/schema-manager/components/AccessDenied';
import {
  buildSchemaAccessDeniedCheck,
  isSchemaAccessDenied,
} from '@/gradian-ui/shared/utils/schema-access-denied.util';
import { getSchemaTranslatedSingularName, getSchemaTranslatedPluralName, getSectionTranslatedTitle, getSectionTranslatedDescription } from '@/gradian-ui/schema-manager/utils/schema-utils';
import { resolveEntitySystemFieldLabel } from '@/gradian-ui/shared/utils/entity-system-field-label';
import { getDiscussionCount } from '../utils';
import { useUserStore } from '@/stores/user.store';
import { useEffectiveAclIdentity } from '@/gradian-ui/shared/hooks/use-effective-acl-identity';
import { useProcessFlowRecordEditAccess } from '@/gradian-ui/process-flow-admin/hooks/use-process-flow-record-edit-access';
import { useProcessFlowStepDetailDrawer } from '@/gradian-ui/process-flow-admin/hooks/use-process-flow-step-detail-drawer';
import {
  useEnsureProcessFlowEligibility,
  useIsProcessFlowEligible,
} from '@/domains/process-flow/hooks/useProcessFlowEligibility';
import { useRecordContentTypeViewOverlays } from '@/gradian-ui/data-display/hooks/use-record-content-type-view-overlays';
import { applyContentTypeOverlaysToSections } from '@/gradian-ui/data-display/utils/apply-content-type-overlays-to-sections';
import { getDetailPageExtraMetadataFields } from '@/gradian-ui/data-display/utils/detail-page-extra-metadata';
import { normalizeDueDateForDisplay } from '@/gradian-ui/data-display/table/utils/due-date-table-display';
import { useFeatureEnabled } from '@/domains/auth/hooks/useFeatureAccess';
import { useFeatureAccessStore } from '@/stores/feature-access.store';
import { KEY_VALUE_DATA_SCHEMA_ID } from '@/gradian-ui/shared/constants/key-value-relations.constants';
import { isDetailAutoTableExcludedSchema } from '@/gradian-ui/data-display/constants/detail-auto-table-excluded-schemas';
import { KeyValueDataDetailSection } from './KeyValueDataDetailSection';
import { KeyValueDataBasicInfoSection } from './KeyValueDataBasicInfoSection';
import {
  DetailPageHeroBanner,
  DETAIL_PAGE_CARD_CLASS,
  DETAIL_PAGE_CARD_HEADER_CLASS,
  DETAIL_PAGE_PANEL_CLASS,
  DETAIL_PAGE_SURFACE_RADIUS,
} from './DetailPageHeroBanner';
import { getPageTitle, getPageSubtitle } from './detail-page-title.util';
import { ExternalNodeLookupSourceLine } from './ExternalNodeLookupSourceLine';

export { getPageTitle, getPageSubtitle };

type DetailToolbarBusyKey = 'back' | 'view-list' | 'refresh' | 'edit' | 'delete';

/** Keep locked briefly so rapid re-clicks cannot stack before navigation / parent loading kicks in. */
const DETAIL_TOOLBAR_BUSY_LOCK_MS = 400;

const FormModal = dynamic(
  () =>
    import('@/gradian-ui/form-builder/components/FormModal').then((m) => ({
      default: m.FormModal,
    })),
  { ssr: false },
);
const AuditTrailDialog = dynamic(
  () =>
    import('@/gradian-ui/form-builder/components/AuditTrailDialog').then((m) => ({
      default: m.AuditTrailDialog,
    })),
  { ssr: false },
);
const DiscussionsDialog = dynamic(
  () =>
    import('@/gradian-ui/communication/discussion/components/DiscussionsDialog').then((m) => ({
      default: m.DiscussionsDialog,
    })),
  { ssr: false },
);
const EntityRelationsGraphDialog = dynamic(
  () =>
    import('@/gradian-ui/data-display/graph-navigator/components/EntityRelationsGraphDialog').then(
      (m) => ({ default: m.EntityRelationsGraphDialog }),
    ),
  { ssr: false },
);
const WhiteboardsListDialog = dynamic(
  () =>
    import('@/domains/whiteboard/components/WhiteboardsListDialog').then((m) => ({
      default: m.WhiteboardsListDialog,
    })),
  { ssr: false },
);
const ProcessFlowRecordActions = dynamic(
  () =>
    import('@/gradian-ui/process-flow-admin/components/ProcessFlowRecordActions').then((m) => ({
      default: m.ProcessFlowRecordActions,
    })),
  { ssr: false },
);
const ProcessFlowInstanceContext = dynamic(
  () =>
    import('@/gradian-ui/process-flow-admin/components/ProcessFlowInstanceContext').then((m) => ({
      default: m.ProcessFlowInstanceContext,
    })),
  { ssr: false },
);
const ProcessFlowChildProcessesPanel = dynamic(
  () =>
    import('@/gradian-ui/process-flow-admin/components/ProcessFlowChildProcessesPanel').then((m) => ({
      default: m.ProcessFlowChildProcessesPanel,
    })),
  { ssr: false },
);
const ProcessFlowChildTasksAccordion = dynamic(
  () =>
    import('@/gradian-ui/process-flow-admin/components/ProcessFlowTaskTypeActions').then((m) => ({
      default: m.ProcessFlowChildTasksAccordion,
    })),
  { ssr: false },
);
const DynamicAiAgentResponseContainer = dynamic(
  () =>
    import('./DynamicAiAgentResponseContainer').then((m) => ({
      default: m.DynamicAiAgentResponseContainer,
    })),
  { ssr: false },
);
const DetailEntityHierarchySection = dynamic(
  () =>
    import('@/gradian-ui/data-display/hierarchy/DetailEntityHierarchySection').then((m) => ({
      default: m.DetailEntityHierarchySection,
    })),
  { ssr: false },
);
const DynamicInfoCard = dynamic(
  () =>
    import('./DynamicInfoCard').then((m) => ({
      default: m.DynamicInfoCard,
    })),
  {
    ssr: false,
    loading: () => <Skeleton className={cn('h-40 w-full', DETAIL_PAGE_SURFACE_RADIUS)} />,
  },
);
const DynamicRepeatingTableViewer = dynamic(
  () =>
    import('./DynamicRepeatingTableViewer').then((m) => ({
      default: m.DynamicRepeatingTableViewer,
    })),
  {
    ssr: false,
    loading: () => <Skeleton className={cn('h-48 w-full', DETAIL_PAGE_SURFACE_RADIUS)} />,
  },
);

type DetailMotionProps = React.ComponentProps<typeof motion.div> & {
  disableAnimation?: boolean;
};

/** Uses plain divs when animations are disabled so hover/enter motion is skipped. */
function DetailMotion({
  disableAnimation,
  children,
  initial,
  animate,
  transition,
  whileHover,
  className,
  ...rest
}: DetailMotionProps) {
  if (disableAnimation) {
    return <div className={className}>{children as React.ReactNode}</div>;
  }
  return (
    <motion.div
      className={className}
      initial={initial}
      animate={animate}
      transition={transition}
      whileHover={whileHover}
      {...rest}
    >
      {children}
    </motion.div>
  );
}

/** Warm likely-used islands after first paint. */
function prefetchDynamicDetailIslands(opts: { processFlowEligible: boolean }) {
  void import('@/gradian-ui/form-builder/components/FormModal');
  void import('@/gradian-ui/data-display/graph-navigator/components/EntityRelationsGraphDialog');
  void import('./DynamicInfoCard');
  void import('./DynamicRepeatingTableViewer');
  if (opts.processFlowEligible) {
    void import('@/gradian-ui/process-flow-admin/components/ProcessFlowRecordActions');
  }
}
export interface DynamicDetailPageRendererProps {
  schema: FormSchema;
  data: any;
  isLoading?: boolean;
  error?: string | null;
  errorStatusCode?: number;
  errorReason?: string;
  onBack?: () => void;
  onEdit?: () => void;
  onDelete?: () => void | Promise<void>;
  backUrl?: string;
  disableAnimation?: boolean;
  className?: string;
  showBack?: boolean; // If true, show "Back" instead of schema name
  // Custom components registry
  customComponents?: Record<string, React.ComponentType<any>>;
  onRefreshData?: () => Promise<void> | void;
  preloadedSchemas?: FormSchema[];
  // Custom quick action handler - if returns true, action is handled and default handler is skipped
  customQuickActionHandler?: (action: QuickAction) => boolean | void;
}

export type GetHeaderInfoBadgeOptions = {
  language?: string;
  entityTypeOptions?: BadgeOption[];
  entityCategoryOptions?: BadgeOption[];
};

/**
 * Get header information from schema and data
 */
export const getHeaderInfo = (
  schema: FormSchema,
  data: any,
  badgeOptions?: GetHeaderInfoBadgeOptions,
) => {
  if (schema == null) {
    return {
      title: resolveDisplayLabel(data?.name) || 'Details',
      subtitle: '',
      avatar: undefined,
      status: '',
      rating: 0,
      duedate: null,
      duedateIncludeTime: true,
      code: '',
      personField: null,
      statusOptions: undefined,
      statusMetadata: {
        color: undefined,
        icon: undefined,
        label: '',
        value: '',
      },
      entityType: '',
      entityTypeMetadata: {
        color: 'purple',
        icon: 'Tag',
        label: '',
        value: '',
      },
      hasEntityTypeGroup: false,
      entityTypeField: undefined,
      entityCategory: '',
      entityCategoryMetadata: {
        color: 'indigo',
        icon: 'Layers',
        label: '',
        value: '',
      },
      hasEntityCategoryGroup: false,
      entityCategoryField: undefined,
    };
  }

  // Resolve display title (shared with layout tab title via getPageTitle)
  const title = getPageTitle(schema, data, data?.id);

  // Get subtitle value(s) - concatenate multiple fields with same role using |
  let subtitle = '';
  if (schema.id === 'external_nodes') {
    const lang = useLanguageStore.getState?.()?.language || getDefaultLanguage();
    const defaultLang = getDefaultLanguage();
    const joiner = ' | ';
    const segments = getFieldsByRole(schema, 'subtitle')
      .filter((field) => field.name !== 'label' && field.name !== 'sourceUrl')
      .map((field) =>
        formatLabeledSubtitleFieldSegment(field, data, schema, lang, defaultLang, joiner),
      )
      .filter((val) => typeof val === 'string' && val.trim() !== '');
    subtitle = segments.join(joiner).trim();
  } else {
    const subtitleValue = getValueByRole(schema, data, 'subtitle') || data.email || '';
    const subtitleStrings = getDisplayStrings(subtitleValue);
    subtitle = subtitleStrings.length > 0 ? subtitleStrings.join(' | ') : '';
  }
  
  // Get avatar - try to get from field with role="avatar", then fallback to common field names
  let avatar: string | undefined = undefined;
  const avatarField = schema?.fields?.find(f => f.role === 'avatar');
  if (avatarField) {
    // Get the actual field value from data
    const avatarValue = data[avatarField.name];
    if (avatarValue && typeof avatarValue === 'string' && avatarValue.trim() !== '') {
      avatar = avatarValue;
    }
  }
  // Fallback to common avatar field names if not found
  if (!avatar) {
    avatar = data.avatarUrl || data.avatar || undefined;
  }
  
  const statusField = schema?.fields?.find(f => f.role === 'status');
  const rawStatusValueFromField = statusField ? data?.[statusField.name] : undefined;
  const normalizedStatusOption =
    normalizeOptionArray(rawStatusValueFromField)[0] ??
    normalizeOptionArray(data?.status)[0];
  const statusValueFromRole = getSingleValueByRole(schema, data, 'status');
  const statusIdentifier =
    normalizedStatusOption?.id ??
    (typeof rawStatusValueFromField === 'string' || typeof rawStatusValueFromField === 'number'
      ? String(rawStatusValueFromField)
      : undefined) ??
    (typeof data?.status === 'string' || typeof data?.status === 'number'
      ? String(data.status)
      : undefined);
  const statusLabel = resolveDisplayLabel(
    normalizedStatusOption?.label ??
      (statusValueFromRole && statusValueFromRole.trim() !== '' ? statusValueFromRole : undefined) ??
      getPrimaryDisplayString(rawStatusValueFromField) ??
      getPrimaryDisplayString(data?.status) ??
      statusIdentifier ??
      '',
    badgeOptions?.language,
  );
  const status = statusLabel;
  const rating = getSingleValueByRole(schema, data, 'rating') || data.rating || 0;

  // Get duedate value - check by role 'duedate' OR by schema allowDataDueDate property OR direct data.dueDate/expirationDate
  // Check both camelCase (dueDate) and lowercase (duedate) variations
  const duedateField = schema?.fields?.find(f => f.role === 'duedate' || f.name === 'dueDate' || f.name === 'duedate');
  const duedateValueFromRole = duedateField ? (data[duedateField.name] || data.dueDate || data.duedate) : null;
  const duedateValue = duedateValueFromRole || 
                       (schema?.allowDataDueDate ? (data.dueDate || data.duedate || null) : null) || 
                       data.dueDate || 
                       data.duedate || 
                       data.expirationDate;
  
  // Validate that duedate is a valid date value (not empty string, null, or undefined)
  // Check if it's a valid string or Date object, and if string, ensure it's not empty
  let duedate: Date | null = null;
  let duedateIncludeTime = true;
  if (duedateValue) {
    if (duedateValue instanceof Date) {
      duedate = duedateValue;
    } else if (typeof duedateValue === 'string' && duedateValue.trim() !== '') {
      // Try to parse the date string to ensure it's valid
      const parsedDate = new Date(duedateValue);
      if (!isNaN(parsedDate.getTime())) {
        duedate = parsedDate;
        const trimmed = duedateValue.trim();
        const isDateOnly =
          !trimmed.includes('T') &&
          !trimmed.includes(':') &&
          (trimmed.length <= 10 || !trimmed.includes(' '));
        if (isDateOnly) duedateIncludeTime = false;
      }
    }
  }
  if (duedate) {
    // Align with TableWrapper due-date display (date-only => end of day).
    duedate = normalizeDueDateForDisplay(duedate);
    // System / schema due dates use `date` (not datetime) — never surface 23:59.
    if (
      duedateField?.component === 'date' ||
      (!duedateField && schema?.allowDataDueDate === true)
    ) {
      duedateIncludeTime = false;
    }
  }

  const code = resolveEntityCodeDisplayValue(schema, data);

  const statusOptions = statusField?.options;

  // Entity Type / Category handling (system parameter groups / target-schema pickers)
  const badgeLang = badgeOptions?.language || getDefaultLanguage();
  const entityTypeBadge = resolveSystemGroupBadgeMetadata(
    schema,
    data,
    'entityType',
    badgeLang,
    getDefaultLanguage(),
    badgeOptions?.entityTypeOptions,
  );
  const entityCategoryBadge = resolveSystemGroupBadgeMetadata(
    schema,
    data,
    'entityCategory',
    badgeLang,
    getDefaultLanguage(),
    badgeOptions?.entityCategoryOptions,
  );
  const entityTypeLabel = entityTypeBadge?.label ?? '';
  const entityCategoryLabel = entityCategoryBadge?.label ?? '';

  // Get person field (assignedTo)
  const personFieldDef = schema?.fields?.find(field => field.role === 'person');
  const personValue = personFieldDef ? (data[personFieldDef.name] || data.assignedTo) : (data.assignedTo || null);
  let personField: any = null;
  if (personValue) {
    const normalizedPerson = normalizeOptionArray(personValue)[0];
    if (normalizedPerson) {
      personField = {
        ...normalizedPerson,
        ...normalizedPerson.normalized,
        ...personValue,
        label:
          resolveDisplayLabel(
            normalizedPerson.label ||
              normalizedPerson.normalized?.label ||
              personValue?.label ||
              personValue?.name ||
              personValue?.email,
            badgeOptions?.language,
          ) || 'Unknown',
        avatar: normalizedPerson.avatar || normalizedPerson.normalized?.avatar || personValue?.avatar || personValue?.image || personValue?.avatarUrl || null,
        avatarUrl: normalizedPerson.avatar || normalizedPerson.normalized?.avatar || personValue?.avatar || personValue?.image || personValue?.avatarUrl || null,
        id: normalizedPerson.id || normalizedPerson.normalized?.id || personValue?.id || null,
        email: normalizedPerson.email || normalizedPerson.normalized?.email || personValue?.email || null,
        firstName: normalizedPerson.firstName || normalizedPerson.normalized?.firstName || personValue?.firstName || null,
        lastName: normalizedPerson.lastName || normalizedPerson.normalized?.lastName || personValue?.lastName || null,
        username: normalizedPerson.username || normalizedPerson.normalized?.username || personValue?.username || null,
        postTitle: normalizedPerson.postTitle || normalizedPerson.normalized?.postTitle || personValue?.postTitle || null,
        company: normalizedPerson.company || normalizedPerson.normalized?.company || personValue?.company || null,
      };
    } else if (personValue && typeof personValue === 'object') {
      personField = {
        ...personValue,
        label:
          resolveDisplayLabel(
            personValue.label || personValue.name || personValue.email,
            badgeOptions?.language,
          ) || 'Unknown',
        avatar: personValue.avatar || personValue.image || personValue.avatarUrl || null,
        avatarUrl: personValue.avatar || personValue.image || personValue.avatarUrl || null,
        id: personValue.id || null,
        email: personValue.email || null,
        firstName: personValue.firstName || null,
        lastName: personValue.lastName || null,
        username: personValue.username || null,
        postTitle: personValue.postTitle || null,
        company: personValue.company || null,
      };
    }
  }

  return {
    title,
    subtitle,
    avatar: avatar || undefined, // Ensure avatar is string | undefined
    status,
    rating,
    duedate,
    duedateIncludeTime,
    code,
    personField,
    statusOptions,
    statusMetadata: {
      color: normalizedStatusOption?.color,
      icon: normalizedStatusOption?.icon,
      label: statusLabel,
      value: statusIdentifier ?? statusLabel ?? '',
    },
    entityType: entityTypeLabel,
    entityTypeMetadata: {
      color: entityTypeBadge?.color ?? 'purple',
      icon: entityTypeBadge?.icon ?? 'Tag',
      label: entityTypeLabel,
      value: entityTypeBadge?.value ?? entityTypeLabel ?? '',
    },
    hasEntityTypeGroup: hasSystemGroupBadgeConfigured(schema, 'entityType'),
    entityTypeField: entityTypeBadge?.fieldDef,
    entityCategory: entityCategoryLabel,
    entityCategoryMetadata: {
      color: entityCategoryBadge?.color ?? 'indigo',
      icon: entityCategoryBadge?.icon ?? 'Layers',
      label: entityCategoryLabel,
      value: entityCategoryBadge?.value ?? entityCategoryLabel ?? '',
    },
    hasEntityCategoryGroup: hasSystemGroupBadgeConfigured(schema, 'entityCategory'),
    entityCategoryField: entityCategoryBadge?.fieldDef,
  };
};

const skeletonCardClass = DETAIL_PAGE_CARD_CLASS;
const skeletonSubtleSectionClass = DETAIL_PAGE_CARD_HEADER_CLASS;

export const DynamicDetailPageRenderer: React.FC<DynamicDetailPageRendererProps> = ({
  schema,
  data,
  isLoading = false,
  error = null,
  errorStatusCode,
  errorReason,
  onBack,
  onEdit,
  onDelete,
  backUrl,
  disableAnimation = false,
  className,
  showBack = false,
  customComponents = {},
  onRefreshData,
  preloadedSchemas = [],
  customQuickActionHandler,
}) => {
  const BackIcon = useBackIcon();
  const router = useRouter();
  const queryClient = React.useContext(QueryClientContext);
  const language = useLanguageStore((s) => s.language);
  const defaultLang = getDefaultLanguage();
  const labelBack = getT(TRANSLATION_KEYS.BUTTON_BACK, language ?? undefined, defaultLang);
  const labelViewList = getT(TRANSLATION_KEYS.BUTTON_VIEW_LIST, language ?? undefined, defaultLang);
  const labelRefresh = getT(TRANSLATION_KEYS.BUTTON_REFRESH, language ?? undefined, defaultLang);
  const labelRefreshing = getT(TRANSLATION_KEYS.MESSAGE_REFRESHING, language ?? undefined, defaultLang);
  const labelTags = getT(TRANSLATION_KEYS.LABEL_TAGS, language ?? undefined, defaultLang);
  const labelParent = getT(TRANSLATION_KEYS.LABEL_PARENT, language ?? undefined, defaultLang);
  const ariaLoadingParent = getT(TRANSLATION_KEYS.ARIA_LOADING_PARENT, language ?? undefined, defaultLang);
  const ariaLoadingReference = getT(
    TRANSLATION_KEYS.ARIA_LOADING_REFERENCE,
    language ?? undefined,
    defaultLang,
  );
  const translatedPluralName = getSchemaTranslatedPluralName(schema, language ?? defaultLang, schema?.plural_name || schema?.title || schema?.name || 'Schema');
  const translatedSingularName = getSchemaTranslatedSingularName(schema, language ?? defaultLang, schema?.singular_name || schema?.name || 'Entity');
  const currentUserId = useUserStore((s) => s.user?.id);
  const { userId: effectiveAclUserId } = useEffectiveAclIdentity();
  const {
    currentUserId: sharedSchemaCurrentUserId,
    bypassCreatorOwnership: sharedSchemaBypassCreatorOwnership,
  } = useSharedSchemaRecordMutationAccess();
  const schemaCaps = schemaUiCapabilities(schema);
  const graphDesignerEnabled = useFeatureEnabled('GRAPH_DESIGNER');
  const processFlowAdminEnabled = useFeatureEnabled('BUILDER');
  const featureAccessLoaded = useFeatureAccessStore((s) => s.loaded);
  const canShowGraphAnalysis = Boolean(schema?.id && data?.id);
  const [graphAnalysisOpen, setGraphAnalysisOpen] = useState(false);
  const [whiteboardsOpen, setWhiteboardsOpen] = useState(false);
  // Eager bindings hydrate so context / timeline / send do not wait on idle shell bootstrap.
  useEnsureProcessFlowEligibility(schema?.id);
  const processFlowEligible = useIsProcessFlowEligible(schema?.id, schema);
  const processFlowEnabled =
    processFlowEligible && Boolean(schema?.id && data?.id);

  useEffect(() => {
    if (isLoading) return;
    const run = () => prefetchDynamicDetailIslands({ processFlowEligible });
    if (typeof window !== 'undefined' && 'requestIdleCallback' in window) {
      const id = window.requestIdleCallback(run, { timeout: 2000 });
      return () => window.cancelIdleCallback(id);
    }
    const timer = setTimeout(run, 800);
    return () => clearTimeout(timer);
  }, [isLoading, processFlowEligible]);

  const processFlowAccess = useProcessFlowRecordEditAccess(
    schema,
    processFlowEnabled ? schema.id : null,
    processFlowEnabled && data?.id ? String(data.id) : null,
    currentUserId,
    {
      enabled: processFlowEnabled,
      // View-as: resolve open-task CT / canEdit for the subject, not the actor.
      contextUserId: effectiveAclUserId ?? currentUserId,
    },
  );
  const {
    contextData,
    contextLoading,
    contextError,
    reloadContext,
    canEdit: processFlowCanEdit,
    canSend,
    activeContentTypeId: processFlowActiveContentTypeId,
    flowDrivenContentType,
  } = processFlowAccess;
  const processFlowContext = processFlowAccess;

  const {
    fieldUi: contentTypeFieldUi,
    sectionHidden: contentTypeSectionHidden,
  } = useRecordContentTypeViewOverlays({
    schema,
    values: (data as Record<string, unknown> | null | undefined) ?? null,
    flowDrivenContentType: Boolean(processFlowEnabled && flowDrivenContentType),
    activeContentTypeId: processFlowEnabled ? processFlowActiveContentTypeId : null,
    // Omit override so the hook uses effective ACL identity (view-as subject).
    enabled: Boolean(schema?.id && data?.id),
  });
  const { openStepDetailForActivity, stepDetailDrawer } = useProcessFlowStepDetailDrawer(
    processFlowEnabled ? schema.id : null,
    processFlowEnabled && data?.id ? String(data.id) : null,
    { enabled: processFlowEnabled },
  );

  const reloadProcessFlowContext = useCallback(async () => {
    if (!processFlowEnabled) return;
    await reloadContext();
  }, [processFlowEnabled, reloadContext]);

  const [editEntityId, setEditEntityId] = useState<string | null>(null);
  const [editAdminBypass, setEditAdminBypass] = useState(false);
  const [parentEditSchemaId, setParentEditSchemaId] = useState<string | null>(null);
  const [parentEditEntityId, setParentEditEntityId] = useState<string | null>(null);
  const [discussionOpen, setDiscussionOpen] = useState(false);
  const [auditTrailOpen, setAuditTrailOpen] = useState(false);
  const [relatedSchemas, setRelatedSchemas] = useState<string[]>([]);
  const [relatedTablesRefreshKey, setRelatedTablesRefreshKey] = useState(0);
  const [isLoadingAutoTables, setIsLoadingAutoTables] = useState(false);
  const [targetSchemaCache, setTargetSchemaCache] = useState<Record<string, FormSchema>>(() => {
    const cache: Record<string, FormSchema> = {};
    preloadedSchemas.forEach((schema) => {
      if (schema?.id) {
        cache[schema.id] = schema;
      }
    });
    return cache;
  });
  const detailMetadata = schema.detailPageMetadata;
  const quickActions = useMemo(() => {
    const baseActions = detailMetadata?.quickActions || [];
    const lifecycleFiltered = filterProcessVersionLifecycleQuickActions(
      ensureCmrChangeAssessmentQuickAction(schema?.id, baseActions),
      data as Record<string, unknown>,
    );
    const withoutRepeatingAdd = lifecycleFiltered.filter(
      (action) => action.buttonType !== 'repeatingSectionAddButton',
    );
    const normalizedPermissions = normalizeSchemaPermissions(schema?.permissions);
    const canEdit = schema?.id === 'graph-designers'
      ? normalizedPermissions.includes('edit_graph')
      : normalizedPermissions.includes('edit');
    if (schema?.id === 'template-designers' && canEdit) {
      const hasEmbeddedTemplateEdit = withoutRepeatingAdd.some(
        (action) =>
          action.action === 'openUrl' &&
          typeof action.targetUrl === 'string' &&
          action.targetUrl.includes('/builder/template-designer') &&
          action.targetUrl.includes('viewMode=embedded'),
      );
      if (hasEmbeddedTemplateEdit) return withoutRepeatingAdd;
      const sourceTemplateAction = withoutRepeatingAdd.find(
        (action) =>
          action.action === 'openUrl' &&
          typeof action.targetUrl === 'string' &&
          action.targetUrl.includes('/builder/template-designer'),
      );
      const templateTargetUrl =
        typeof sourceTemplateAction?.targetUrl === 'string'
          ? sourceTemplateAction.targetUrl.includes('?')
            ? `${sourceTemplateAction.targetUrl}&viewMode=embedded`
            : `${sourceTemplateAction.targetUrl}?viewMode=embedded`
          : '/builder/template-designer?templateId={{formData.id}}&schema={{formData.schemaId}}&viewMode=embedded';
      return [
        ...withoutRepeatingAdd,
        {
          id: 'edit-in-template-designer',
          label: [{ en: 'Edit in template designer' }, { fa: 'ویرایش در طراح قالب' }],
          icon: 'Pencil',
          variant: 'default',
          action: 'openUrl',
          targetUrl: templateTargetUrl,
          buttonType: 'iconAndLabel',
        } as QuickAction,
      ];
    }
    if (schema?.id !== 'graph-designers' || !canEdit) {
      return withoutRepeatingAdd;
    }

    const hasEmbeddedEditAction = withoutRepeatingAdd.some(
      (action) =>
        action.action === 'openUrl' &&
        typeof action.targetUrl === 'string' &&
        action.targetUrl.includes('/builder/graph-designer') &&
        action.targetUrl.includes('viewMode=embedded'),
    );
    if (hasEmbeddedEditAction) {
      return withoutRepeatingAdd;
    }

    const sourceOpenAction = withoutRepeatingAdd.find(
      (action) =>
        action.action === 'openUrl' &&
        typeof action.targetUrl === 'string' &&
        action.targetUrl.includes('/builder/graph-designer') &&
        (action.targetUrl.includes('viewMode=view') || !action.targetUrl.includes('viewMode=')),
    );
    const targetUrl =
      typeof sourceOpenAction?.targetUrl === 'string'
        ? sourceOpenAction.targetUrl.includes('?')
          ? `${sourceOpenAction.targetUrl}&viewMode=embedded`
          : `${sourceOpenAction.targetUrl}?viewMode=embedded`
        : '/builder/graph-designer?graphId={{formData.id}}&schema={{formData.schemaId}}&viewMode=embedded';

    const editAction: QuickAction = {
      id: 'edit-in-graph-designer',
      label: [{ en: 'Edit in graph designer' }, { fa: 'ویرایش در طراح گراف' }],
      icon: 'Pencil',
      variant: 'default',
      action: 'openUrl',
      targetUrl,
      buttonType: 'iconAndLabel',
    };

    return [...withoutRepeatingAdd, editAction];
  }, [detailMetadata?.quickActions, schema?.id, schema?.permissions, data]);

  // Extract ai-agent-response actions (these are rendered as separate card sections)
  const aiAgentResponseActions = quickActions.filter(
    (action) => action.componentType === 'ai-agent-response' && action.action === 'runAiAgent'
  );
  
  const isFetchingRef = useRef(false);
  const [documentTitle, setDocumentTitle] = useState<string>('');
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [busyAction, setBusyAction] = useState<DetailToolbarBusyKey | null>(null);
  const [isEditActionLoading, setIsEditActionLoading] = useState(false);
  const busyClearTimerRef = useRef<number | null>(null);
  const refreshLabel = translatedSingularName;

  const anyToolbarBusy = busyAction != null || isRefreshing || isEditActionLoading;

  useEffect(() => {
    return () => {
      if (busyClearTimerRef.current != null) {
        window.clearTimeout(busyClearTimerRef.current);
      }
    };
  }, []);

  const runBusyAction = useCallback(
    async (key: DetailToolbarBusyKey, handler: () => void | Promise<void>) => {
      if (anyToolbarBusy) return;
      setBusyAction(key);
      try {
        await Promise.resolve(handler());
      } finally {
        if (busyClearTimerRef.current != null) {
          window.clearTimeout(busyClearTimerRef.current);
        }
        busyClearTimerRef.current = window.setTimeout(() => {
          setBusyAction((current) => (current === key ? null : current));
          busyClearTimerRef.current = null;
        }, DETAIL_TOOLBAR_BUSY_LOCK_MS);
      }
    },
    [anyToolbarBusy],
  );

  const toastRefreshingMessage = getT(TRANSLATION_KEYS.TOAST_REFRESHING_X, language ?? undefined, defaultLang).replace('{name}', refreshLabel.toLowerCase());
  const toastUpdatedMessage = getT(TRANSLATION_KEYS.TOAST_X_UPDATED, language ?? undefined, defaultLang).replace('{name}', refreshLabel);

  const handleRefreshAction = useCallback(async () => {
    if (!onRefreshData || isRefreshing) {
      return;
    }

    const toastId = toast.loading(toastRefreshingMessage);
    setBusyAction('refresh');
    setIsRefreshing(true);
    try {
      await Promise.all([Promise.resolve(onRefreshData()), reloadProcessFlowContext()]);
      // Related / risk-assessment tables keep their own cache — force a fresh reload too.
      setRelatedTablesRefreshKey((key) => key + 1);
      toast.success(toastUpdatedMessage, { id: toastId });
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Failed to refresh data';
      toast.error(errorMessage, { id: toastId });
    } finally {
      setIsRefreshing(false);
      setBusyAction((current) => (current === 'refresh' ? null : current));
    }
  }, [onRefreshData, reloadProcessFlowContext, toastRefreshingMessage, toastUpdatedMessage, isRefreshing]);

  const handleBackAction = useCallback(() => {
    void runBusyAction('back', () => {
      if (onBack) {
        onBack();
        return;
      }
      if (backUrl) {
        router.push(backUrl);
      }
    });
  }, [runBusyAction, onBack, backUrl, router]);

  const listHref = schema?.id ? `/page/${schema.id}` : null;

  const handleViewListNavigate = useCallback(
    (e: React.MouseEvent<HTMLAnchorElement>) => {
      if (!listHref) return;
      if (anyToolbarBusy) {
        e.preventDefault();
        return;
      }
      // Modifier / middle-click: let the browser open the list in a new tab.
      if (e.button !== 0 || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) {
        return;
      }
      e.preventDefault();
      void runBusyAction('view-list', () => {
        router.push(listHref);
      });
    },
    [listHref, anyToolbarBusy, runBusyAction, router],
  );
  useEffect(() => {
    if (!preloadedSchemas.length) {
      return;
    }
    setTargetSchemaCache((prev) => {
      let hasChanges = false;
      const next = { ...prev };
      preloadedSchemas.forEach((schema) => {
        if (schema?.id && !next[schema.id]) {
          next[schema.id] = schema;
          hasChanges = true;
        }
      });
      return hasChanges ? next : prev;
    });
  }, [preloadedSchemas]);
  
  // Memoize tableRenderers to prevent infinite loops - use stable reference
  // If the metadata editor mutates `tableRenderers` in-place, the array reference might not change.
  // Use a content signature so derived table renderers recompute immediately.
  const tableRenderersSignature = JSON.stringify(detailMetadata?.tableRenderers ?? []);
  const tableRenderersFromMetadata = useMemo(() => {
    return detailMetadata?.tableRenderers || [];
  }, [tableRenderersSignature]);

  // Automatically create tableRenderers for repeating sections that don't have explicit tableRenderer configurations
  const autoTableRenderers = useMemo(() => {
    if (!schema?.sections) return [];
    
    const repeatingSections = schema.sections.filter(section => section.isRepeatingSection);
    const explicitSectionIds = new Set(tableRenderersFromMetadata.map(tr => tr.sectionId));
    
    return repeatingSections
      .filter(section => !explicitSectionIds.has(section.id))
      .filter(
        (section) =>
          !isDetailAutoTableExcludedSchema(section.repeatingConfig?.targetSchema, {
            sourceSchemaId: schema.id,
          }),
      )
      .map(section => {
        const isRelationBased = !!(section.repeatingConfig?.targetSchema && section.repeatingConfig?.relationTypeId);
        const tableRenderer: RepeatingTableRendererConfig = {
          id: `auto-table-${section.id}`,
          schemaId: schema.id,
          sectionId: section.id,
          title: getSectionTranslatedTitle(section, language ?? defaultLang, section.title || section.id),
          description: getSectionTranslatedDescription(section, language ?? defaultLang, section.description ?? ''),
          ...(isRelationBased && section.repeatingConfig ? {
            targetSchema: section.repeatingConfig.targetSchema,
            relationTypeId: section.repeatingConfig.relationTypeId,
          } : {}),
        };
        return tableRenderer;
      });
  }, [schema?.sections, schema?.id, tableRenderersFromMetadata, language, defaultLang]);

  // Combine explicit and auto-generated table renderers
  const allTableRenderers = useMemo(() => {
    return [...tableRenderersFromMetadata, ...autoTableRenderers].filter(
      (tr) =>
        !isDetailAutoTableExcludedSchema(tr.targetSchema, {
          sourceSchemaId: schema?.id,
        }),
    );
  }, [tableRenderersFromMetadata, autoTableRenderers, schema?.id]);

  // Target schema IDs for relation / schema-cache effects only (no translated strings).
  // Must not depend on `allTableRenderers` / `autoTableRenderers`, which change when `language` changes.
  const coveredTargetSchemasSet = useMemo(() => {
    const set = new Set<string>();
    for (const tr of tableRenderersFromMetadata) {
      if (tr.targetSchema) set.add(tr.targetSchema);
    }
    const repeatingSections = (schema?.sections ?? []).filter((s) => s.isRepeatingSection);
    const explicitSectionIds = new Set(tableRenderersFromMetadata.map((tr) => tr.sectionId));
    for (const section of repeatingSections) {
      if (explicitSectionIds.has(section.id)) continue;
      const target = section.repeatingConfig?.targetSchema;
      if (target) set.add(target);
    }
    return set;
  }, [schema?.sections, schema?.id, tableRenderersFromMetadata, tableRenderersSignature]);

  // Handle edit - use EditModal component
  const handleEdit = useCallback(() => {
    if (anyToolbarBusy) return;
    if (data?.id && schema?.id) {
      setIsEditActionLoading(true);
      setEditAdminBypass(false);
      setEditEntityId(data.id);
      // Call original onEdit if provided (for external handling)
      onEdit?.();
    }
  }, [data?.id, schema?.id, onEdit, anyToolbarBusy]);

  const handleEditAdmin = useCallback(() => {
    if (anyToolbarBusy) return;
    if (data?.id && schema?.id) {
      setIsEditActionLoading(true);
      setEditAdminBypass(true);
      setEditEntityId(data.id);
      onEdit?.();
    }
  }, [data?.id, schema?.id, onEdit, anyToolbarBusy]);

  const handleDeleteAction = useCallback(() => {
    if (!onDelete || anyToolbarBusy) return;
    void runBusyAction('delete', () => Promise.resolve(onDelete()));
  }, [onDelete, anyToolbarBusy, runBusyAction]);
  // Fetch all relations and find distinct related schemas
  // This must be called unconditionally and early in the component to maintain hook order
  useEffect(() => {
    let cancelled = false;

    const fetchRelatedSchemas = async () => {
      if (!data?.id || !schema?.id || isLoading || isFetchingRef.current) {
        return;
      }

      isFetchingRef.current = true;
      setIsLoadingAutoTables(true);
      try {
        // Fetch all relations for this entity (both as source and target)
        const relationsResponse = await apiRequest<
          Array<{
            schema: string;
            direction: 'source' | 'target';
            relation_type: string;
            data: any[];
            sourceSchema?: string;
            targetSchema?: string;
          }>
        >(
          `/api/all-relations/${encodeURIComponent(schema.id)}/${encodeURIComponent(
            String(data.id),
          )}?direction=both&includeFieldRelations=true`
        );

        if (cancelled) return;

        if (!relationsResponse.success || !Array.isArray(relationsResponse.data)) {
          setRelatedSchemas([]);
          setIsLoadingAutoTables(false);
          isFetchingRef.current = false;
          return;
        }

        const groupedRelations = relationsResponse.data;

        // Sort relations to show targets first, then sources
        const sortedRelations = [...groupedRelations].sort((a, b) => {
          // Targets (direction === 'target') come first
          const aIsTarget = a.direction === 'target';
          const bIsTarget = b.direction === 'target';
          if (aIsTarget && !bIsTarget) return -1;
          if (!aIsTarget && bIsTarget) return 1;
          // If both are same direction, maintain original order
          return 0;
        });

        const relatedSchemasSet = new Set<string>();
        sortedRelations.forEach((group) => {
          let schemaToUse: string | undefined;

          if (group.direction === 'source') {
            schemaToUse = group.targetSchema || group.schema;
          } else if (group.direction === 'target') {
            schemaToUse = group.sourceSchema || group.schema;
          } else {
            schemaToUse = group.targetSchema || group.schema;
          }

          if (schemaToUse) {
            relatedSchemasSet.add(schemaToUse);
          }
        });

        // Filter out schemas already covered by tableRenderers and relation tables we render elsewhere
        const uncoveredSchemas = Array.from(relatedSchemasSet).filter(
          (targetSchema) =>
            !coveredTargetSchemasSet.has(targetSchema) &&
            !isDetailAutoTableExcludedSchema(targetSchema, {
              sourceSchemaId: schema?.id,
            }),
        );

        if (cancelled) return;
        setRelatedSchemas(uncoveredSchemas);
      } catch (error) {
        if (cancelled) return;
        loggingCustom(LogType.CLIENT_LOG, 'error', `Error fetching related schemas: ${error instanceof Error ? error.message : String(error)}`);
        setRelatedSchemas([]);
      } finally {
        if (!cancelled) {
          setIsLoadingAutoTables(false);
          isFetchingRef.current = false;
        }
      }
    };

    fetchRelatedSchemas();

    return () => {
      cancelled = true;
    };
  }, [data?.id, schema?.id, coveredTargetSchemasSet, isLoading]);

  const requiredTargetSchemaIds = useMemo(() => {
    const ids = new Set<string>(coveredTargetSchemasSet);
    relatedSchemas.forEach((schemaId) => ids.add(schemaId));
    if (schema?.id) ids.delete(schema.id);
    return Array.from(ids);
  }, [coveredTargetSchemasSet, relatedSchemas, schema?.id]);

  // Load target schemas via IndexedDB-first path (same as forms): check IndexedDB, then fetch from API and cache
  useEffect(() => {
    if (!requiredTargetSchemaIds.length) {
      return;
    }

    const missingSchemaIds = requiredTargetSchemaIds.filter(
      (schemaId) => schemaId && !targetSchemaCache[schemaId]
    );

    if (missingSchemaIds.length === 0) {
      return;
    }

    let cancelled = false;

    const loadTargetSchemas = async () => {
      try {
        const loaded = await getSchemasWithClientCache(missingSchemaIds);
        if (cancelled) return;
        loaded.forEach((schema) => {
          if (schema?.id) {
            setTargetSchemaCache((prev) => {
              if (prev[schema.id]) return prev;
              return { ...prev, [schema.id]: schema };
            });
            if (queryClient) {
              cacheSchemaClientSide(schema, { queryClient, persist: false });
              queryClient.setQueryData(['schemas', schema.id], schema);
            }
          }
        });
      } catch (error) {
        if (cancelled) return;
        loggingCustom(LogType.CLIENT_LOG, 'error', `Error preloading target schemas (IndexedDB/API): ${error instanceof Error ? error.message : String(error)}`);
      }
    };

    loadTargetSchemas();

    return () => {
      cancelled = true;
    };
  }, [requiredTargetSchemaIds, targetSchemaCache, queryClient]);

  // Default layout values (can be overridden in detailPageMetadata if needed)
  const mainColumns = 2 as 1 | 2 | 3;
  const sidebarColumns = 1 as 1 | 2;
  // Calculate totalColumns from mainColumns + sidebarColumns
  const totalColumns = (mainColumns + sidebarColumns) as 2 | 3 | 4;
  const gap = 6;

  // Default header values (can be overridden via detailPageMetadata.header)
  const showBackButton = detailMetadata?.header?.showBackButton !== false;
  const showActions = detailMetadata?.header?.showActions !== false;

  // Check if this is a standalone page (no data required)
  // Standalone pages are identified by having detailPageMetadata but no required data
  const isStandalonePage = !schema.fields || schema.fields.length === 0 || 
    (detailMetadata && (!data || Object.keys(data).length === 0) && !error);

  // For standalone pages without data, use empty object
  const pageData = isStandalonePage && !data ? {} : data;
  const rowCrudSourceStamp = useMemo(
    () => parseCrudSourceInstanceStamp(pageData as Record<string, unknown> | null),
    [pageData],
  );
  const crudSourceParentSchemaId =
    rowCrudSourceStamp?.sourceSchema || schema?.sourceSchemaForCrud?.trim() || '';
  const showCrudSourceParentSection =
    Boolean(pageData?.id) &&
    (isCrudSourceChildSchema(schema) || Boolean(rowCrudSourceStamp));
  const directEditBlockedByCrudSource = isEntityDirectEditBlockedByCrudSource(
    schema,
    pageData as Record<string, unknown> | null,
  );
  const detailDiscussionCount = useMemo(
    () => getDiscussionCount(pageData?.engagementCounts),
    [pageData?.engagementCounts]
  );

  const detailHierarchyMenuProps = useMemo(
    () => ({
      showBig: true,
      stopPropagation: true,
      outOfEllipsis: ['edit'] as Array<'edit'>,
      permissions: schema?.permissions,
      onView: undefined,
      printHref:
        schema?.id && pageData?.id
          ? getEntityPrintUrl(schema, String(pageData.id))
          : undefined,
      onGraphAnalysis:
        graphDesignerEnabled && canShowGraphAnalysis
          ? () => setGraphAnalysisOpen(true)
          : undefined,
      graphAnalysisLocked:
        featureAccessLoaded && !graphDesignerEnabled && canShowGraphAnalysis,
      onWhiteboards: canShowGraphAnalysis ? () => setWhiteboardsOpen(true) : undefined,
      onEdit:
        onEdit &&
        schemaCaps.canUpdate &&
        canMutateSharedSchemaRecord({
          schema,
          record: pageData,
          userId: sharedSchemaCurrentUserId,
          bypassCreatorOwnership: sharedSchemaBypassCreatorOwnership,
        })
          ? handleEdit
          : undefined,
      onEditAdmin:
        processFlowEnabled && processFlowAdminEnabled && onEdit
          ? handleEditAdmin
          : undefined,
      onDelete:
        onDelete &&
        !directEditBlockedByCrudSource &&
        schemaCaps.canDelete &&
        (!processFlowEnabled || processFlowCanEdit) &&
        canMutateSharedSchemaRecord({
          schema,
          record: pageData,
          userId: sharedSchemaCurrentUserId,
          bypassCreatorOwnership: sharedSchemaBypassCreatorOwnership,
        })
          ? handleDeleteAction
          : undefined,
      onDiscussions:
        schema?.id && pageData?.id ? () => setDiscussionOpen(true) : undefined,
      onAuditTrail:
        schema?.id && pageData?.id ? () => setAuditTrailOpen(true) : undefined,
      discussionCount: detailDiscussionCount ?? undefined,
      actionLoading: {
        edit: isEditActionLoading || busyAction === 'edit',
        delete: busyAction === 'delete',
        view:
          busyAction === 'back' ||
          busyAction === 'view-list' ||
          busyAction === 'refresh' ||
          isRefreshing,
      },
    }),
    [
      schema,
      pageData,
      graphDesignerEnabled,
      canShowGraphAnalysis,
      featureAccessLoaded,
      onEdit,
      onDelete,
      directEditBlockedByCrudSource,
      schemaCaps.canUpdate,
      schemaCaps.canDelete,
      sharedSchemaCurrentUserId,
      sharedSchemaBypassCreatorOwnership,
      handleEdit,
      handleEditAdmin,
      handleDeleteAction,
      processFlowEnabled,
      processFlowAdminEnabled,
      processFlowCanEdit,
      detailDiscussionCount,
      isEditActionLoading,
      busyAction,
      isRefreshing,
    ],
  );

  // Sidebar "Actions" card (Print / Discussions / Edit / …) is hidden — users use the
  // hero toolbar ellipsis (`EntityRowActionsCell` without layout="section") instead.
  const showHierarchyActionsSection = false;

  const { entityTypeOptions, entityCategoryOptions } = useSystemGroupBadgeOptions(schema);
  const headerInfo = pageData
    ? getHeaderInfo(schema, pageData, {
        language,
        entityTypeOptions,
        entityCategoryOptions,
      })
    : {
    title: '',
    subtitle: '',
    avatar: undefined,
    status: '',
    rating: 0,
    duedate: null,
    duedateIncludeTime: true,
    code: '',
    personField: null,
    statusOptions: undefined,
    statusMetadata: undefined,
    entityType: '',
    entityTypeMetadata: undefined,
    hasEntityTypeGroup: false,
    entityTypeField: undefined,
    entityCategory: '',
    entityCategoryMetadata: undefined,
    hasEntityCategoryGroup: false,
    entityCategoryField: undefined,
  };
  const headerSubtitleParts = useMemo(() => {
    if (!pageData) return [];
    let fields = getFieldsByRole(schema, 'subtitle');
    if (schema.id === 'external_nodes') {
      fields = fields.filter(
        (field) => field.name !== 'label' && field.name !== 'sourceUrl',
      );
    }
    const lang = language ?? defaultLang;
    const parts: Array<
      | { kind: 'badge'; fieldLabel: string; field: (typeof fields)[number]; value: unknown }
      | { kind: 'text'; text: string }
    > = [];
    for (const field of fields) {
      if (subtitleFieldCanRenderAsBadge(field)) {
        const value = mergePickerCompanionValue(
          field,
          pageData as Record<string, unknown>,
        );
        if (value == null || (Array.isArray(value) && value.length === 0)) continue;
        parts.push({
          kind: 'badge',
          fieldLabel: resolveRoleFieldLabel(field, lang, defaultLang),
          field,
          value,
        });
        continue;
      }
      const text = formatLabeledSubtitleFieldSegment(
        field,
        pageData,
        schema,
        lang,
        defaultLang,
      );
      if (text.trim()) parts.push({ kind: 'text', text });
    }
    return parts;
  }, [defaultLang, language, pageData, schema]);
  const headerStatusRoleValues = getArrayValuesByRole(schema, pageData, 'status');
  const headerStatusArray = headerStatusRoleValues.length > 0
    ? headerStatusRoleValues
    : Array.isArray(pageData?.status)
      ? pageData.status
      : pageData?.status
        ? [pageData.status]
        : [];
  const headerStatusObject = headerStatusArray[0] || null;
  const badgeLang = language ?? defaultLang;
  // Status/type option labels may be MultilingualText `{ en, fa }` (e.g. user-roles.type).
  // Never pass the raw object to React children — that throws minified error #31.
  const badgeConfig = headerStatusObject
    ? {
        color: headerStatusObject.color ?? 'default',
        icon: headerStatusObject.icon,
        label: resolveDisplayLabel(
          headerStatusObject.label ?? headerStatusObject.id ?? '',
          badgeLang,
          defaultLang,
        ),
        value:
          (headerStatusObject.id != null && String(headerStatusObject.id).trim() !== ''
            ? String(headerStatusObject.id)
            : undefined) ??
          resolveDisplayLabel(headerStatusObject.label, badgeLang, defaultLang) ??
          '',
      }
    : headerInfo.statusMetadata
      ? {
          value: headerInfo.statusMetadata.value,
          label: headerInfo.statusMetadata.label ?? headerInfo.status,
          icon: headerInfo.statusMetadata.icon,
          color: headerInfo.statusMetadata.color ?? 'outline',
        }
      : getBadgeConfig(headerInfo.status, headerInfo.statusOptions);
  
  // Entity type / category badge config
  const entityTypeBadgeConfig = headerInfo.entityTypeMetadata
    ? {
        value: headerInfo.entityTypeMetadata.value,
        label: headerInfo.entityTypeMetadata.label ?? headerInfo.entityType,
        icon: headerInfo.entityTypeMetadata.icon,
        color: headerInfo.entityTypeMetadata.color ?? 'purple',
      }
    : null;
  const entityCategoryBadgeConfig = headerInfo.entityCategoryMetadata
    ? {
        value: headerInfo.entityCategoryMetadata.value,
        label: headerInfo.entityCategoryMetadata.label ?? headerInfo.entityCategory,
        icon: headerInfo.entityCategoryMetadata.icon,
        color: headerInfo.entityCategoryMetadata.color ?? 'indigo',
      }
    : null;
  
  // Check if avatar/icon roles exist in schema for header badge (same behavior as card renderer)
  const hasAvatarField = schema?.fields?.some(field => field.role === 'avatar') || false;
  const hasIconField = schema?.fields?.some(field => field.role === 'icon') || false;
  const iconRoleValue = hasIconField ? getSingleValueByRole(schema, pageData, 'icon') : undefined;
  const hasIconToShow = hasIconField && iconRoleValue != null && String(getPrimaryDisplayString(iconRoleValue) ?? iconRoleValue ?? '').trim() !== '';
  const hasAvatarImage =
    hasAvatarField &&
    (() => {
      const raw = getSingleValueByRole(schema, pageData, 'avatar');
      return (
        typeof raw === 'string' &&
        (raw.startsWith('http://') ||
          raw.startsWith('https://') ||
          raw.startsWith('/') ||
          raw.startsWith('data:image/'))
      );
    })();
  const showAvatarInHeader =
    hasIconToShow ||
    hasAvatarImage ||
    schemaHasAvatarLikeDisplay(schema) ||
    Boolean(typeof schema?.icon === 'string' && schema.icon.trim());
  /** Schema-model icon fallback only (no photo / record icon) — hide on mobile to free header space. */
  const headerAvatarIsSchemaIconOnly = showAvatarInHeader && !hasAvatarImage && !hasIconToShow;
  const dueDateField = schema?.fields?.find(field => field.role === 'duedate' || field.name === 'dueDate');
  const duedateFieldLabel =
    resolveDisplayLabel(dueDateField?.label) ||
    getT(TRANSLATION_KEYS.LABEL_DUE_DATE, language, getDefaultLanguage()) ||
    'Due Date';
  const hasStatusGroup = Array.isArray(schema?.statusGroup) && schema.statusGroup.length > 0;
  const statusFieldDef = schema?.fields?.find((field) => field.role === 'status');
  const hasStatusField = Boolean(statusFieldDef) || hasStatusGroup;
  const hasEntityTypeField =
    Boolean(headerInfo.entityTypeField) ||
    headerInfo.hasEntityTypeGroup ||
    hasSystemGroupBadgeConfigured(schema, 'entityType');
  const hasEntityCategoryField =
    Boolean(headerInfo.entityCategoryField) ||
    headerInfo.hasEntityCategoryGroup ||
    hasSystemGroupBadgeConfigured(schema, 'entityCategory');
  const hasRating = headerInfo.rating > 0;

  const statusBadgeKey = String(
    badgeConfig?.value ?? badgeConfig?.label ?? headerInfo.status ?? '',
  )
    .trim()
    .toLowerCase();
  const entityTypeBadgeKey = String(
    entityTypeBadgeConfig?.value ?? entityTypeBadgeConfig?.label ?? headerInfo.entityType ?? '',
  )
    .trim()
    .toLowerCase();
  const entityCategoryBadgeKey = String(
    entityCategoryBadgeConfig?.value ??
      entityCategoryBadgeConfig?.label ??
      headerInfo.entityCategory ??
      '',
  )
    .trim()
    .toLowerCase();
  const isDuplicateStatusAndEntityType =
    statusBadgeKey.length > 0 &&
    entityTypeBadgeKey.length > 0 &&
    statusBadgeKey === entityTypeBadgeKey;
  const isDuplicateStatusAndEntityCategory =
    statusBadgeKey.length > 0 &&
    entityCategoryBadgeKey.length > 0 &&
    statusBadgeKey === entityCategoryBadgeKey;

  const hasStatusBadge =
    hasStatusField &&
    (Boolean(headerInfo.status && headerInfo.status.trim() !== '') ||
      Boolean(headerInfo.statusMetadata?.label) ||
      Boolean(badgeConfig?.label));
  const hasEntityTypeBadge =
    hasEntityTypeField &&
    !isDuplicateStatusAndEntityType &&
    Boolean(String(entityTypeBadgeConfig?.label ?? headerInfo.entityType ?? '').trim());
  const hasEntityCategoryBadge =
    hasEntityCategoryField &&
    !isDuplicateStatusAndEntityCategory &&
    Boolean(String(entityCategoryBadgeConfig?.label ?? headerInfo.entityCategory ?? '').trim());

  // Check if entity is incomplete
  const isIncomplete = pageData?.incomplete === true;

  // Check for related companies and tenants
  const hasRelatedCompanies = schema?.canSelectMultiCompanies && pageData?.relatedCompanies && Array.isArray(pageData.relatedCompanies) && pageData.relatedCompanies.length > 0;
  const hasRelatedTenants = schema?.allowDataRelatedTenants && pageData?.relatedTenants && Array.isArray(pageData.relatedTenants) && pageData.relatedTenants.length > 0;
  const relatedCompaniesValue = hasRelatedCompanies ? normalizeOptionArray(pageData.relatedCompanies) : [];
  const relatedTenantsValue = hasRelatedTenants ? normalizeOptionArray(pageData.relatedTenants) : [];
  const rawParentOption = useMemo(() => normalizeOptionArray(pageData?.parent)[0] ?? null, [pageData?.parent]);
  const parentId = rawParentOption?.id ? String(rawParentOption.id) : null;
  const [hydratedParentOption, setHydratedParentOption] = useState<any | null>(null);
  const [isParentHydrating, setIsParentHydrating] = useState(false);

  // Always refetch parent on load so the label reflects the latest title (payload often stores only an id string).
  useEffect(() => {
    if (!schema?.allowHierarchicalParent || !schema?.id || !parentId) {
      setHydratedParentOption(null);
      setIsParentHydrating(false);
      return;
    }

    let cancelled = false;
    setIsParentHydrating(true);

    apiRequest<any>(`/api/data/${encodeURIComponent(schema.id)}/${encodeURIComponent(parentId)}`)
      .then((res) => {
        if (cancelled) return;
        if (!res?.success || !res.data) {
          setHydratedParentOption(rawParentOption);
          return;
        }
        const parentEntity = res.data;
        const rawLabel =
          resolvePickerItemRawTitleChain(schema, parentEntity, parentId) ||
          parentEntity?.name ||
          parentEntity?.title ||
          parentEntity?.label ||
          parentId;
        const parentLabel =
          getPrimaryDisplayString(rawLabel) ||
          resolveDisplayLabel(rawLabel, language ?? defaultLang, defaultLang) ||
          parentId;
        setHydratedParentOption({
          id: parentId,
          label: parentLabel,
          icon: parentEntity?.icon ?? rawParentOption?.icon,
          color: parentEntity?.color ?? rawParentOption?.color,
        });
      })
      .catch(() => {
        if (!cancelled) setHydratedParentOption(rawParentOption);
      })
      .finally(() => {
        if (!cancelled) setIsParentHydrating(false);
      });

    return () => {
      cancelled = true;
    };
  }, [
    schema?.allowHierarchicalParent,
    schema,
    parentId,
    rawParentOption,
    language,
    defaultLang,
  ]);

  const resolvedParentOption = useMemo(() => {
    if (!schema?.allowHierarchicalParent || !parentId || isParentHydrating) return null;
    const source = hydratedParentOption || rawParentOption;
    const rawLabel = source?.label || parentId;
    const label =
      getPrimaryDisplayString(rawLabel) ||
      resolveDisplayLabel(rawLabel, language ?? defaultLang, defaultLang) ||
      parentId;
    return {
      id: parentId,
      label,
      icon: source?.icon,
      color: source?.color,
    };
  }, [
    schema?.allowHierarchicalParent,
    parentId,
    isParentHydrating,
    hydratedParentOption,
    rawParentOption,
    language,
    defaultLang,
  ]);

  const referenceEntityFeatureEnabled = schema ? isReferenceEntityFeatureConfigured(schema) : false;
  const rawReferenceOptionFromPayload = useMemo(
    () => normalizeOptionArray(pageData?.referenceEntity)[0] ?? null,
    [pageData?.referenceEntity],
  );
  const [referenceFromRelation, setReferenceFromRelation] = useState<any | null>(null);
  const [isReferenceRelationLoading, setIsReferenceRelationLoading] = useState(false);
  const referenceRelationRequestKeyRef = useRef<string>('');

  useEffect(() => {
    if (!referenceEntityFeatureEnabled || !schema?.id || !pageData?.id) {
      setReferenceFromRelation(null);
      setIsReferenceRelationLoading(false);
      referenceRelationRequestKeyRef.current = '';
      return;
    }
    if (rawReferenceOptionFromPayload?.id) {
      setReferenceFromRelation(null);
      setIsReferenceRelationLoading(false);
      referenceRelationRequestKeyRef.current = '';
      return;
    }

    const requestKey = `${schema.id}:${String(pageData.id)}:HAS_REFERENCE_ENTITY`;
    referenceRelationRequestKeyRef.current = requestKey;

    let cancelled = false;
    setIsReferenceRelationLoading(true);
    const queryParams = new URLSearchParams();
    queryParams.append('schema', schema.id);
    queryParams.append('direction', 'source');
    queryParams.append('relationTypeId', RELATION_TYPE_HAS_REFERENCE_ENTITY);
    queryParams.append('id', String(pageData.id));

    apiRequest<any>(`/api/relations?${queryParams.toString()}`)
      .then((res) => {
        if (cancelled) return;
        if (!res?.success || !Array.isArray(res.data) || res.data.length === 0) {
          setReferenceFromRelation(null);
          return;
        }
        const rel = res.data[0];
        const targetId = rel?.targetId != null ? String(rel.targetId).trim() : '';
        if (!targetId) {
          setReferenceFromRelation(null);
          return;
        }
        setReferenceFromRelation({ id: targetId, label: targetId });
      })
      .catch(() => {
        if (!cancelled) setReferenceFromRelation(null);
      })
      .finally(() => {
        if (!cancelled) setIsReferenceRelationLoading(false);
      });

    return () => {
      cancelled = true;
      // Allow Strict Mode remount / effect re-entry to start a fresh request.
      // Leaving the key set caused an early-return that left loading=true forever.
      if (referenceRelationRequestKeyRef.current === requestKey) {
        referenceRelationRequestKeyRef.current = '';
      }
    };
  }, [
    referenceEntityFeatureEnabled,
    schema?.id,
    pageData?.id,
    rawReferenceOptionFromPayload?.id,
  ]);

  const rawReferenceOption = rawReferenceOptionFromPayload ?? referenceFromRelation;
  const referenceEntityId = rawReferenceOption?.id ? String(rawReferenceOption.id) : null;
  const [hydratedReferenceOption, setHydratedReferenceOption] = useState<any | null>(null);
  const [isReferenceHydrating, setIsReferenceHydrating] = useState(false);

  // Always refetch reference entity on load for a fresh display label.
  useEffect(() => {
    if (!referenceEntityFeatureEnabled || !schema?.id || !referenceEntityId) {
      setHydratedReferenceOption(null);
      setIsReferenceHydrating(false);
      return;
    }

    let cancelled = false;
    setIsReferenceHydrating(true);

    apiRequest<any>(
      `/api/data/${encodeURIComponent(schema.id)}/${encodeURIComponent(referenceEntityId)}`,
    )
      .then((res) => {
        if (cancelled) return;
        if (!res?.success || !res.data) {
          setHydratedReferenceOption(rawReferenceOption);
          return;
        }
        const referenceEntity = res.data;
        const rawLabel =
          resolvePickerItemRawTitleChain(schema, referenceEntity, referenceEntityId) ||
          referenceEntity?.name ||
          referenceEntity?.title ||
          referenceEntity?.label ||
          referenceEntityId;
        const referenceLabel =
          getPrimaryDisplayString(rawLabel) ||
          resolveDisplayLabel(rawLabel, language ?? defaultLang, defaultLang) ||
          referenceEntityId;
        setHydratedReferenceOption({
          id: referenceEntityId,
          label: referenceLabel,
          icon: referenceEntity?.icon ?? rawReferenceOption?.icon,
          color: referenceEntity?.color ?? rawReferenceOption?.color,
          code:
            resolveEntityCodeDisplayValue(schema, referenceEntity) ||
            rawReferenceOption?.code ||
            rawReferenceOption?.entityCode,
          entityCode:
            referenceEntity?.entityCode ?? rawReferenceOption?.entityCode,
        });
      })
      .catch(() => {
        if (!cancelled) setHydratedReferenceOption(rawReferenceOption);
      })
      .finally(() => {
        if (!cancelled) setIsReferenceHydrating(false);
      });

    return () => {
      cancelled = true;
    };
  }, [
    referenceEntityFeatureEnabled,
    schema,
    referenceEntityId,
    rawReferenceOption,
    language,
    defaultLang,
  ]);

  // Only skeleton when we already know a reference id and are hydrating its label.
  // Do NOT skeleton while probing /api/relations — most records have no reference and
  // a stuck probe used to leave two empty bars above the first section forever.
  const isReferenceLinkLoading =
    referenceEntityFeatureEnabled &&
    Boolean(referenceEntityId) &&
    (isReferenceRelationLoading || isReferenceHydrating);

  const resolvedReferenceOption = useMemo(() => {
    if (!referenceEntityFeatureEnabled || !referenceEntityId || isReferenceHydrating) return null;
    const source = hydratedReferenceOption || rawReferenceOption;
    const rawLabel = source?.label || referenceEntityId;
    const label =
      getPrimaryDisplayString(rawLabel) ||
      resolveDisplayLabel(rawLabel, language ?? defaultLang, defaultLang) ||
      referenceEntityId;
    return {
      id: referenceEntityId,
      label,
      icon: source?.icon,
      color: source?.color,
      code: source?.code || source?.entityCode,
      entityCode: source?.entityCode,
    };
  }, [
    referenceEntityFeatureEnabled,
    referenceEntityId,
    isReferenceHydrating,
    hydratedReferenceOption,
    rawReferenceOption,
    language,
    defaultLang,
  ]);

  const showParentLinkSkeleton =
    Boolean(schema?.allowHierarchicalParent && schema?.id && parentId && isParentHydrating);
  const showReferenceLinkSkeleton =
    Boolean(schema?.id && isReferenceLinkLoading);

  const editFormGetInitialSchema = useCallback(
    (requestedId: string) => (requestedId === schema?.id ? schema : null),
    [schema],
  );

  const editFormGetInitialEntityData = useCallback(
    (requestedSchemaId: string, requestedEntityId?: string) => {
      if (
        !requestedEntityId ||
        requestedSchemaId !== schema?.id ||
        String(requestedEntityId) !== String(pageData?.id)
      ) {
        return null;
      }
      if (!resolvedParentOption && !resolvedReferenceOption) return pageData;
      return {
        ...pageData,
        ...(resolvedParentOption ? { parent: [resolvedParentOption] } : {}),
        ...(resolvedReferenceOption ? { referenceEntity: [resolvedReferenceOption] } : {}),
      };
    },
    [schema?.id, pageData, resolvedParentOption, resolvedReferenceOption],
  );

  const handleEditFormSuccess = useCallback(async () => {
    setEditEntityId(null);
    setEditAdminBypass(false);
    setIsEditActionLoading(false);
    await handleRefreshAction();
  }, [handleRefreshAction]);

  const handleEditFormClose = useCallback(() => {
    setEditEntityId(null);
    setEditAdminBypass(false);
    setIsEditActionLoading(false);
  }, []);

  const handleOpenParentEdit = useCallback((parentSchemaId: string, parentId: string) => {
    setParentEditSchemaId(parentSchemaId);
    setParentEditEntityId(parentId);
  }, []);

  const handleParentEditFormSuccess = useCallback(async () => {
    setParentEditSchemaId(null);
    setParentEditEntityId(null);
    await handleRefreshAction();
  }, [handleRefreshAction]);

  const handleParentEditFormClose = useCallback(() => {
    setParentEditSchemaId(null);
    setParentEditEntityId(null);
  }, []);

  const editFormHeaderActions = useMemo(
    () =>
      editEntityId && schema?.id ? (
        <ProcessFlowRecordActions
          schema={schema}
          instanceId={editEntityId}
          currentUserId={currentUserId}
          contextData={contextData}
          contextLoading={contextLoading}
          contextError={contextError}
          canSend={canSend}
          reloadContext={reloadContext}
          hideStatusBox
          hideSendButton
          hideStepsTrigger
        />
      ) : null,
    [
      editEntityId,
      schema,
      currentUserId,
      contextData,
      contextLoading,
      contextError,
      canSend,
      reloadContext,
    ],
  );

  // Show skeleton when loading or refreshing
  if (isLoading || isRefreshing) {
    const detailMetadata = schema?.detailPageMetadata;
    const hasSidebar = (detailMetadata?.quickActions?.length ?? 0) > 0 || 
                      detailMetadata?.sections?.some(s => s.columnArea === 'sidebar');
    const infoSkeletonCount = Math.max(2, Math.min((detailMetadata?.sections?.length ?? 2), 4));
    const fieldRowWidths = ['w-1/3', 'w-2/5', 'w-1/4'];
    
    return (
      <div className={cn("container mx-auto px-4 py-6", className)}>
        <div className="space-y-6 pb-6">
          {/* Header hero skeleton */}
          <DetailPageHeroBanner>
            <div className="flex flex-col gap-4 sm:gap-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                {showBackButton ? <Skeleton className="h-8 w-24 rounded-full" /> : <div />}
                {showActions ? (
                  <div className="flex items-center gap-2">
                    <Skeleton className="h-8 w-20 rounded-full" />
                    <Skeleton className="h-8 w-20 rounded-full" />
                    <Skeleton className="h-8 w-8 rounded-full" />
                  </div>
                ) : null}
              </div>
              <div className="flex w-full flex-col gap-4">
                <div className="flex w-full items-start gap-3 sm:gap-4">
                  {schema?.fields?.some((field) => field.role === 'avatar') ? (
                    <Skeleton className="h-14 w-14 shrink-0 rounded-full" />
                  ) : null}
                  <div className="min-w-0 flex-1 space-y-2">
                    <Skeleton className="h-3 w-24 bg-white/15" />
                    <Skeleton className="h-8 w-full max-w-full bg-white/20" />
                    <Skeleton className="h-4 w-48 max-w-full bg-white/10" />
                    <Skeleton className="h-4 w-72 max-w-full bg-white/10" />
                  </div>
                </div>
                <div className="flex w-full flex-wrap justify-end gap-2">
                  <Skeleton className="h-8 w-28 rounded-full" />
                  <Skeleton className="h-8 w-24 rounded-full" />
                </div>
              </div>
            </div>
          </DetailPageHeroBanner>

          {/* Main Content Skeleton */}
          {hasSidebar ? (
            <div className={cn(
              "grid gap-6",
              totalColumns === 2 && "grid-cols-1 md:grid-cols-2",
              totalColumns === 3 && "grid-cols-1 md:grid-cols-2 lg:grid-cols-3",
              totalColumns === 4 && "grid-cols-1 md:grid-cols-2 lg:grid-cols-4"
            )}>
              {/* Main Content Area */}
              <div className={cn(
                "space-y-6",
                mainColumns === 2 && "md:col-span-2",
                mainColumns === 3 && "md:col-span-2 lg:col-span-3",
                mainColumns === 1 && "md:col-span-1"
              )}>
                {/* Component Renderers Skeleton */}
                {(detailMetadata?.componentRenderers?.length || 0) > 0 && (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    {Array.from({ length: Math.min(detailMetadata?.componentRenderers?.length || 2, 4) }).map((_, index) => (
                      <div key={index} className={`${skeletonCardClass} p-6`}>
                        <div className="space-y-3">
                          <div className="flex items-center space-x-2">
                            <Skeleton className="h-4 w-4" />
                            <Skeleton className="h-4 w-32" />
                          </div>
                          <Skeleton className="h-8 w-24 rounded-full" />
                          <Skeleton className="h-3 w-full" />
                          <Skeleton className="h-3 w-3/4" />
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {/* Info Cards Skeleton */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  {Array.from({ length: infoSkeletonCount }).map((_, index) => (
                    <div key={index} className={`${skeletonCardClass} overflow-hidden`}>
                      <div className={`${skeletonSubtleSectionClass} p-4`}>
                        <div className="flex items-center gap-2">
                          <Skeleton className="h-4 w-4 rounded-full" />
                          <Skeleton className="h-5 w-36" />
                        </div>
                        <Skeleton className="h-3 w-2/3 mt-2" />
                      </div>
                      <div className="p-4 space-y-3">
                        {fieldRowWidths.map((labelWidth, rowIdx) => (
                          <div key={rowIdx} className="flex items-center justify-between gap-4">
                            <Skeleton className={cn('h-3.5', labelWidth)} />
                            <Skeleton className={cn('h-4', rowIdx === 2 ? 'w-1/4' : 'w-2/5')} />
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Sidebar Skeleton */}
              {hasSidebar && (
                <div className={cn(
                  "space-y-6",
                  sidebarColumns === 1 && "md:col-span-1",
                  sidebarColumns === 2 && "md:col-span-2",
                  !sidebarColumns && "md:col-span-1"
                )}>
                  {/* Quick Actions Skeleton */}
                  {(detailMetadata?.quickActions?.length ?? 0) > 0 && (
                    <div className={`${skeletonCardClass} p-6`}>
                      <div className="space-y-3">
                        <Skeleton className="h-5 w-32" />
                        {Array.from({ length: Math.min(detailMetadata?.quickActions?.length ?? 0, 3) }).map((_, index) => (
                          <Skeleton key={index} className="h-10 w-full" />
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Sidebar Info Card Skeleton */}
                  <div className={`${skeletonCardClass} p-6`}>
                    <div className="space-y-4">
                      <Skeleton className="h-5 w-32" />
                      <div className="space-y-2">
                        <Skeleton className="h-4 w-full" />
                        <Skeleton className="h-4 w-3/4" />
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-6">
              {/* Component Renderers Skeleton */}
              {(detailMetadata?.componentRenderers?.length || 0) > 0 && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  {Array.from({ length: Math.min(detailMetadata?.componentRenderers?.length || 2, 4) }).map((_, index) => (
                    <div key={index} className={`${skeletonCardClass} p-6`}>
                      <div className="space-y-3">
                        <div className="flex items-center space-x-2">
                          <Skeleton className="h-4 w-4" />
                          <Skeleton className="h-4 w-32" />
                        </div>
                        <Skeleton className="h-8 w-24 rounded-full" />
                        <Skeleton className="h-3 w-full" />
                        <Skeleton className="h-3 w-3/4" />
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* Info Cards Skeleton */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {Array.from({ length: infoSkeletonCount }).map((_, index) => (
                  <div key={index} className={`${skeletonCardClass} overflow-hidden`}>
                    <div className={`${skeletonSubtleSectionClass} p-4`}>
                      <div className="flex items-center gap-2">
                        <Skeleton className="h-4 w-4 rounded-full" />
                        <Skeleton className="h-5 w-36" />
                      </div>
                      <Skeleton className="h-3 w-2/3 mt-2" />
                    </div>
                    <div className="p-4 space-y-3">
                      {fieldRowWidths.map((labelWidth, rowIdx) => (
                        <div key={rowIdx} className="flex items-center justify-between gap-4">
                          <Skeleton className={cn('h-3.5', labelWidth)} />
                          <Skeleton className={cn('h-4', rowIdx === 2 ? 'w-1/4' : 'w-2/5')} />
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>

              {/* Table Renderers Skeleton */}
              {(detailMetadata?.tableRenderers?.length || 0) > 0 && (
                <div className="space-y-6 mt-6">
                  {Array.from({ length: detailMetadata?.tableRenderers?.length || 1 }).map((_, index) => (
                    <div key={index} className={skeletonCardClass}>
                      <div className={`${skeletonSubtleSectionClass} p-4`}>
                        <div className="flex items-center gap-2">
                          <Skeleton className="h-5 w-32" />
                          <Skeleton className="h-5 w-8 rounded-full" />
                        </div>
                        <Skeleton className="h-4 w-48 mt-2" />
                      </div>
                      <div className="p-4">
                        <div className="space-y-2">
                          {Array.from({ length: 5 }).map((_, rowIndex) => (
                            <div key={rowIndex} className="flex gap-4">
                              {Array.from({ length: 4 }).map((_, colIndex) => (
                                <Skeleton key={colIndex} className="h-4 flex-1" />
                              ))}
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Table Renderers Skeleton (if not already shown) */}
          {hasSidebar && (detailMetadata?.tableRenderers?.length || 0) > 0 && (
            <div className="space-y-6 mt-6">
              {Array.from({ length: detailMetadata?.tableRenderers?.length || 1 }).map((_, index) => (
                <div key={index} className={skeletonCardClass}>
                  <div className={`${skeletonSubtleSectionClass} p-4`}>
                    <div className="flex items-center gap-2">
                      <Skeleton className="h-5 w-32" />
                      <Skeleton className="h-5 w-8 rounded-full" />
                    </div>
                    <Skeleton className="h-4 w-48 mt-2" />
                  </div>
                  <div className="p-4">
                    <div className="space-y-2">
                      {Array.from({ length: 5 }).map((_, rowIndex) => (
                        <div key={rowIndex} className="flex gap-4">
                          {Array.from({ length: 4 }).map((_, colIndex) => (
                            <Skeleton key={colIndex} className="h-4 flex-1" />
                          ))}
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    );
  }

  // Only show error if not refreshing and not a standalone page
  // Standalone pages can render without data
  if (error && !isRefreshing && !isStandalonePage) {
    if (isSchemaAccessDenied(errorStatusCode, error)) {
      const accessCheck = buildSchemaAccessDeniedCheck({
        schemaId: schema.id,
        dataId: data?.id ? String(data.id) : undefined,
        message: error,
        reason: errorReason,
      });
      return (
        <AccessDenied
          title="Access Denied"
          description={accessCheck.reason}
          helperText="If you believe you should have access, please contact your system administrator."
          onGoBack={onBack}
          showGoBackButton={!!onBack}
          showHomeButton={true}
          homeHref="/apps"
          onRefresh={handleRefreshAction}
          refreshing={isRefreshing}
          accessCheck={accessCheck}
        />
      );
    }

    const entityName = translatedSingularName;
    // Try to extract entity ID from data, URL, or error message
    const entityId = data?.id || (() => {
      if (typeof window !== 'undefined') {
        const pathParts = window.location.pathname.split('/');
        const dataIdIndex = pathParts.findIndex(part => part === schema.id) + 1;
        if (dataIdIndex > 0 && pathParts[dataIdIndex]) {
          return pathParts[dataIdIndex];
        }
      }
      // Try to extract from error message
      const idMatch = error.match(/ID\s+"([^"]+)"/);
      return idMatch ? idMatch[1] : null;
    })();
    
    const isNotFound = error.toLowerCase().includes('not found') || 
                      error.toLowerCase().includes('doesn\'t exist') ||
                      error.toLowerCase().includes('doesn\'t exist');
    
    return (
      <EntityNotFound
        entityName={entityName}
        entityId={entityId || undefined}
        description={isNotFound ? undefined : error}
        listHref={schema.id ? `/page/${schema.id}` : undefined}
        showListButton={!!schema.id}
        onGoBack={onBack}
        showGoBackButton={!!onBack}
        onRefresh={handleRefreshAction}
        refreshing={isRefreshing}
        errorCodeText={isNotFound ? `${entityName} Not Found` : 'Error Loading Entity'}
      />
    );
  }

  // Separate sections, component renderers, and table renderers
  const metadataSections = detailMetadata?.sections || [];
  const componentRenderers = detailMetadata?.componentRenderers || [];
  // Use allTableRenderers (includes both explicit and auto-generated) for rendering
  const tableRenderers = allTableRenderers;
  // quickActions already extracted above for debugging

  // Get default sections (includes badges if schema has badge fields)
  const defaultSections = getDefaultSections(schema);

  // Filter out default sections that already exist in metadata to avoid duplicates
  const defaultSectionIds = new Set(defaultSections.map(s => s.id));
  const filteredDefaultSections = defaultSections.filter(
    defaultSection => !metadataSections.some(metaSection => metaSection.id === defaultSection.id)
  );

  // If no metadata sections are defined, create default sections from all fields.
  // Treat `sections: []` the same as missing — an empty array is not a configured layout.
  let sections: DetailPageSection[] = [];
  if (metadataSections.length === 0) {
    // Fields to exclude (already shown in header or special fields)
    // Note: 'description' removed from excluded roles to allow textarea fields to display
    const excludedRoles = ['title', 'subtitle', 'avatar', 'image', 'icon', 'color', 'status', 'rating', 'duedate', 'code', 'person', 'parent', 'referenceEntity'];
    
    // Get all fields that should be displayed
    const displayableFields = schema?.fields?.filter(field => {
      // Exclude fields with excluded roles
      if (field.role && excludedRoles.includes(field.role)) {
        return false;
      }
      // Exclude repeating / inactive section fields (they should not appear on detail)
      if (field.sectionId) {
        const section = schema.sections?.find(s => s.id === field.sectionId);
        if (section?.isRepeatingSection) {
          return false;
        }
        if (section?.inactive === true) {
          return false;
        }
      }
      return true;
    }) || [];

    // Group fields by sectionId
    const fieldsBySection = new Map<string, any[]>();
    displayableFields.forEach(field => {
      const sectionId = field.sectionId || 'default';
      if (!fieldsBySection.has(sectionId)) {
        fieldsBySection.set(sectionId, []);
      }
      fieldsBySection.get(sectionId)!.push(field);
    });

    // Create sections from grouped fields (title/description: resolved for current language)
    const labelInformation = getT(TRANSLATION_KEYS.LABEL_INFORMATION, language ?? undefined, defaultLang);
    const lang = language ?? defaultLang;
    fieldsBySection.forEach((fields, sectionId) => {
      const schemaSection = schema.sections?.find(s => s.id === sectionId);
      if (schemaSection?.inactive === true) {
        return;
      }
      const titleFallback = typeof schemaSection?.title === 'string' ? schemaSection.title : labelInformation;
      const descFallback = typeof schemaSection?.description === 'string' ? (schemaSection.description ?? '') : '';
      const title = getSectionTranslatedTitle(schemaSection, lang, titleFallback);
      const description = getSectionTranslatedDescription(schemaSection, lang, descFallback);
      const fieldIds = fields.filter((f) => f.inactive !== true).map((f) => f.id).filter(Boolean);
      if (fieldIds.length === 0) {
        return;
      }
      const sectionLayout = schemaSection as unknown as
        | { colSpan?: number; columnArea?: 'main' | 'sidebar' }
        | undefined;
      sections.push({
        id: sectionId,
        title,
        description,
        colSpan: typeof sectionLayout?.colSpan === 'number' ? sectionLayout.colSpan : 1,
        columnArea: sectionLayout?.columnArea,
        fieldIds,
      });
    });

    // Sort sections to maintain order from schema
    if (schema.sections) {
      const sectionOrder = new Map(schema.sections.map((s, idx) => [s.id, idx]));
      sections.sort((a, b) => {
        const orderA = sectionOrder.get(a.id) ?? 999;
        const orderB = sectionOrder.get(b.id) ?? 999;
        return orderA - orderB;
      });
    }
  } else {
    // Use existing sections (default + metadata); resolve translatable title/description for current language
    const lang = language ?? defaultLang;
    const resolvedMetadataSections = metadataSections.map((sec) => ({
      ...sec,
      title: getSectionTranslatedTitle(sec, lang, typeof sec.title === 'string' ? sec.title : sec.id),
      description: getSectionTranslatedDescription(sec, lang, typeof sec.description === 'string' ? (sec.description ?? '') : ''),
    }));
    sections = [...filteredDefaultSections, ...resolvedMetadataSections];
  }

  // Content-type access: hide fields/sections the same way as the edit form / print view.
  sections = applyContentTypeOverlaysToSections(
    sections,
    schema,
    contentTypeFieldUi,
    contentTypeSectionHidden,
  );

  // Group component renderers by whether they should be in the main area or sidebar
  // For now, all components go in the main area unless specified otherwise
  const mainComponents = componentRenderers.filter((comp, index) => index < mainColumns * 2);
  const sidebarComponents = componentRenderers.slice(mainColumns * 2);
  const getDisplayedComponentName = (componentConfig: any) => {
    if (componentConfig?.componentType === 'custom') {
      return componentConfig?.componentName || 'custom';
    }
    if (componentConfig?.componentType === 'chart') {
      return componentConfig?.componentName || 'chart';
    }
    return componentConfig?.componentType || 'unknown';
  };

  // Determine if sidebar should be shown - only show if we have actual sidebar content (sections, quick actions, or sidebar components)
  // Table renderers are always full width and rendered after all components and sections, so they don't affect sidebar
  const hasSidebarSections = sections.some(s => s.columnArea === 'sidebar');
  const extraMetadataFields = getDetailPageExtraMetadataFields(pageData, schema);
  const hasExtraMetadata = extraMetadataFields.length > 0;
  const isKeyValueDataDetail = schema.id === KEY_VALUE_DATA_SCHEMA_ID;
  const hasSidebarContent =
    hasSidebarSections ||
    quickActions.length > 0 ||
    sidebarComponents.length > 0 ||
    hasExtraMetadata;
  // Only use grid layout if we actually have sidebar content to display
  const hasSidebar = hasSidebarContent;

  // If there's no sidebar sections, normalize colSpan but keep explicit full-width (2) markers.
  if (!hasSidebarSections) {
    sections = sections.map(s => ({
      ...s,
      colSpan: s.colSpan === 2 ? 2 : 1,
    }));
  }

  const fullWidthSections = hasSidebar ? sections.filter((s) => s.colSpan === 2) : [];
  const layoutSections = hasSidebar ? sections.filter((s) => s.colSpan !== 2) : sections;

  // Split sections between main and sidebar if needed
  // Use columnArea property if specified, otherwise use fallback logic
  const sectionsForMain = hasSidebar
    ? layoutSections.filter((s, index) => s.columnArea === 'main' || (!s.columnArea && index < Math.ceil(layoutSections.length / 2)))
    : layoutSections;
  const sectionsForMainDisplay = isKeyValueDataDetail
    ? sectionsForMain.filter((s) => s.id !== 'basic-information')
    : sectionsForMain;
  const sectionsForSidebar = hasSidebar
    ? layoutSections.filter((s, index) => s.columnArea === 'sidebar' || (!s.columnArea && index >= Math.ceil(layoutSections.length / 2)))
    : [];

  // Table renderers are always full width and rendered after all components and sections
  // No need to split them by columnArea

  const showToolbarProcessFlow = Boolean(processFlowEnabled && schema?.id && pageData?.id);
  const showToolbarSecondaryActions = Boolean(
    showActions && (onEdit || onDelete || onRefreshData || schema?.id),
  );

  return (
    <div className={cn("container mx-auto px-4 py-6 w-full max-w-full overflow-x-clip", className)}>
      <div className="space-y-6 pb-6 w-full min-w-0">
        {/* Header hero */}
        <DetailMotion
          disableAnimation={disableAnimation}
          initial={disableAnimation ? false : { opacity: 0, y: 20 }}
          animate={disableAnimation ? false : { opacity: 1, y: 0 }}
          transition={disableAnimation ? {} : { duration: 0.3 }}
        >
          <DetailPageHeroBanner printPlain>
            <div className="flex flex-col gap-4 sm:gap-5">
              {/* Toolbar: back + process flow/send on row 1; secondary actions wrap below on narrow */}
              <div className="flex flex-wrap items-center gap-2 sm:gap-3">
                <div className="flex min-w-0 flex-wrap items-center gap-2">
                  {showBackButton && (onBack || backUrl) && (
                    <Button
                      variant="outline"
                      size="default"
                      type="button"
                      onClick={handleBackAction}
                      disabled={anyToolbarBusy}
                      aria-busy={busyAction === 'back'}
                      className={cn(
                        'h-10 min-h-10 shrink-0 rounded-full border-white/15 bg-white/5 text-white hover:bg-white/10 hover:text-white',
                        anyToolbarBusy && 'opacity-70 cursor-wait',
                      )}
                    >
                      {busyAction === 'back' ? (
                        <Loader2 className="h-4 w-4 me-2 animate-spin" aria-hidden />
                      ) : (
                        <BackIcon className="h-4 w-4 me-2" />
                      )}
                      {showBack ? labelBack : (translatedPluralName || labelBack)}
                    </Button>
                  )}
                  {isIncomplete ? (
                    <Badge variant="warning" className="flex items-center gap-1">
                      <IconRenderer iconName="AlertTriangle" className="h-3 w-3" />
                      <span className="text-xs">Incomplete</span>
                    </Badge>
                  ) : null}
                </div>

                {showToolbarProcessFlow || showToolbarSecondaryActions ? (
                  <TooltipProvider delayDuration={300}>
                    <div
                      className={cn(
                        // One tight circular action rail.
                        // DOM: list → flow → refresh → ellipsis.
                        // RTL L→R: ellipsis → refresh → flow → list (list before flow).
                        'ms-auto flex shrink-0 flex-nowrap items-center gap-1',
                        anyToolbarBusy && 'pointer-events-none cursor-wait opacity-70',
                      )}
                      aria-disabled={anyToolbarBusy || undefined}
                    >
                      {showToolbarSecondaryActions && listHref ? (
                        <Tooltip>
                          <TooltipTrigger asChild>
                            {anyToolbarBusy ? (
                              <Button
                                variant="square"
                                size="icon"
                                type="button"
                                disabled
                                aria-busy={busyAction === 'view-list'}
                                aria-label={labelViewList}
                                className="h-10! min-h-10! w-10! min-w-10! shrink-0 rounded-full p-0 opacity-70 shadow-sm"
                              >
                                {busyAction === 'view-list' ? (
                                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
                                ) : (
                                  <LayoutList className="h-4 w-4" />
                                )}
                              </Button>
                            ) : (
                              <Button
                                variant="square"
                                size="icon"
                                asChild
                                className="h-10! min-h-10! w-10! min-w-10! shrink-0 rounded-full p-0 shadow-sm"
                              >
                                <Link
                                  href={listHref}
                                  onClick={handleViewListNavigate}
                                  aria-label={labelViewList}
                                >
                                  <LayoutList className="h-4 w-4" />
                                </Link>
                              </Button>
                            )}
                          </TooltipTrigger>
                          <TooltipContent side="bottom">{labelViewList}</TooltipContent>
                        </Tooltip>
                      ) : null}

                      {showToolbarProcessFlow ? (
                        <ProcessFlowRecordActions
                          schema={schema}
                          instanceId={String(pageData?.id)}
                          currentUserId={currentUserId}
                          contextData={processFlowContext.contextData}
                          contextLoading={processFlowContext.contextLoading}
                          contextError={processFlowContext.contextError}
                          canSend={canSend}
                          reloadContext={reloadContext}
                          hideStatusBox
                          sendOpensForm
                        />
                      ) : null}

                      {showToolbarSecondaryActions ? (
                        <>
                          {onRefreshData ? (
                            <Button
                              variant="square"
                              size="icon"
                              type="button"
                              onClick={() => {
                                if (anyToolbarBusy) return;
                                void handleRefreshAction();
                              }}
                              disabled={anyToolbarBusy}
                              aria-busy={isRefreshing || busyAction === 'refresh'}
                              aria-label={
                                isRefreshing || busyAction === 'refresh'
                                  ? labelRefreshing
                                  : labelRefresh
                              }
                              className={cn(
                                'h-10! min-h-10! w-10! min-w-10! shrink-0 gap-0! items-center justify-center rounded-full p-0 shadow-sm [&_svg]:block',
                                anyToolbarBusy && 'opacity-70 cursor-wait',
                              )}
                            >
                              <RefreshCw
                                className={cn(
                                  'h-4 w-4 block shrink-0',
                                  (isRefreshing || busyAction === 'refresh') &&
                                    'animate-spin text-violet-500',
                                )}
                              />
                            </Button>
                          ) : null}
                          <EntityRowActionsCell
                            schema={schema}
                            data={pageData}
                            inlineActionIconDensity="squircle"
                            className={cn('gap-1', anyToolbarBusy && 'pointer-events-none')}
                            menuProps={detailHierarchyMenuProps}
                          />
                        </>
                      ) : null}
                    </div>
                  </TooltipProvider>
                ) : null}
              </div>

              {/* Primary content: full-width identity, then insights */}
              <div className="flex w-full flex-col gap-4">
                <div className="flex w-full min-w-0 items-start gap-3 sm:gap-4">
                  {showAvatarInHeader ? (
                    <RoleBasedAvatar
                      schema={schema}
                      data={pageData}
                      size="xl"
                      showBorder={true}
                      showShadow={true}
                      className={cn(
                        'shrink-0',
                        headerAvatarIsSchemaIconOnly && 'hidden sm:flex',
                      )}
                    />
                  ) : null}
                  <div className="min-w-0 flex-1 space-y-2">
                    <p className="flex items-center gap-1.5 font-pitch-mono text-[10px] uppercase tracking-[0.18em] text-violet-200/70">
                      {typeof schema?.icon === 'string' && schema.icon.trim() ? (
                        <IconRenderer
                          iconName={schema.icon}
                          className="h-3.5 w-3.5 shrink-0 text-violet-200/80"
                        />
                      ) : null}
                      <span>{translatedSingularName || translatedPluralName}</span>
                    </p>
                    <div className="flex w-full min-w-0">
                      <div className="inline-flex max-w-full min-w-0 items-start gap-2">
                        <OverflowTooltip text={headerInfo.title || ''} side="bottom">
                          <h1
                            dir="auto"
                            className="min-w-0 max-w-full font-pitch-display text-xl font-semibold tracking-tight text-white sm:text-2xl lg:text-[1.75rem] text-wrap wrap-break-words line-clamp-3 leading-normal py-0.5"
                          >
                            {headerInfo.title}
                          </h1>
                        </OverflowTooltip>
                        <TestDataIcon
                          isTestData={pageData?.isTestData === true}
                          size="md"
                          className="mt-1 shrink-0"
                        />
                        {headerInfo.title ? (
                          <CopyContent
                            content={headerInfo.title}
                            tone="onDark"
                            className="mt-1 shrink-0"
                          />
                        ) : null}
                      </div>
                    </div>
                    {headerInfo.code ? (
                      <EntityRecordCodeLink
                        code={headerInfo.code}
                        size="md"
                        tone="onDark"
                      />
                    ) : null}
                    {schema.id === 'external_nodes' && pageData?.sourceUrl ? (
                      <ExternalNodeLookupSourceLine
                        schema={schema}
                        sourceUrl={String(pageData.sourceUrl)}
                        className="w-full text-sm text-violet-100/70"
                      />
                    ) : null}
                    {headerSubtitleParts.length > 0 ? (
                      <div className="flex w-full flex-wrap items-center gap-x-3 gap-y-1.5">
                        {headerSubtitleParts.map((part, index) =>
                          part.kind === 'badge' ? (
                            <span
                              key={`${part.field.id ?? part.field.name ?? index}-badge`}
                              className="inline-flex min-w-0 max-w-full items-center gap-1.5"
                            >
                              {part.fieldLabel ? (
                                <span className="shrink-0 text-sm text-violet-100/70">
                                  {part.fieldLabel}:
                                </span>
                              ) : null}
                              <BadgeViewer
                                field={part.field}
                                value={part.value}
                                badgeVariant="outline"
                                enforceVariant={false}
                                animate={false}
                                maxBadges={4}
                                className="min-w-0"
                                getItemHref={(item) =>
                                  resolveBadgeEntityPageUrl({
                                    field: part.field,
                                    row: pageData as Record<string, unknown>,
                                    item,
                                  })
                                }
                                isItemClickable={(item) =>
                                  Boolean(item.normalized?.id ?? item.id)
                                }
                              />
                            </span>
                          ) : (
                            <span
                              key={`subtitle-text-${index}`}
                              className="text-sm text-violet-100/70"
                            >
                              {part.text}
                            </span>
                          ),
                        )}
                      </div>
                    ) : null}
                    <EntityMetadata
                      createdAt={pageData?.createdAt}
                      createdBy={pageData?.createdBy}
                      updatedAt={pageData?.updatedAt}
                      updatedBy={pageData?.updatedBy}
                      variant="compact"
                      avatarType="user"
                      avatarTone="onDark"
                      className="pt-0.5 text-violet-100/70"
                    />
                  </div>
                </div>

                {(headerInfo.personField ||
                  headerInfo.duedate ||
                  hasRating ||
                  hasStatusBadge ||
                  hasEntityTypeBadge ||
                  hasEntityCategoryBadge) && (
                  <div className="flex w-full min-w-0 flex-col items-end gap-2">
                    {(headerInfo.personField || headerInfo.duedate || hasRating) ? (
                      <div className="flex flex-wrap items-center justify-end gap-x-3 gap-y-1.5">
                        {headerInfo.personField ? (
                          <div className="flex min-w-0 items-center gap-2 rounded-xl border border-white/10 bg-white/5 px-2.5 py-1.5 backdrop-blur-sm">
                            <AvatarUser
                              user={headerInfo.personField}
                              avatarType="user"
                              size="md"
                              showDialog={true}
                              tone="onDark"
                            />
                            <span className="truncate text-sm text-violet-50/90">
                              {headerInfo.personField.label}
                            </span>
                          </div>
                        ) : null}
                        {headerInfo.duedate ? (
                          <Countdown
                            expireDate={headerInfo.duedate}
                            includeTime={headerInfo.duedateIncludeTime !== false}
                            size="sm"
                            showIcon={true}
                            fieldLabel={duedateFieldLabel}
                          />
                        ) : null}
                        {hasRating ? (
                          <Rating
                            value={headerInfo.rating}
                            maxValue={5}
                            size="md"
                            showValue={true}
                          />
                        ) : null}
                      </div>
                    ) : null}
                    {(hasStatusBadge || hasEntityTypeBadge || hasEntityCategoryBadge) ? (
                      <div className="flex flex-row flex-wrap items-center justify-end gap-1.5">
                        {hasEntityCategoryBadge && entityCategoryBadgeConfig ? (
                          <Badge
                            variant={getValidBadgeVariant(entityCategoryBadgeConfig.color)}
                            className="gap-1.5 px-2.5 py-1"
                          >
                            {entityCategoryBadgeConfig.icon ? (
                              <IconRenderer iconName={entityCategoryBadgeConfig.icon} className="h-3 w-3" />
                            ) : null}
                            <span className="text-xs">{entityCategoryBadgeConfig.label}</span>
                          </Badge>
                        ) : null}
                        {hasEntityTypeBadge && entityTypeBadgeConfig ? (
                          <Badge
                            variant={getValidBadgeVariant(entityTypeBadgeConfig.color)}
                            className="gap-1.5 px-2.5 py-1"
                          >
                            {entityTypeBadgeConfig.icon ? (
                              <IconRenderer iconName={entityTypeBadgeConfig.icon} className="h-3 w-3" />
                            ) : null}
                            <span className="text-xs">{entityTypeBadgeConfig.label}</span>
                          </Badge>
                        ) : null}
                        {hasStatusBadge ? (
                          <Badge variant={badgeConfig.color ?? 'outline'} className="gap-1.5 px-2.5 py-1">
                            {badgeConfig.icon ? (
                              <IconRenderer iconName={badgeConfig.icon} className="h-3 w-3" />
                            ) : null}
                            <span className="text-xs">{badgeConfig.label}</span>
                          </Badge>
                        ) : null}
                      </div>
                    ) : null}
                  </div>
                )}
              </div>

              {processFlowEnabled && schema?.id && pageData?.id ? (
                <ProcessFlowInstanceContext
                  schemaId={schema.id}
                  instanceId={String(pageData.id)}
                  variant="header"
                  forceDarkSurface
                  className="w-full"
                  contextData={processFlowContext.contextData}
                  contextLoading={processFlowContext.contextLoading}
                  contextError={processFlowContext.contextError}
                  onCurrentActivityPress={openStepDetailForActivity}
                  recordDueAt={headerInfo.duedate ?? null}
                />
              ) : null}
            </div>
          </DetailPageHeroBanner>
        </DetailMotion>

        {showCrudSourceParentSection && crudSourceParentSchemaId && pageData?.id ? (
          <CrudSourceParentSection
            childSchemaId={schema.id}
            childEntityId={String(pageData.id)}
            parentSchemaId={crudSourceParentSchemaId}
            parentInstanceId={rowCrudSourceStamp?.sourceInstanceId}
            onOpenParentEdit={handleOpenParentEdit}
          />
        ) : null}

        {/* Quick Actions, hierarchy actions section, and Tags - Mobile only */}
        {(quickActions.length > 0 ||
          showHierarchyActionsSection ||
          hasExtraMetadata ||
          hasRelatedCompanies ||
          hasRelatedTenants ||
          hasRating ||
          headerInfo.duedate) && (
          <DetailMotion disableAnimation={disableAnimation}
            initial={disableAnimation ? false : { opacity: 0, y: 20 }}
            animate={disableAnimation ? false : { opacity: 1, y: 0 }}
            transition={disableAnimation ? {} : { duration: 0.3, delay: 0.15 }}
            className="block lg:hidden space-y-4"
          >
            {/* Quick Actions - Mobile */}
            {quickActions.length > 0 && (
              <div className={DETAIL_PAGE_PANEL_CLASS}>
                <DynamicQuickActions
                  actions={quickActions}
                  schema={schema}
                  data={pageData}
                  disableAnimation={disableAnimation}
                  schemaCache={targetSchemaCache}
                  onActionClick={customQuickActionHandler}
                />
              </div>
            )}

            {showHierarchyActionsSection ? (
              <EntityRowActionsCell
                schema={schema}
                data={pageData}
                layout="section"
                includeSurfaceQuickActions={false}
                menuProps={detailHierarchyMenuProps}
                sectionClassName={DETAIL_PAGE_CARD_CLASS}
              />
            ) : null}

            {/* Extra metadata (flow / publish keys not on schema) - Mobile */}
            {hasExtraMetadata && (
              <DynamicInfoCard
                section={{
                  id: 'detail-extra-metadata',
                  title: 'Metadata',
                  fieldIds: [],
                }}
                schema={schema}
                data={pageData}
                syntheticFields={extraMetadataFields}
                disableAnimation={disableAnimation}
              />
            )}

            {/* Tags/Badges - Mobile */}
            {(hasRelatedCompanies || hasRelatedTenants || hasRating || headerInfo.duedate) && (
              <CardWrapper
                config={{
                  id: 'tags',
                  name: labelTags,
                  styling: {
                    variant: 'default',
                    size: 'md'
                  }
                }}
                className={DETAIL_PAGE_CARD_CLASS}
              >
                <CardHeader className={DETAIL_PAGE_CARD_HEADER_CLASS}>
                  <CardTitle className="text-base font-semibold tracking-tight text-slate-900 dark:text-zinc-100">
                    {labelTags}
                  </CardTitle>
                </CardHeader>
                <CardContent>
                <div className="flex items-center gap-2 flex-wrap">
                  {/* Related Companies */}
                  {hasRelatedCompanies && (
                    <div>
                      <BadgeViewer
                        field={{
                          id: 'relatedCompanies',
                          name: 'relatedCompanies',
                          component: 'picker',
                          targetSchema: 'companies',
                        } as any}
                        value={relatedCompaniesValue}
                        badgeVariant="outline"
                        enforceVariant={false}
                        animate={!disableAnimation}
                        maxBadges={0}
                      />
                    </div>
                  )}
                  {/* Related Tenants */}
                  {hasRelatedTenants && (
                    <div>
                      <BadgeViewer
                        field={{
                          id: 'relatedTenants',
                          name: 'relatedTenants',
                          component: 'picker',
                          targetSchema: 'tenants',
                        } as any}
                        value={relatedTenantsValue}
                        badgeVariant="outline"
                        enforceVariant={false}
                        animate={!disableAnimation}
                        maxBadges={0}
                      />
                    </div>
                  )}
                  {hasRating && (
                    <DetailMotion disableAnimation={disableAnimation} whileHover={{ x: 2 }} transition={{ duration: 0.15 }}>
                      <Rating
                        value={headerInfo.rating}
                        maxValue={5}
                        size="md"
                        showValue={true}
                      />
                    </DetailMotion>
                  )}
                  {headerInfo.duedate && (
                    <Countdown
                      expireDate={headerInfo.duedate}
                      includeTime={headerInfo.duedateIncludeTime !== false}
                      size="sm"
                      showIcon={true}
                      fieldLabel={duedateFieldLabel}
                    />
                  )}
                </div>
                </CardContent>
              </CardWrapper>
            )}
          </DetailMotion>
        )}

        {/* Parent Link (hierarchical) - rendered before first section */}
        {(showParentLinkSkeleton || resolvedParentOption) && schema?.id && (
          <DetailMotion disableAnimation={disableAnimation}
            initial={disableAnimation ? false : { opacity: 0, y: 8 }}
            animate={disableAnimation ? false : { opacity: 1, y: 0 }}
            transition={disableAnimation ? {} : { duration: 0.25, delay: 0.08 }}
            className="mb-2"
          >
            <CardWrapper
              config={{
                id: 'parent-hierarchical',
                name: labelParent,
                styling: { variant: 'default', size: 'md' },
              }}
              className={DETAIL_PAGE_CARD_CLASS}
            >
              <CardContent className="py-3">
                {showParentLinkSkeleton || !resolvedParentOption ? (
                  <div className="flex items-center gap-2" aria-busy="true" aria-label={ariaLoadingParent}>
                    <Skeleton className="h-4 w-14" />
                    <Skeleton className="h-4 w-48 max-w-[60%]" />
                  </div>
                ) : (
                  <div className="flex items-center gap-2 text-sm text-slate-600 dark:text-slate-300">
                    <span className="font-medium">{labelParent}:</span>
                    <Link
                      href={`/page/${schema.id}/${resolvedParentOption.id}`}
                      className="text-violet-700 dark:text-violet-300 hover:underline"
                    >
                      {resolvedParentOption.label}
                    </Link>
                  </div>
                )}
              </CardContent>
            </CardWrapper>
          </DetailMotion>
        )}

        {(showReferenceLinkSkeleton || resolvedReferenceOption) && schema?.id && (
          <DetailMotion disableAnimation={disableAnimation}
            initial={disableAnimation ? false : { opacity: 0, y: 8 }}
            animate={disableAnimation ? false : { opacity: 1, y: 0 }}
            transition={disableAnimation ? {} : { duration: 0.25, delay: 0.09 }}
            className="mb-2"
          >
            <CardWrapper
              config={{
                id: 'reference-entity',
                name: resolveEntitySystemFieldLabel('reference', schema, language, defaultLang),
                styling: { variant: 'default', size: 'md' },
              }}
              className={DETAIL_PAGE_CARD_CLASS}
            >
              <CardContent className="py-3">
                {showReferenceLinkSkeleton || !resolvedReferenceOption ? (
                  <div className="flex items-center gap-2" aria-busy="true" aria-label={ariaLoadingReference}>
                    <Skeleton className="h-4 w-24" />
                    <Skeleton className="h-4 w-52 max-w-[60%]" />
                  </div>
                ) : (
                  <div className="flex items-center gap-2 text-sm text-slate-600 dark:text-slate-300">
                    <span className="font-medium">
                      {resolveEntitySystemFieldLabel('reference', schema, language, defaultLang)}:
                    </span>
                    <Link
                      href={`/page/${schema.id}/${resolvedReferenceOption.id}`}
                      className="text-violet-700 dark:text-violet-300 hover:underline"
                    >
                      {resolvedReferenceOption.label}
                    </Link>
                  </div>
                )}
              </CardContent>
            </CardWrapper>
          </DetailMotion>
        )}

        {/* Main Content Grid */}
        {hasSidebar ? (
          <div className={cn(
            "grid gap-6",
            totalColumns === 2 && "grid-cols-1 md:grid-cols-2",
            totalColumns === 3 && "grid-cols-1 md:grid-cols-2 lg:grid-cols-3",
            totalColumns === 4 && "grid-cols-1 md:grid-cols-2 lg:grid-cols-4"
          )}>
            {processFlowEnabled ? (
              <ProcessFlowChildTasksAccordion
                schemaId={schema.id}
                instanceId={String(pageData.id)}
                className={cn(
                  totalColumns === 2 && 'md:col-span-2',
                  totalColumns === 3 && 'lg:col-span-3',
                  totalColumns === 4 && 'lg:col-span-4',
                )}
              />
            ) : null}
            {processFlowEnabled && contextData?.childProcessSummaries?.length ? (
              <ProcessFlowChildProcessesPanel
                summaries={contextData.childProcessSummaries}
                className={cn(
                  totalColumns === 2 && 'md:col-span-2',
                  totalColumns === 3 && 'lg:col-span-3',
                  totalColumns === 4 && 'lg:col-span-4',
                )}
              />
            ) : null}
            {/* Main Content Area */}
            <div className={cn(
              "space-y-6",
              mainColumns === 2 && "md:col-span-2",
              mainColumns === 3 && "md:col-span-2 lg:col-span-3",
              mainColumns === 1 && "md:col-span-1"
            )}>
              {/* Component Renderers (e.g., KPIIndicators) */}
              {mainComponents.length > 0 && (
                <DetailMotion disableAnimation={disableAnimation}
                  initial={disableAnimation ? false : { opacity: 0, y: 20 }}
                  animate={disableAnimation ? false : { opacity: 1, y: 0 }}
                  transition={disableAnimation ? {} : { duration: 0.3, delay: 0.1 }}
                >
                  <GridBuilder
                    config={{
                      id: 'detail-components-grid',
                      name: 'Detail Components Grid',
                      columns: 2,
                      gap: gap,
                      responsive: true
                    }}
                  >
                    {mainComponents.map((compConfig, index) => (
                      <div key={compConfig.id} className="space-y-2">
                        <div className="text-xs text-slate-500 dark:text-slate-400">
                          Component: {getDisplayedComponentName(compConfig)}
                        </div>
                        <ComponentRenderer
                          config={compConfig}
                          schema={schema}
                          data={pageData}
                          index={index}
                          disableAnimation={disableAnimation}
                          customComponents={customComponents}
                        />
                      </div>
                    ))}
                  </GridBuilder>
                </DetailMotion>
              )}

              {/* AI Agent Response Containers */}
              {aiAgentResponseActions.length > 0 && (
                <div className={hasSidebarSections ? "grid grid-cols-1 md:grid-cols-2 gap-6" : "grid grid-cols-1 gap-6"}>
                  {aiAgentResponseActions.map((action, index) => (
                    <div key={action.id}>
                      <DynamicAiAgentResponseContainer
                        action={action}
                        schema={schema}
                        data={pageData}
                        index={index + mainComponents.length + sectionsForMain.length}
                        disableAnimation={disableAnimation}
                      />
                    </div>
                  ))}
                </div>
              )}

              {isKeyValueDataDetail && (
                <KeyValueDataBasicInfoSection
                  schema={schema}
                  data={pageData}
                  disableAnimation={disableAnimation}
                />
              )}

              {/* Info Cards - Full Width when no sidebar, Two Column Grid when sidebar exists */}
              {sectionsForMainDisplay.length > 0 && (
                <div className={hasSidebarSections ? "grid grid-cols-1 md:grid-cols-2 gap-6" : "grid grid-cols-1 gap-6"}>
                  {sectionsForMainDisplay.map((section, index) => {
                    // Check if this section should span full width (colSpan: 2)
                    const shouldSpanFull = section.colSpan === 2;
                    return (
                      <div 
                        key={section.id}
                        className={shouldSpanFull ? "md:col-span-2" : ""}
                      >
                        <DynamicInfoCard
                          section={section}
                          schema={schema}
                          data={pageData}
                          index={index + mainComponents.length + aiAgentResponseActions.length}
                          disableAnimation={disableAnimation}
                          contentTypeFieldUi={contentTypeFieldUi}
                        />
                      </div>
                    );
                  })}
                </div>
              )}

              {isKeyValueDataDetail && (
                <KeyValueDataDetailSection
                  schema={schema}
                  data={pageData}
                  disableAnimation={disableAnimation}
                />
              )}
            </div>

            {/* Sidebar - only show if there are sidebar sections, quick actions, hierarchy actions, or extra metadata */}
            {(hasSidebarSections ||
              quickActions.length > 0 ||
              showHierarchyActionsSection ||
              sectionsForSidebar.length > 0 ||
              hasExtraMetadata) && (
              <div className={cn(
                "space-y-6",
                sidebarColumns === 1 && "md:col-span-1 lg:col-span-1",
                sidebarColumns === 2 && "md:col-span-2 lg:col-span-2",
                !sidebarColumns && "md:col-span-1 lg:col-span-1"
              )}>
                {/* Quick Actions - shown first in sidebar before badges */}
                {quickActions.length > 0 && (
                  <div className="hidden lg:block">
                    <DynamicQuickActions
                      actions={quickActions}
                      schema={schema}
                      data={pageData}
                      disableAnimation={disableAnimation}
                      schemaCache={targetSchemaCache}
                      onActionClick={customQuickActionHandler}
                      language={language ?? undefined}
                    />
                  </div>
                )}

                {showHierarchyActionsSection ? (
                  <div className="hidden lg:block">
                    <EntityRowActionsCell
                      schema={schema}
                      data={pageData}
                      layout="section"
                      includeSurfaceQuickActions={false}
                      menuProps={detailHierarchyMenuProps}
                      sectionClassName={DETAIL_PAGE_CARD_CLASS}
                    />
                  </div>
                ) : null}

                {/* Tags/Badges - Desktop Sidebar */}
                {(hasRelatedCompanies || hasRelatedTenants || hasRating || headerInfo.duedate) && (
                  <div className="hidden lg:block">
                    <CardWrapper
                      config={{
                        id: 'tags',
                        name: labelTags,
                        styling: {
                          variant: 'default',
                          size: 'md'
                        }
                      }}
                      className={DETAIL_PAGE_CARD_CLASS}
                    >
                      <CardHeader className={DETAIL_PAGE_CARD_HEADER_CLASS}>
                        <CardTitle className="text-base font-semibold tracking-tight text-slate-900 dark:text-zinc-100">
                          {labelTags}
                        </CardTitle>
                      </CardHeader>
                      <CardContent>
                        <div className="flex items-center gap-2 flex-wrap">
                        {/* Related Companies */}
                        {hasRelatedCompanies && (
                          <div>
                            <BadgeViewer
                              field={{
                                id: 'relatedCompanies',
                                name: 'relatedCompanies',
                                component: 'picker',
                                targetSchema: 'companies',
                              } as any}
                              value={relatedCompaniesValue}
                              badgeVariant="outline"
                              enforceVariant={false}
                              animate={!disableAnimation}
                              maxBadges={0}
                            />
                          </div>
                        )}
                        {/* Related Tenants */}
                        {hasRelatedTenants && (
                          <div>
                            <BadgeViewer
                              field={{
                                id: 'relatedTenants',
                                name: 'relatedTenants',
                                component: 'picker',
                                targetSchema: 'tenants',
                              } as any}
                              value={relatedTenantsValue}
                              badgeVariant="outline"
                              enforceVariant={false}
                              animate={!disableAnimation}
                              maxBadges={0}
                            />
                          </div>
                        )}
                        {hasRating && (
                          <DetailMotion disableAnimation={disableAnimation} whileHover={{ x: 2 }} transition={{ duration: 0.15 }}>
                            <Rating
                              value={headerInfo.rating}
                              maxValue={5}
                              size="md"
                              showValue={true}
                            />
                          </DetailMotion>
                        )}
                        {headerInfo.duedate && (
                          <Countdown
                            expireDate={headerInfo.duedate}
                            includeTime={headerInfo.duedateIncludeTime !== false}
                            size="sm"
                            showIcon={true}
                            fieldLabel={duedateFieldLabel}
                          />
                        )}
                        </div>
                      </CardContent>
                    </CardWrapper>
                  </div>
                )}

                {/* Extra metadata (flow / publish keys not on schema) - Desktop Sidebar */}
                {hasExtraMetadata && (
                  <DetailMotion disableAnimation={disableAnimation} className="hidden lg:block">
                    <DynamicInfoCard
                      section={{
                        id: 'detail-extra-metadata',
                        title: 'Metadata',
                        fieldIds: [],
                      }}
                      schema={schema}
                      data={pageData}
                      syntheticFields={extraMetadataFields}
                      disableAnimation={disableAnimation}
                    />
                  </DetailMotion>
                )}

                {/* Sidebar Component Renderers */}
                {sidebarComponents.map((compConfig, index) => (
                  <div key={compConfig.id} className="space-y-2">
                    <div className="text-xs text-slate-500 dark:text-slate-400">
                      Component: {getDisplayedComponentName(compConfig)}
                    </div>
                    <ComponentRenderer
                      config={compConfig}
                      schema={schema}
                      data={pageData}
                      index={index + sections.length}
                      disableAnimation={disableAnimation}
                      customComponents={customComponents}
                    />
                  </div>
                ))}

                {/* Sidebar Info Cards */}
                {sectionsForSidebar.length > 0 && (
                  <div className="space-y-6">
                    {sectionsForSidebar.map((section, index) => (
                      <DynamicInfoCard
                        key={section.id}
                        section={section}
                        schema={schema}
                        data={pageData}
                        index={index + mainComponents.length + sectionsForMain.length}
                        disableAnimation={disableAnimation}
                        contentTypeFieldUi={contentTypeFieldUi}
                      />
                    ))}
                  </div>
                )}
              </div>
            )}

            {fullWidthSections.length > 0 && (
              <div
                className={cn(
                  'space-y-6',
                  totalColumns === 2 && 'md:col-span-2',
                  totalColumns === 3 && 'lg:col-span-3',
                  totalColumns === 4 && 'lg:col-span-4',
                )}
              >
                {fullWidthSections.map((section, index) => (
                  <DynamicInfoCard
                    key={section.id}
                    section={section}
                    schema={schema}
                    data={pageData}
                    index={
                      index +
                      mainComponents.length +
                      sectionsForMain.length +
                      sectionsForSidebar.length
                    }
                    disableAnimation={disableAnimation}
                    contentTypeFieldUi={contentTypeFieldUi}
                  />
                ))}
              </div>
            )}
          </div>
        ) : (
          <div className="space-y-6">
            {processFlowEnabled ? (
              <ProcessFlowChildTasksAccordion
                schemaId={schema.id}
                instanceId={String(pageData.id)}
              />
            ) : null}
            {processFlowEnabled && contextData?.childProcessSummaries?.length ? (
              <ProcessFlowChildProcessesPanel summaries={contextData.childProcessSummaries} />
            ) : null}
            {/* Component Renderers (e.g., KPIIndicators) */}
            {mainComponents.length > 0 && (
              <DetailMotion disableAnimation={disableAnimation}
                initial={disableAnimation ? false : { opacity: 0, y: 20 }}
                animate={disableAnimation ? false : { opacity: 1, y: 0 }}
                transition={disableAnimation ? {} : { duration: 0.3, delay: 0.1 }}
              >
                <GridBuilder
                  config={{
                    id: 'detail-components-grid',
                    name: 'Detail Components Grid',
                    columns: 2,
                    gap: gap,
                    responsive: true
                  }}
                >
                  {mainComponents.map((compConfig, index) => (
                    <div key={compConfig.id} className="space-y-2">
                      <div className="text-xs text-slate-500 dark:text-slate-400">
                        Component: {getDisplayedComponentName(compConfig)}
                      </div>
                      <ComponentRenderer
                        config={compConfig}
                        schema={schema}
                        data={pageData}
                        index={index}
                        disableAnimation={disableAnimation}
                        customComponents={customComponents}
                      />
                    </div>
                  ))}
                </GridBuilder>
              </DetailMotion>
            )}

            {/* AI Agent Response Containers */}
            {aiAgentResponseActions.length > 0 && (
              <div className="grid grid-cols-1 gap-6">
                {aiAgentResponseActions.map((action, index) => (
                  <div key={action.id}>
                    <DynamicAiAgentResponseContainer
                      action={action}
                      schema={schema}
                      data={pageData}
                      index={index + mainComponents.length + sectionsForMain.length}
                      disableAnimation={disableAnimation}
                    />
                  </div>
                ))}
              </div>
            )}

            {isKeyValueDataDetail && (
              <KeyValueDataBasicInfoSection
                schema={schema}
                data={pageData}
                disableAnimation={disableAnimation}
              />
            )}

            {/* Info Cards - Full Width when no sidebar, Two Column Grid when sidebar exists */}
            {sectionsForMainDisplay.length > 0 && (
              <div className={hasSidebarSections ? "grid grid-cols-1 md:grid-cols-2 gap-6" : "grid grid-cols-1 gap-6"}>
                {sectionsForMainDisplay.map((section, index) => {
                  // Check if this section should span full width (colSpan: 2)
                  // Only apply when there's a sidebar, otherwise sections are full width
                  const shouldSpanFull = hasSidebarSections && section.colSpan === 2;
                  return (
                    <div 
                      key={section.id}
                      className={shouldSpanFull ? "md:col-span-2" : ""}
                    >
                      <DynamicInfoCard
                        section={section}
                        schema={schema}
                        data={pageData}
                        index={index + mainComponents.length + aiAgentResponseActions.length}
                        disableAnimation={disableAnimation}
                        contentTypeFieldUi={contentTypeFieldUi}
                      />
                    </div>
                  );
                })}
              </div>
            )}

            {isKeyValueDataDetail && (
              <KeyValueDataDetailSection
                schema={schema}
                data={pageData}
                disableAnimation={disableAnimation}
              />
            )}
          </div>
        )}

        {/* Table Renderers - Full Width (Always after components and sections, regardless of sidebar) */}
        {tableRenderers.length > 0 && (
          <div className="space-y-6 mt-6 w-full min-w-0">
            {tableRenderers.map((tableConfig, index) => (
              <DynamicRepeatingTableViewer
                key={tableConfig.id}
                config={tableConfig}
                schema={schema}
                data={data}
                index={index + mainComponents.length + sectionsForMain.length}
                disableAnimation={disableAnimation}
                sourceSchemaId={schema.id}
                sourceId={pageData?.id}
                showRefreshButton
                externalRefreshKey={relatedTablesRefreshKey}
                readOnly={processFlowEnabled && !processFlowCanEdit}
                initialTargetSchema={
                  tableConfig.targetSchema
                    ? targetSchemaCache[tableConfig.targetSchema]
                    : null
                }
              />
            ))}
          </div>
        )}

        {/* Auto Table Renderers - Show relations to uncovered target schemas */}
        {relatedSchemas.length > 0 && (
        <>
            <EndLine
              label={getT(
                TRANSLATION_KEYS.DETAIL_RELATIONS_TITLE,
                language ?? defaultLang,
                defaultLang
              )}
            />
            <div className="space-y-6 mt-6 w-full min-w-0">
            {relatedSchemas.map((targetSchema, index) => (
              <DynamicRepeatingTableViewer
                key={`auto-table-${targetSchema}`}
                config={{
                  id: `auto-table-${targetSchema}`,
                  schemaId: schema.id,
                  sectionId: '',
                  targetSchema: targetSchema,
                  // relationTypeId is optional - if not provided, will fetch all relations to this targetSchema
                }}
                schema={schema}
                data={data}
                index={tableRenderers.length + index + mainComponents.length + sectionsForMain.length}
                disableAnimation={disableAnimation}
                sourceSchemaId={schema.id}
                sourceId={pageData?.id}
                showRefreshButton
                externalRefreshKey={relatedTablesRefreshKey}
                readOnly={processFlowEnabled && !processFlowCanEdit}
                initialTargetSchema={targetSchemaCache[targetSchema]}
              />
            ))}
          </div>
          </>
        )}

        {schema?.allowHierarchicalParent && pageData?.id && (
          <>
            <EndLine
              label={getT(
                TRANSLATION_KEYS.DETAIL_HIERARCHY_TITLE,
                language ?? defaultLang,
                defaultLang,
              )}
            />
            <DetailEntityHierarchySection
              schema={schema}
              anchorId={String(pageData.id)}
            />
          </>
        )}
      </div>

      {schema?.id && pageData?.id && graphAnalysisOpen ? (
        <EntityRelationsGraphDialog
          open={graphAnalysisOpen}
          onOpenChange={setGraphAnalysisOpen}
          seed={{ schemaId: schema.id, instanceId: String(pageData.id) }}
          entityTitle={headerInfo.title}
        />
      ) : null}

      {schema?.id && pageData?.id && whiteboardsOpen ? (
        <WhiteboardsListDialog
          open={whiteboardsOpen}
          onOpenChange={setWhiteboardsOpen}
          schemaId={schema.id}
          instanceId={String(pageData.id)}
          entityTitle={headerInfo.title}
        />
      ) : null}

      {/* Discussions dialog for detail page */}
      {schema?.id && pageData?.id && discussionOpen ? (
        <DiscussionsDialog
          isOpen={discussionOpen}
          onOpenChange={setDiscussionOpen}
          readOnly={processFlowEnabled && !processFlowCanEdit}
          config={{
            schemaId: schema.id,
            instanceId: String(pageData.id),
            currentUserId: useUserStore.getState().user?.id ?? undefined,
          }}
        />
      ) : null}

      {schema?.id && pageData?.id && auditTrailOpen ? (
        <AuditTrailDialog
          isOpen={auditTrailOpen}
          onOpenChange={setAuditTrailOpen}
          schemaId={schema.id}
          instanceId={String(pageData.id)}
          schema={schema}
        />
      ) : null}

      {/* Edit Modal - use preloaded detail entity with hydrated parent label to avoid extra picker hydration calls. */}
      {editEntityId && schema?.id && data?.id && (
        <FormModal
          key={`edit-${editEntityId}-${schema.id}-${editAdminBypass ? 'admin' : 'std'}`}
          schemaId={schema.id}
          entityId={editEntityId}
          mode="edit"
          getInitialSchema={editFormGetInitialSchema}
          getInitialEntityData={editFormGetInitialEntityData}
          onSuccess={handleEditFormSuccess}
          onClose={handleEditFormClose}
          processFlowAdminBypassEdit={editAdminBypass}
          headerActions={editFormHeaderActions}
          crudSourceParentSchemaId={
            rowCrudSourceStamp?.sourceSchema || schema.sourceSchemaForCrud || undefined
          }
          crudSourceParentInstanceId={rowCrudSourceStamp?.sourceInstanceId}
          entityRowMenuHandlers={{
            onDelete:
              schemaCaps.canDelete && !directEditBlockedByCrudSource
                ? onDelete
                : undefined,
            onAuditTrail: () => setAuditTrailOpen(true),
            onGraphAnalysis: () => setGraphAnalysisOpen(true),
          }}
        />
      )}

      {parentEditSchemaId && parentEditEntityId ? (
        <FormModal
          key={`parent-edit-${parentEditSchemaId}-${parentEditEntityId}`}
          schemaId={parentEditSchemaId}
          entityId={parentEditEntityId}
          mode="edit"
          onSuccess={handleParentEditFormSuccess}
          onClose={handleParentEditFormClose}
        />
      ) : null}

      {processFlowEnabled ? stepDetailDrawer : null}
    </div>
  );
};

DynamicDetailPageRenderer.displayName = 'DynamicDetailPageRenderer';

