'use client';

import dynamic from 'next/dynamic';
import { motion } from 'framer-motion';
import {
  AlertCircle,
  BarChart3,
  Building,
  CheckCircle,
  Clock,
  GitBranchPlus,
  Loader2,
  Plus,
  Sparkles,
  Star
} from 'lucide-react';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLatestRef } from '@/gradian-ui/shared/hooks/use-latest-ref';
import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useSetLayoutProps } from '@/gradian-ui/layout/contexts/LayoutPropsContext';
import { Spinner } from '@/components/ui/spinner';
import { Skeleton } from '@/components/ui/skeleton';
import { Button } from '@/components/ui/button';
import { EntityRowActionsCell } from './EntityRowActionsCell';
import { DynamicQuickActions } from './DynamicQuickActions';
import { getSurfaceQuickActions } from '@/gradian-ui/data-display/utils/surface-quick-actions';
import { visibleListPageCustomButtons } from '@/gradian-ui/data-display/utils/list-page-custom-buttons.util';
import { buildEntityRowMenuProps } from '@/gradian-ui/data-display/utils/build-entity-row-menu-props';
import { getDiscussionCount } from '@/gradian-ui/data-display/utils';
import { EmptyState } from './EmptyState';
import { StatusFilterTabs } from './StatusFilterTabs';
import { useStatusGroupOptions } from '@/gradian-ui/data-display/hooks/use-status-group-options';
import {
  applyStatusTabToFilterGroup,
  getActiveStatusTabId,
  STATUS_TAB_ALL,
} from '@/gradian-ui/data-display/utils/status-filter-tabs.util';
import { BulkSelectionActionBar } from './BulkSelectionActionBar';
import { FormSchema } from '@/gradian-ui/schema-manager/types/form-schema';
import { AccessDenied } from '@/gradian-ui/schema-manager/components/AccessDenied';
import { DynamicFilterPane } from '@/gradian-ui/shared/components';
import { asFormSchema, getSchemaTranslatedSingularName, getSchemaTranslatedPluralName, getSchemaTranslatedDescription, getSectionTranslatedTitle } from '@/gradian-ui/schema-manager/utils/schema-utils';
import { isFieldHiddenInListOrRelatedTable } from '@/gradian-ui/schema-manager/utils/list-view-field-visibility.util';
import { resolveEmptyStateEntityLabel } from '@/gradian-ui/data-display/utils/resolve-empty-state-label.util';
import { useDynamicEntity } from '@/gradian-ui/shared/hooks';
import {
  buildSchemaAccessDeniedCheck,
  isSchemaAccessDenied,
} from '@/gradian-ui/shared/utils/schema-access-denied.util';
import {
  useEnsureProcessFlowEligibility,
  useIsProcessFlowEligible,
} from '@/domains/process-flow/hooks/useProcessFlowEligibility';
import { getValueByRole, getSingleValueByRole } from '../../form-builder/form-elements/utils/field-resolver';
import { LoadingSkeleton } from '@/gradian-ui/layout/components';
import { IconRenderer } from '@/gradian-ui/shared/utils/icon-renderer';
import { resolveRtlDirectionalIconName } from '@/gradian-ui/shared/hooks/use-back-icon';
import { useCompanyStore } from '@/stores/company.store';
import { useUserStore } from '@/stores/user.store';
import { useViewAsStore } from '@/stores/view-as.store';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion';
import { ImageText } from '@/gradian-ui/form-builder/form-elements/components/ImageText';
import { apiRequest } from '@/gradian-ui/shared/utils/api';
import { useCompanies } from '@/gradian-ui/shared/hooks/use-companies';
import { useCompanyScopeIds } from '@/gradian-ui/shared/hooks/use-company-scope-ids';
import { loggingCustom } from '@/gradian-ui/shared/utils/logging-custom';
import { LogType } from '@/gradian-ui/shared/configs/log-config';
import { componentRenderDevLog } from '@/gradian-ui/form-builder/utils/form-modal-dev-log';
import { debounce, cn } from '@/gradian-ui/shared/utils';
import { schemaUiCapabilities } from '@/gradian-ui/shared/utils/schema-access-mappings.util';
import { useSharedSchemaRecordMutationAccess } from '@/gradian-ui/shared/hooks/use-shared-schema-record-mutation-access';
import { toast } from '@/components/ui/sonner';
import { useSchemaById } from '@/gradian-ui/schema-manager/hooks/use-schema-by-id';
import { UI_PARAMS } from '@/gradian-ui/shared/configs/ui-config';
import type { TableConfig, TableColumn } from '@/gradian-ui/data-display/table/types';
import {
  isEntityCodeLockedBySerialization,
  isEntityCodeTableField,
} from '@/gradian-ui/data-display/utils/entity-code-display.util';
import { DynamicPagination } from './DynamicPagination';
import { useEntityHierarchyActions } from '@/gradian-ui/data-display/hierarchy/useEntityHierarchyActions';
import {
  fetchHierarchyExportGraph,
  hierarchyEntitiesToGraphExport,
} from '@/gradian-ui/data-display/hierarchy/hierarchy-entities-to-graph.util';
import { fetchEntityListForExport } from '@/gradian-ui/data-display/utils/fetch-entity-list-for-export';
import {
  applyFlatHierarchyMutation,
  buildUpsertMutationFromEntity,
  normalizeEntityFromMutationResult,
} from '@/gradian-ui/schema-manager/utils/hierarchy-mutation.util';
import type { HierarchyMutation } from '@/gradian-ui/schema-manager/utils/hierarchy-mutation.util';
import {
  collectLeafEntities,
  getParentIdFromEntity,
} from '@/gradian-ui/schema-manager/utils/hierarchy-utils';
import { DEFAULT_LIMIT } from '@/gradian-ui/shared/utils/pagination-utils';
import { RepeatingSectionButton } from './RepeatingSectionButton';
import { Table2 } from 'lucide-react';
import { useLanguageStore } from '@/stores/language.store';
import { getT, getDefaultLanguage, resolveDisplayLabel, isRTL, resolveSchemaFieldLabel } from '@/gradian-ui/shared/utils/translation-utils';
import { resolveLocalizedField } from '@/gradian-ui/shared/utils/localization';
import { TRANSLATION_KEYS, dataTranslationKeys } from '@/gradian-ui/shared/translations';
import { processFlowTranslationKeys } from '@/gradian-ui/shared/translations/process-flow';
import { EntityMetadata } from './CreateUpdateDetail';
import { Switch } from '@/gradian-ui/form-builder/form-elements/components/Switch';
import { SortConfig } from '@/gradian-ui/shared/utils/sort-utils';
import { getInitialSortConfig, getInitialGroupConfig, getInitialDataViews } from '@/gradian-ui/shared/utils/default-settings-utils';
import {
  enrichFilterFromMatchingDefaultView,
  getDefaultViewFilterGroup,
  getSchemaDefaultView,
} from '@/gradian-ui/schema-manager/utils/default-views.util';
import { useMediaQuery } from '@/gradian-ui/shared/hooks/use-media-query';
import {
  pickResponsiveListViewMode,
  resolveResponsiveListViewDefault,
  RESPONSIVE_LIST_VIEW_MD_QUERY,
} from '@/gradian-ui/data-display/utils/responsive-list-view-default';
import type { FilterGroup } from '@/gradian-ui/data-display/types';
import {
  createEmptyFilterGroup,
  encodeGenoraFilterForUrl,
  isFilterGroupEmpty,
  parseGenoraFilterFromUrlParam,
  toGenoraFilterPayload,
} from '@/gradian-ui/data-display/utils/filter-group.util';
import { buildSchemaGrouped, type SchemaGroupNode } from '@/gradian-ui/data-display/utils/grouping-display';
import { normalizeOptionArray } from '@/gradian-ui/form-builder/form-elements/utils/option-normalizer';
import type { NormalizedOption } from '@/gradian-ui/form-builder/form-elements/utils/option-normalizer';
import type { KanbanColumnMeta } from '@/gradian-ui/data-display/kanban';
import { fetchKanbanFieldOptions } from '@/gradian-ui/data-display/utils/fetch-kanban-field-options.util';
import { getExternalUrlConfig } from '@/gradian-ui/shared/utils/external-base-url';
import { CopyContent } from '@/gradian-ui/form-builder/form-elements/components/CopyContent';
import { useTableInlineEditing } from '@/gradian-ui/data-display/table/inline-editor/useTableInlineEditing';
import { getAllowTranslationInlineValue } from '@/gradian-ui/data-display/table/inline-editor/table-inline-translation-value';
import {
  resolveRelationCalculationSpecsForRequest,
  isIncludeRelationCalculationsParam,
  isRelationRowCountAggregation,
} from '@/gradian-ui/shared/utils/relation-calculation-merge.util';
import { useAggregationTypes } from '@/gradian-ui/shared/hooks/use-aggregation-types';
import { normalizeDashboardAggregation } from '@/gradian-ui/analytics/semantic-model/aggregation/column-aggregation-utils';
import {
  getMetricCardTextColorParts,
  normalizeMetricCardColor,
} from '@/gradian-ui/shared/utils/metric-card-style-maps';
import {
  RELATION_CALCULATION_SUMMARIES_KEY,
  relationCalculationSummaryKeyFromSpec,
  relationCalculationSortColumnId,
} from '@/gradian-ui/shared/types/relation-calculation-spec';
import { useNewItemHighlights } from '@/gradian-ui/data-display/hooks/use-new-item-highlights';
import { useEntityListRealtime } from '@/gradian-ui/data-display/hooks/use-entity-list-realtime';
import { NewItemHighlightProvider } from '@/gradian-ui/data-display/context/new-item-highlight-context';
import { useFeatureEnabled } from '@/domains/auth/hooks/useFeatureAccess';
import { useFeatureAccessStore } from '@/stores/feature-access.store';
import { getEntityGraphAnalysisMenuProps } from '@/gradian-ui/data-display/graph-navigator/utils/entity-graph-analysis-menu-props';
import { resolvePickerItemRawTitleChain } from '@/gradian-ui/form-builder/form-elements/utils/picker-item-title';
import { SchemaGroupAccordionNode, type DisplayViewMode } from './SchemaGroupAccordionNode';
import {
  SCHEMA_GROUP_CARDS_STACK_CLASS,
  SCHEMA_GROUP_CONTENT_PAD_CLASS,
  SCHEMA_GROUP_TABLE_HOST_CLASS,
  SCHEMA_GROUP_ROOT_ITEM_CLASS,
  SCHEMA_GROUP_ROOT_TRIGGER_CLASS,
} from '@/gradian-ui/data-display/utils/nested-group-accordion-styles';
import type { HierarchyViewIslandHandle } from './HierarchyViewIsland';

const FormModal = dynamic(
  () =>
    import('@/gradian-ui/form-builder/components/FormModal').then((m) => ({
      default: m.FormModal,
    })),
  { ssr: false },
);
const BulkAiGeneratorDialog = dynamic(
  () =>
    import('@/gradian-ui/ai/builder/components/BulkAiGeneratorDialog').then((m) => ({
      default: m.BulkAiGeneratorDialog,
    })),
  { ssr: false },
);
const ConfirmationMessage = dynamic(
  () =>
    import('@/gradian-ui/form-builder/form-elements/components/ConfirmationMessage').then((m) => ({
      default: m.ConfirmationMessage,
    })),
  { ssr: false },
);
const HierarchyViewIsland = dynamic(
  () =>
    import('./HierarchyViewIsland').then((m) => ({
      default: m.HierarchyViewIsland,
    })),
  { ssr: false, loading: () => <LoadingSkeleton variant="list" count={6} /> },
);
const HierarchicalTableIsland = dynamic(
  () =>
    import('./HierarchicalTableIsland').then((m) => ({
      default: m.HierarchicalTableIsland,
    })),
  { ssr: false, loading: () => <LoadingSkeleton variant="table" count={8} /> },
);
const EntityHierarchyActionDialogs = dynamic(
  () =>
    import('@/gradian-ui/data-display/hierarchy/EntityHierarchyActionDialogs').then((m) => ({
      default: m.EntityHierarchyActionDialogs,
    })),
  { ssr: false },
);
const KanbanWrapper = dynamic(
  () =>
    import('@/gradian-ui/data-display/kanban/components/KanbanWrapper').then((m) => ({
      default: m.KanbanWrapper,
    })),
  { ssr: false },
);
const QuadrantSchemaView = dynamic(
  () =>
    import('@/gradian-ui/data-display/quadrant/QuadrantSchemaView').then((m) => ({
      default: m.QuadrantSchemaView,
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
const RepeatingSectionDialog = dynamic(
  () =>
    import('./RepeatingSectionDialog').then((m) => ({
      default: m.RepeatingSectionDialog,
    })),
  { ssr: false },
);
const DynamicCardDialog = dynamic(
  () =>
    import('./DynamicCardDialog').then((m) => ({
      default: m.DynamicCardDialog,
    })),
  { ssr: false },
);
const TableInlineEditor = dynamic(
  () =>
    import('@/gradian-ui/data-display/table/inline-editor/TableInlineEditor').then((m) => ({
      default: m.TableInlineEditor,
    })),
  { ssr: false },
);
const TableInlineFieldRenderer = dynamic(
  () =>
    import('@/gradian-ui/data-display/table/inline-editor/TableInlineFieldRenderer').then((m) => ({
      default: m.TableInlineFieldRenderer,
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
const TableWrapper = dynamic(
  () =>
    import('@/gradian-ui/data-display/table/components/TableWrapper').then((m) => ({
      default: m.TableWrapper,
    })),
  {
    ssr: false,
    loading: () => <LoadingSkeleton variant="table" count={5} className="p-1" />,
  },
);
const DynamicCardRenderer = dynamic(
  () =>
    import('./DynamicCardRenderer').then((m) => ({
      default: m.DynamicCardRenderer,
    })),
  {
    ssr: false,
    loading: () => <Skeleton className="h-40 w-full rounded-2xl" />,
  },
);

/** Warm likely-used islands after first paint so create / hierarchy / delete feel instant. */
function prefetchDynamicPageIslands(opts: {
  allowHierarchy: boolean;
  allowKanban: boolean;
  allowInlineEdit: boolean;
}) {
  void import('@/gradian-ui/form-builder/components/FormModal');
  void import('@/gradian-ui/data-display/hierarchy/EntityHierarchyActionDialogs');
  void import('./DynamicCardDialog');
  void import('@/gradian-ui/data-display/table/components/TableWrapper');
  void import('./DynamicCardRenderer');
  if (opts.allowHierarchy) {
    void import('./HierarchyViewIsland');
    void import('./HierarchicalTableIsland');
  }
  if (opts.allowKanban) {
    void import('@/gradian-ui/data-display/kanban/components/KanbanWrapper');
  }
  if (opts.allowInlineEdit) {
    void import('@/gradian-ui/data-display/table/inline-editor/TableInlineEditor');
    void import('@/gradian-ui/data-display/table/inline-editor/TableInlineFieldRenderer');
    // Inline edit is table-only — warm column-builder so switching to table is snappy.
    void import('@/gradian-ui/data-display/table/utils/column-builder');
  }
}

interface DynamicPageRendererProps {
  schema: FormSchema;
  entityName: string;
  /** Enable row/card checkboxes for bulk actions (ID-based). */
  enableCheckboxes?: boolean;
  /** Allow selecting multiple entities (default true when checkboxes enabled). */
  selectionMultiple?: boolean;
  /** Controlled selected entity ids. */
  selectedIds?: string[];
  /** Called when selection changes. */
  onSelectionChange?: (selectedIds: string[], selectedRows: any[]) => void;
  /** Optional bulk action bar content (buttons). */
  bulkActions?: React.ReactNode;
}

/**
 * Reconstruct RegExp objects from serialized schema.
 * Live RegExp instances are passed through unchanged.
 */
function reconstructRegExp(obj: any): any {
  if (obj == null || typeof obj !== 'object') {
    return obj;
  }

  if (obj instanceof RegExp) {
    return obj;
  }

  // Check if this is a serialized RegExp
  if (obj.__regexp === true && obj.source) {
    return new RegExp(obj.source, obj.flags || '');
  }

  // Recursively process arrays
  if (Array.isArray(obj)) {
    return obj.map((item) => reconstructRegExp(item));
  }

  // Recursively process objects
  const result: any = {};
  for (const key in obj) {
    if (Object.prototype.hasOwnProperty.call(obj, key)) {
      result[key] = reconstructRegExp(obj[key]);
    }
  }
  return result;
}

export function DynamicPageRenderer({
  schema: rawSchema,
  entityName,
  enableCheckboxes = false,
  selectionMultiple = true,
  selectedIds,
  onSelectionChange,
  bulkActions,
}: DynamicPageRendererProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const language = useLanguageStore((s) => s.language) ?? 'en';
  const defaultLang = getDefaultLanguage();
  const localeCode = language || undefined;
  const labelCreated = getT(TRANSLATION_KEYS.LABEL_CREATED, language, defaultLang);
  const labelUpdated = getT(TRANSLATION_KEYS.LABEL_UPDATED, language, defaultLang);
  const labelAdd = getT(TRANSLATION_KEYS.BUTTON_ADD, language, defaultLang);
  const labelDetails = getT(TRANSLATION_KEYS.LABEL_DETAILS, language, defaultLang);
  const labelAnalytics = getT(TRANSLATION_KEYS.SCHEMA_ANALYTICS_BUTTON, language, defaultLang);
  const toastSelectCompanyToCreate = getT(TRANSLATION_KEYS.TOAST_SELECT_COMPANY_TO_CREATE, language, defaultLang);
  const toastSelectCompanyToCreateDescription = getT(TRANSLATION_KEYS.TOAST_SELECT_COMPANY_TO_CREATE_DESCRIPTION, language, defaultLang);
  const kanbanMoveErrorLabel = getT(TRANSLATION_KEYS.TOAST_FAILED_TO_REFRESH, language, defaultLang);
  const kanbanCardHandleLabel = useMemo(() => {
    const labels: Record<string, string> = {
      en: 'Move card',
      fa: 'جابجایی کارت',
      ar: 'تحريك البطاقة',
      es: 'Mover tarjeta',
      fr: 'Déplacer la carte',
      de: 'Karte verschieben',
      it: 'Sposta scheda',
      ru: 'Переместить карточку',
    };
    return labels[language ?? 'en'] ?? labels.en;
  }, [language]);
  const kanbanColumnHandleLabel = useMemo(() => {
    const labels: Record<string, string> = {
      en: 'Move column',
      fa: 'جابجایی ستون',
      ar: 'تحريك العمود',
      es: 'Mover columna',
      fr: 'Déplacer la colonne',
      de: 'Spalte verschieben',
      it: 'Sposta colonna',
      ru: 'Переместить столбец',
    };
    return labels[language ?? 'en'] ?? labels.en;
  }, [language]);
  // Reconstruct RegExp objects in the schema once per input change.
  // Keeping this stable prevents effect dependency loops.
  const schema = useMemo(() => reconstructRegExp(rawSchema) as FormSchema, [rawSchema]);
  useEnsureProcessFlowEligibility(schema?.id);
  const listCustomButtons = useMemo(
    () => visibleListPageCustomButtons(schema?.customButtons),
    [schema?.customButtons],
  );
  const graphDesignerEnabled = useFeatureEnabled('GRAPH_DESIGNER');
  const processFlowAdminEnabled = useFeatureEnabled('BUILDER');
  const featureAccessLoaded = useFeatureAccessStore((s) => s.loaded);
  const calculationArrayParamFromUrl = searchParams.get('calculationArray');
  const includeRelationCalculationsParam = searchParams.get('includeRelationCalculations');
  const filterParamFromUrl = searchParams.get('filter');
  const relationCalculationsHidden = !isIncludeRelationCalculationsParam(includeRelationCalculationsParam);
  const effectiveRelationCalculationSpecs = useMemo(
    () =>
      resolveRelationCalculationSpecsForRequest(
        calculationArrayParamFromUrl,
        schema?.listRelationCalculations,
        includeRelationCalculationsParam,
      ),
    [calculationArrayParamFromUrl, schema?.listRelationCalculations, includeRelationCalculationsParam],
  );
  const relationCalcFetchExtras = useMemo(() => {
    if (!isIncludeRelationCalculationsParam(includeRelationCalculationsParam)) {
      return { includeRelationCalculations: false as const };
    }
    return {};
  }, [includeRelationCalculationsParam]);

  const handleRelationCalculationsHiddenChange = useCallback(
    (hidden: boolean) => {
      const params = new URLSearchParams(searchParams.toString());
      if (hidden) {
        params.set('includeRelationCalculations', 'false');
      } else {
        params.delete('includeRelationCalculations');
      }
      const qs = params.toString();
      router.replace(qs ? `${pathname}?${qs}` : pathname || '/', { scroll: false });
    },
    [pathname, router, searchParams],
  );
  const { aggregationTypes: relationListAggregationTypes } = useAggregationTypes();

  const pluralName = getSchemaTranslatedPluralName(schema, language, schema.plural_name || schema.title || schema.name || `${entityName}s`);
  const singularName = getSchemaTranslatedSingularName(schema, language, schema.singular_name || 'Entity');
  const schemaDescription = getSchemaTranslatedDescription(schema, language, '').trim() || undefined;
  useEffect(() => {
    if (typeof document === 'undefined') {
      return;
    }

    const previousTitle = document.title;
    document.title = `${pluralName} | Gradian`;

    return () => {
      document.title = previousTitle;
    };
  }, [pluralName]);
  
  const initialViewModeFromQuery = useMemo<DisplayViewMode | null>(() => {
    const rawViewType = searchParams.get('viewType');
    if (!rawViewType) return null;
    const normalized = rawViewType.toLowerCase();
    if (
      normalized === 'grid' ||
      normalized === 'list' ||
      normalized === 'table' ||
      normalized === 'hierarchy' ||
      normalized === 'kanban' ||
      normalized === 'quadrant'
    ) {
      return normalized;
    }
    return null;
  }, [searchParams]);

  // Hierarchical schemas default to hierarchy; else SSR assumes md+ (table) and client corrects to list (card) on mobile.
  const isMdUp = useMediaQuery(RESPONSIVE_LIST_VIEW_MD_QUERY, true);
  const responsiveDefaultView = resolveResponsiveListViewDefault(
    isMdUp,
    schema?.allowHierarchicalParent === true,
  );
  const defaultViewModeWhenNoQuery: DisplayViewMode = responsiveDefaultView;
  const initialListViewMode = initialViewModeFromQuery ?? defaultViewModeWhenNoQuery;
  const skipInitialListLoading =
    schema?.allowHierarchicalParent === true &&
    (initialListViewMode === 'hierarchy' || initialListViewMode === 'table');
  const [viewMode, setViewMode] = useState<DisplayViewMode>(initialListViewMode);
  const userPickedViewModeRef = useRef(Boolean(initialViewModeFromQuery));

  // Prevent hierarchy view if not enabled
  const handleViewModeChange = useCallback((mode: DisplayViewMode) => {
    userPickedViewModeRef.current = true;
    const hasStatusGroup = Array.isArray(schema?.statusGroup) && schema.statusGroup.length > 0;
    const hasEntityTypeGroup = Array.isArray(schema?.entityTypeGroup) && schema.entityTypeGroup.length > 0;
    const hasKanbanInDataViews = getInitialDataViews(schema?.defaultSettings)?.includes('kanban') ?? false;
    const hasKanbanEligibility =
      hasStatusGroup ||
      hasEntityTypeGroup ||
      hasKanbanInDataViews;
    const hasQuadrantEligibility = Boolean(schema?.allowQuadrantView);

    if (mode === 'hierarchy' && schema?.allowHierarchicalParent !== true) {
      // If hierarchy is not enabled, switch to table view instead
      setViewMode('table');
      return;
    }
    // Hierarchical schemas: no card (grid) / list views — tree + table (+ kanban/quadrant).
    if (
      schema?.allowHierarchicalParent === true &&
      (mode === 'list' || mode === 'grid')
    ) {
      setViewMode('hierarchy');
      return;
    }
    if (mode === 'kanban' && !hasKanbanEligibility) {
      setViewMode('table');
      return;
    }
    if (mode === 'quadrant' && !hasQuadrantEligibility) {
      setViewMode('table');
      return;
    }
    setViewMode(mode);
  }, [schema?.allowHierarchicalParent, schema?.allowQuadrantView, schema?.statusGroup, schema?.entityTypeGroup, schema?.defaultSettings]);
  const [formError, setFormError] = useState<string | null>(null);
  const [isEditLoading, setIsEditLoading] = useState<Record<string, boolean>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isDetailDialogOpen, setIsDetailDialogOpen] = useState(false);
  const [selectedEntityForDetail, setSelectedEntityForDetail] = useState<any | null>(null);
  const detailCardDialogTitle = useMemo(() => {
    const raw = selectedEntityForDetail?.name;
    let fromName = '';
    if (raw != null && raw !== '') {
      if (typeof raw === 'string' || typeof raw === 'number' || typeof raw === 'boolean') {
        fromName = String(raw);
      } else {
        fromName = resolveDisplayLabel(raw, language || undefined, defaultLang);
      }
    }
    const trimmed = fromName.trim();
    if (trimmed !== '') return trimmed;
    return isRTL(language) ? `${labelDetails} ${singularName}` : `${singularName} ${labelDetails}`;
  }, [selectedEntityForDetail, language, defaultLang, labelDetails, singularName]);
  const [searchTermLocal, setSearchTermLocal] = useState('');
  const [debouncedSearchTerm, setDebouncedSearchTerm] = useState('');
  const [editEntityId, setEditEntityId] = useState<string | null>(null);
  const [editAdminBypass, setEditAdminBypass] = useState(false);
  const [inlineResetConfirmOpen, setInlineResetConfirmOpen] = useState(false);
  const [inlineCancelConfirmOpen, setInlineCancelConfirmOpen] = useState(false);
  const [isManualRefresh, setIsManualRefresh] = useState(false);
  const [suppressNewItemHighlights, setSuppressNewItemHighlights] = useState(false);
  const [isListBulkAiOpen, setIsListBulkAiOpen] = useState(false);
  const [isAnalyticsNavigating, setIsAnalyticsNavigating] = useState(false);
  const manualRefreshToastIdRef = useRef<string | number | null>(null);
  const hierarchyIslandRef = useRef<HierarchyViewIslandHandle | null>(null);
  const pendingHierarchyMutationsRef = useRef<HierarchyMutation[]>([]);
  const [hierarchyIslandItems, setHierarchyIslandItems] = useState<any[]>([]);
  // Start true for hierarchical default so EmptyState does not flash before the island mounts.
  const [hierarchyIslandLoading, setHierarchyIslandLoading] = useState(
    () =>
      schema?.allowHierarchicalParent === true &&
      (initialListViewMode === 'hierarchy' || initialListViewMode === 'table'),
  );
  const [repeatingSectionDialog, setRepeatingSectionDialog] = useState<{
    isOpen: boolean;
    sectionId: string;
    sectionTitle: string;
    entityData: any;
    entityId?: string;
  }>({
    isOpen: false,
    sectionId: '',
    sectionTitle: '',
    entityData: null,
    entityId: undefined,
  });
  const [showMetadataColumns, setShowMetadataColumns] = useState(false);
  const [sortConfig, setSortConfig] = useState<SortConfig[]>(() => {
    const defaultView = getSchemaDefaultView(schema?.defaultViews);
    if (defaultView?.sorting?.length) return defaultView.sorting;
    return getInitialSortConfig(schema?.defaultSettings);
  });
  const [groupConfig, setGroupConfig] = useState<{ column: string }[]>(() => {
    const defaultView = getSchemaDefaultView(schema?.defaultViews);
    if (defaultView?.grouping?.length) return defaultView.grouping;
    return getInitialGroupConfig(schema?.defaultSettings);
  });
  const [filterConfig, setFilterConfig] = useState<FilterGroup>(() => {
    const fromUrl = parseGenoraFilterFromUrlParam(filterParamFromUrl);
    if (fromUrl) {
      return enrichFilterFromMatchingDefaultView(fromUrl, schema?.defaultViews);
    }
    const defaultView = getSchemaDefaultView(schema?.defaultViews);
    if (defaultView?.filter) return getDefaultViewFilterGroup(defaultView);
    return createEmptyFilterGroup('and');
  });

  // Keep filter tree in sync when URL ?filter= changes (e.g. browser back/forward).
  useEffect(() => {
    const fromUrl = parseGenoraFilterFromUrlParam(filterParamFromUrl);
    const next = fromUrl ?? createEmptyFilterGroup('and');
    setFilterConfig((prev) => {
      const prevKey = JSON.stringify(toGenoraFilterPayload(prev) ?? null);
      const nextKey = JSON.stringify(toGenoraFilterPayload(next) ?? null);
      const chosen = prevKey === nextKey ? prev : next;
      return enrichFilterFromMatchingDefaultView(chosen, schema?.defaultViews);
    });
  }, [filterParamFromUrl, schema?.defaultViews]);
  const configuredDataViews = useMemo(
    () => getInitialDataViews(schema?.defaultSettings),
    [schema?.defaultSettings]
  );
  const [kanbanOptionsRefreshToken, setKanbanOptionsRefreshToken] = useState(0);
  const statusGroupEnabled = Array.isArray(schema?.statusGroup) && schema.statusGroup.length > 0;
  const { options: statusTabOptions } = useStatusGroupOptions(
    statusGroupEnabled ? schema : null,
  );
  const entityTypeGroupEnabled = Array.isArray(schema?.entityTypeGroup) && schema.entityTypeGroup.length > 0;
  const selectedGroupingColumn = groupConfig[0]?.column ?? null;
  const kanbanEligibleFieldByKey = useMemo(() => {
    const m = new Map<string, FormSchema['fields'][number]>();
    for (const field of schema?.fields ?? []) {
      const hasAllowKanban = Boolean(field.allowKanbanView);
      const hasReferenceRelation =
        Boolean(field.referenceSchema && field.referenceRelationTypeId && field.referenceEntityId);
      const hasOptionSource =
        Boolean(field.targetSchema || field.sourceUrl || (Array.isArray(field.options) && field.options.length > 0));
      if (!hasAllowKanban && !hasReferenceRelation && !hasOptionSource) continue;
      if (field.id) m.set(field.id, field as any);
      if (field.name) m.set(field.name, field as any);
    }
    return m;
  }, [schema?.fields]);
  const statusRoleField = useMemo(
    () => schema?.fields?.find((f) => f.role === 'status') ?? null,
    [schema?.fields]
  );
  const entityTypeRoleField = useMemo(
    () => schema?.fields?.find((f) => f.role === 'entityType') ?? null,
    [schema?.fields]
  );
  const canUseStatusKanban = statusGroupEnabled;
  const canUseEntityTypeKanban = entityTypeGroupEnabled;
  const isSelectedGroupingKanbanAllowed = useMemo(() => {
    if (!selectedGroupingColumn) return false;
    if (selectedGroupingColumn === 'status') return statusGroupEnabled;
    if (selectedGroupingColumn === 'entityType') return entityTypeGroupEnabled;
    if (kanbanEligibleFieldByKey.has(selectedGroupingColumn)) return true;
    return false;
  }, [selectedGroupingColumn, kanbanEligibleFieldByKey, statusGroupEnabled, entityTypeGroupEnabled]);

  const canShowKanban = useMemo(() => {
    const hasStatusGroup = Array.isArray(schema?.statusGroup) && schema.statusGroup.length > 0;
    const hasEntityTypeGroup = Array.isArray(schema?.entityTypeGroup) && schema.entityTypeGroup.length > 0;
    const hasKanbanInDataViews = configuredDataViews?.includes('kanban') ?? false;
    return hasStatusGroup || hasEntityTypeGroup || hasKanbanInDataViews;
  }, [schema?.statusGroup, schema?.entityTypeGroup, configuredDataViews]);

  const canShowQuadrant = useMemo(() => {
    if (!schema?.allowQuadrantView && !(configuredDataViews?.includes('quadrant') ?? false)) {
      return false;
    }
    const numericCount = (schema?.fields ?? []).filter((field) => {
      const component = String(field.component ?? '').toLowerCase();
      return (
        !field.inactive &&
        (component === 'number' ||
          component === 'slider' ||
          component === 'rating' ||
          component === 'numberinput' ||
          component === 'number-input-animated' ||
          component === 'animated-counting-number')
      );
    }).length;
    return numericCount >= 2;
  }, [schema?.allowQuadrantView, schema?.fields, configuredDataViews]);

  const availableViewModes = useMemo((): DisplayViewMode[] => {
    const isHierarchical = schema?.allowHierarchicalParent === true;
    // Hierarchical: hierarchy + table only (kanban/quadrant appended when eligible).
    // Non-hierarchical: table + list + grid cards.
    const defaults: DisplayViewMode[] = isHierarchical
      ? ['hierarchy', 'table']
      : ['table', 'list', 'grid'];

    if (!configuredDataViews || configuredDataViews.length === 0) {
      const withKanban: DisplayViewMode[] = canShowKanban ? [...defaults, 'kanban'] : defaults;
      return canShowQuadrant ? [...withKanban, 'quadrant'] : withKanban;
    }

    const result: DisplayViewMode[] = [];
    for (const view of configuredDataViews) {
      if (view === 'hierarchy' && !isHierarchical) continue;
      if (isHierarchical && (view === 'list' || view === 'grid')) continue;
      if (view === 'kanban' && !canShowKanban) continue;
      if (view === 'quadrant' && !canShowQuadrant) continue;
      result.push(view as DisplayViewMode);
    }

    if (isHierarchical && !result.includes('hierarchy')) {
      result.unshift('hierarchy');
    }
    if (canShowKanban && !result.includes('kanban')) {
      result.push('kanban');
    }
    if (canShowQuadrant && !result.includes('quadrant')) {
      result.push('quadrant');
    }

    if (!result.includes('table')) {
      result.push('table');
    }
    return result;
  }, [configuredDataViews, schema?.allowHierarchicalParent, canShowKanban, canShowQuadrant]);

  // Sync sort/group/filter from schema defaultViews / defaultSettings when schema ID changes.
  // Intentionally not depending on language so user's choices persist when switching language.
  useEffect(() => {
    const defaultView = getSchemaDefaultView(schema?.defaultViews);
    if (defaultView?.sorting?.length) {
      setSortConfig(defaultView.sorting);
    } else if (schema?.defaultSettings != null) {
      setSortConfig(getInitialSortConfig(schema.defaultSettings));
    }
    if (defaultView?.grouping?.length) {
      setGroupConfig(defaultView.grouping);
    } else if (schema?.defaultSettings != null) {
      setGroupConfig(getInitialGroupConfig(schema.defaultSettings));
    }
    const fromUrl = parseGenoraFilterFromUrlParam(filterParamFromUrl);
    if (!fromUrl && defaultView?.filter) {
      setFilterConfig(getDefaultViewFilterGroup(defaultView));
    }
  }, [schema?.id]);

  useEffect(() => {
    userPickedViewModeRef.current = Boolean(initialViewModeFromQuery);
  }, [schema?.id, initialViewModeFromQuery]);

  useEffect(() => {
    if (!availableViewModes.length) {
      setViewMode('table');
      return;
    }
    if (initialViewModeFromQuery && availableViewModes.includes(initialViewModeFromQuery)) {
      setViewMode(initialViewModeFromQuery);
      return;
    }
    if (userPickedViewModeRef.current) {
      setViewMode((prev) => (availableViewModes.includes(prev) ? prev : availableViewModes[0]));
      return;
    }
    setViewMode(
      pickResponsiveListViewMode(
        responsiveDefaultView,
        availableViewModes,
        availableViewModes[0],
      ),
    );
  }, [
    schema?.id,
    availableViewModes,
    responsiveDefaultView,
    initialViewModeFromQuery,
  ]);

  useEffect(() => {
    if (!initialViewModeFromQuery) return;
    if (!availableViewModes.includes(initialViewModeFromQuery)) return;
    userPickedViewModeRef.current = true;
    setViewMode(initialViewModeFromQuery);
  }, [initialViewModeFromQuery, availableViewModes]);

  // State for companies data and grouping
  const [companies, setCompanies] = useState<any[]>([]);

  // Pagination state - set initial page size based on view mode
  // Hierarchy view uses 500, other views use 50
  const initialPageSize = schema?.allowHierarchicalParent === true ? 500 : DEFAULT_LIMIT;
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState<number | 'all'>(initialPageSize);
  const prevViewModeRef = useRef<DisplayViewMode>(viewMode);
  
  // Update page size when view mode changes
  useEffect(() => {
    // Only update if view mode actually changed
    if (prevViewModeRef.current !== viewMode) {
      if (viewMode === 'hierarchy') {
        // Set to 500 for hierarchy view (unless user selected 'all')
        if (pageSize !== 'all' && pageSize !== 500) {
          setPageSize(500);
        }
      } else {
        // Set to 50 for other views (unless user selected 'all' or a custom value)
        if (pageSize === 500) {
          setPageSize(DEFAULT_LIMIT);
        }
      }
      prevViewModeRef.current = viewMode;
    }
  }, [viewMode, pageSize]);

  // Use the dynamic entity hook for entity management
  const {
    entities,
    currentEntity,
    isLoading,
    error,
    errorStatusCode,
    errorReason,
    selectedEntity,
    currentFilters,
    formState,
    paginationMeta,
    fetchEntities,
    fetchEntityById,
    createEntity,
    deleteEntity,
    patchEntities,
    setFilters,
    setCurrentEntity,
    clearError,
    stopListLoading,
    handleSearch,
    handleFilterChange,
    handleDeleteEntity,
  } = useDynamicEntity(schema, { skipInitialLoading: skipInitialListLoading });

  const queryClient = useQueryClient();
  const [graphAnalysisSeed, setGraphAnalysisSeed] = useState<{
    schemaId: string;
    instanceId: string;
    title?: string;
  } | null>(null);
  const [whiteboardsSeed, setWhiteboardsSeed] = useState<{
    schemaId: string;
    instanceId: string;
    title?: string;
  } | null>(null);

  // Reset to page 1 when filters change (but not when pagination changes)
  const prevFiltersRef = useRef<string>('');
  useEffect(() => {
    const filtersKey = JSON.stringify(currentFilters);
    if (prevFiltersRef.current !== filtersKey && prevFiltersRef.current !== '') {
      setCurrentPage(1);
    }
    prevFiltersRef.current = filtersKey;
  }, [currentFilters]);

  // Reset to page 1 when sort changes
  const prevSortRef = useRef<string>('');
  const prevGroupRef = useRef<string>('');
  useEffect(() => {
    const sortKey = JSON.stringify(sortConfig);
    if (prevSortRef.current !== sortKey && prevSortRef.current !== '') {
      setCurrentPage(1);
    }
    prevSortRef.current = sortKey;
  }, [sortConfig]);
  useEffect(() => {
    const groupKey = JSON.stringify(groupConfig);
    if (prevGroupRef.current !== groupKey && prevGroupRef.current !== '') {
      setCurrentPage(1);
    }
    prevGroupRef.current = groupKey;
  }, [groupConfig]);

  // Handle sort change
  const handleSortChange = useCallback((newSortConfig: SortConfig[]) => {
    setSortConfig(newSortConfig);
  }, []);

  const handleGroupChange = useCallback((columns: { column: string }[]) => {
    setGroupConfig(columns);
  }, []);
  const handleFilterConfigChange = useCallback(
    (filters: FilterGroup) => {
      setFilterConfig(filters);
      const params = new URLSearchParams(searchParams.toString());
      const encoded = encodeGenoraFilterForUrl(filters);
      if (encoded) {
        params.set('filter', encoded);
      } else {
        params.delete('filter');
      }
      const qs = params.toString();
      router.replace(qs ? `${pathname}?${qs}` : pathname || '/', { scroll: false });
      setCurrentPage(1);
    },
    [pathname, router, searchParams],
  );

  const activeStatusTabId = useMemo(
    () => getActiveStatusTabId(filterConfig),
    [filterConfig],
  );
  const handleStatusTabChange = useCallback(
    (statusId: string, option?: { id: string; label?: unknown }) => {
      const label = typeof option?.label === 'string' ? option.label : undefined;
      handleFilterConfigChange(
        applyStatusTabToFilterGroup(
          filterConfig,
          statusId || STATUS_TAB_ALL,
          option?.id ? { id: String(option.id), label } : undefined,
        ),
      );
    },
    [filterConfig, handleFilterConfigChange],
  );

  // Kanban option fetches only depend on structural schema data, not labels/i18n (avoids refetch when language changes).
  const kanbanOptionsFetchStructureKey = useMemo(() => {
    if (!schema?.id) return '';
    const statusIds = (schema.statusGroup ?? []).map((g) => g?.id).filter(Boolean).join(',');
    const entityTypeIds = (schema.entityTypeGroup ?? []).map((g) => g?.id).filter(Boolean).join(',');
    const paramIds = (schema.parameterGroup ?? []).map((g) => g?.id).filter(Boolean).join(',');
    const ext = getExternalUrlConfig(schema);
    const extKey = ext ? `${ext.externalBaseUrl ?? ''}|${ext.externalFetchPathTemplate ?? ''}` : '';
    const fieldBits = (schema.fields ?? []).map((f: FormSchema['fields'][number]) => {
      const optIds = Array.isArray(f.options)
        ? f.options.map((o) => String((o as { id?: string; value?: string }).id ?? (o as { value?: string }).value ?? '')).join(',')
        : '';
      return [
        f.id ?? '',
        f.name ?? '',
        f.role ?? '',
        f.referenceSchema ?? '',
        f.referenceRelationTypeId ?? '',
        String(f.referenceEntityId ?? ''),
        String(f.targetSchema ?? ''),
        String(f.sourceUrl ?? ''),
        f.sortType ?? '',
        String(f.pageSize ?? ''),
        f.allowKanbanView ? '1' : '0',
        f.columnMap ? JSON.stringify(f.columnMap) : '',
        optIds,
      ].join(':');
    });
    return [schema.id, statusIds, entityTypeIds, paramIds, extKey, fieldBits.join('|')].join('||');
  }, [schema]);

  const kanbanGroupingColumn = useMemo(() => {
    if (selectedGroupingColumn) {
      if (isSelectedGroupingKanbanAllowed) return selectedGroupingColumn;
      return null;
    }
    if (canUseStatusKanban) return 'status';
    if (canUseEntityTypeKanban) return 'entityType';
    return null;
  }, [selectedGroupingColumn, isSelectedGroupingKanbanAllowed, canUseStatusKanban, canUseEntityTypeKanban]);

  const kanbanOptionsQuery = useQuery({
    queryKey: [
      'kanban-field-options',
      kanbanOptionsFetchStructureKey,
      kanbanGroupingColumn,
      kanbanOptionsRefreshToken,
    ],
    enabled: viewMode === 'kanban' && Boolean(kanbanGroupingColumn),
    queryFn: () => fetchKanbanFieldOptions(schema, kanbanGroupingColumn!),
  });

  const kanbanFieldOptions = useMemo((): NormalizedOption[] | null => {
    if (viewMode !== 'kanban') return null;
    if (!kanbanGroupingColumn) return [];
    if (kanbanOptionsQuery.isPending) return null;
    return kanbanOptionsQuery.data ?? [];
  }, [viewMode, kanbanGroupingColumn, kanbanOptionsQuery.isPending, kanbanOptionsQuery.data]);

  const isKanbanColumnsLoading =
    viewMode === 'kanban' && Boolean(kanbanGroupingColumn) && kanbanOptionsQuery.isFetching;

  // Pagination handlers
  const handlePageChange = useCallback((page: number) => {
    setCurrentPage(page);
  }, []);

  const handlePageSizeChange = useCallback((newPageSize: number | 'all') => {
    setPageSize(newPageSize);
    setCurrentPage(1); // Reset to first page when page size changes
  }, []);

  // Get selected company from store (needed for grouping logic)
  const { selectedCompany } = useCompanyStore();

  // Handle opening create modal — delegated to hierarchyHandlers.onAddChild after hook init below.

  // Opens the card summary dialog (grid/list card click and table row click)
  const handleViewEntity = useCallback((entity: any) => {
    setSelectedEntityForDetail(entity);
    setIsDetailDialogOpen(true);
  }, []);

  const closeDetailCardDialog = useCallback(() => {
    setIsDetailDialogOpen(false);
  }, []);

  const handleTableRowClick = useCallback(
    (entity: any, _rowIndex?: number) => {
      handleViewEntity(entity);
    },
    [handleViewEntity]
  );

  // Navigate to detail page (view button click)
  const handleViewDetailPage = useCallback((entity: any) => {
    if (entity?.id && schema?.id) {
      router.push(`/page/${schema.id}/${entity.id}`);
    }
  }, [router, schema?.id]);

  /** Same destination as {@link handleViewDetailPage}, for actions inside the preview dialog (new tab). */
  const handleViewDetailPageInNewTab = useCallback((entity: any) => {
    if (entity?.id == null || entity?.id === '' || !schema?.id || typeof window === 'undefined') return;
    const path = `/page/${schema.id}/${encodeURIComponent(String(entity.id))}`;
    window.open(path, '_blank', 'noopener,noreferrer');
  }, [schema?.id]);

  const handleOpenGraphAnalysis = useCallback(
    (entity: any) => {
      if (!schema?.id || entity?.id == null) return;
      const titleRaw = resolvePickerItemRawTitleChain(schema, entity, String(entity.id));
      const title =
        resolveDisplayLabel(titleRaw, language ?? defaultLang, defaultLang).trim() ||
        String(entity.id);
      setGraphAnalysisSeed({
        schemaId: schema.id,
        instanceId: String(entity.id),
        title,
      });
    },
    [schema, language, defaultLang],
  );

  const handleOpenWhiteboards = useCallback(
    (entity: any) => {
      if (!schema?.id || entity?.id == null) return;
      const titleRaw = resolvePickerItemRawTitleChain(schema, entity, String(entity.id));
      const title =
        resolveDisplayLabel(titleRaw, language ?? defaultLang, defaultLang).trim() ||
        String(entity.id);
      setWhiteboardsSeed({
        schemaId: schema.id,
        instanceId: String(entity.id),
        title,
      });
    },
    [schema, language, defaultLang],
  );

  // Delete confirmation — delegated to useEntityHierarchyActions after hook init below.

  // Full companies list: grouping/labels UI. Optional fallback for companyIds after scope resolves.
  // List fetch must NOT wait on this — gate on useCompanyScopeIds only.
  const { companies: companiesData, isLoading: isLoadingCompaniesData } = useCompanies();
  const { availableIds: availableCompanyIds, isResolving: isCompanyScopeResolving } =
    useCompanyScopeIds();
  const isLoadingCompanies = isLoadingCompaniesData || isCompanyScopeResolving;

  /** Prefer tenant/bootstrap scope ids; fall back to /api/data/companies rows when scope is empty. */
  const resolvedCompanyIds = useMemo(() => {
    if (availableCompanyIds.length > 0) return availableCompanyIds;
    return (companiesData ?? [])
      .filter((c: any) => c?.id !== -1 && c?.id !== '-1')
      .map((c: any) => String(c.id).trim())
      .filter(Boolean);
  }, [availableCompanyIds, companiesData]);

  const shouldLoadCompanySchema = useMemo(() => {
    if (schema?.isNotCompanyBased) return false;
    if (!Array.isArray(entities) || entities.length === 0) return false;
    // Only needed when entities contain a company reference and we have company rows to render.
    if (!entities.some((e: any) => e?.companyId != null && String(e.companyId).trim() !== '')) return false;
    if (!Array.isArray(companiesData) || companiesData.length === 0) return false;
    return true;
  }, [schema?.isNotCompanyBased, entities, companiesData]);

  // Load companies schema via shared schema cache (IndexedDB first, then /api/schemas/companies on miss).
  const { schema: companySchema } = useSchemaById('companies', {
    enabled: shouldLoadCompanySchema,
  });

  // Maintain company rows for grouping UI.
  useEffect(() => {
    // Skip fetching companies schema if schema is not company-based
    if (schema?.isNotCompanyBased) {
      return;
    }
    
    // Only run if we have entities and companies data, and we need the schema
    if (entities && entities.length > 0 && companiesData.length > 0) {
      const companiesWithoutAll = companiesData.filter((c: any) => c.id !== -1);
      setCompanies(companiesWithoutAll);
    }
  }, [entities, companiesData, schema?.isNotCompanyBased]);

  // Build filters object with company filter
  const buildFilters = useCallback(() => {
    const filters: any = {
      search: currentFilters.search?.trim() || undefined,
      status: currentFilters.status,
      category: currentFilters.category,
    };

    if (!isFilterGroupEmpty(filterConfig)) {
      const payload = toGenoraFilterPayload(filterConfig);
      if (payload) {
        filters.filter = payload;
      }
    }

    // Skip company filtering if schema is not company-based
    if (!schema?.isNotCompanyBased) {
      // If we don't yet have company context, skip building filters (avoid hitting API without companyIds)
      const hasSelectedCompany = selectedCompany && selectedCompany.id !== undefined && selectedCompany.id !== null;
      if (!hasSelectedCompany && resolvedCompanyIds.length === 0) {
        return null;
      }

      const selectedId =
        selectedCompany && selectedCompany.id !== undefined && selectedCompany.id !== null
          ? String(selectedCompany.id)
          : null;
      const selectedIsAll = selectedId === '-1';
      const selectedInScope =
        selectedId != null &&
        !selectedIsAll &&
        (resolvedCompanyIds.length === 0 || resolvedCompanyIds.includes(selectedId));

      if (selectedInScope) {
        filters.companyIds = [selectedId!];
      } else if (resolvedCompanyIds.length > 0) {
        // All Companies, or a stale selection from another tenant — use current tenant scope.
        filters.companyIds = [...resolvedCompanyIds];
      } else {
        // No company filters available yet; skip fetch
        return null;
      }
    }
    
    return filters;
  }, [currentFilters, selectedCompany, schema?.isNotCompanyBased, resolvedCompanyIds, filterConfig]);

  /** Company ACL scope shown / intersected in Advanced filter YAML. */
  const listQueryYamlCompanyIds = useMemo(() => {
    if (schema?.isNotCompanyBased) return undefined;
    const selectedId =
      selectedCompany && selectedCompany.id !== undefined && selectedCompany.id !== null
        ? String(selectedCompany.id)
        : null;
    if (selectedId && selectedId !== '-1') return [selectedId];
    return resolvedCompanyIds.length > 0 ? resolvedCompanyIds : undefined;
  }, [schema?.isNotCompanyBased, selectedCompany, resolvedCompanyIds]);

  // Field grouping needs a bulk list fetch + flat group accordions. While a
  // groupConfig is active, skip lazy hierarchy so grouping can actually apply.
  const isLazyHierarchyView =
    schema?.allowHierarchicalParent === true &&
    (viewMode === 'hierarchy' || viewMode === 'table') &&
    groupConfig.length === 0;

  useEffect(() => {
    if (!isLazyHierarchyView) {
      pendingHierarchyMutationsRef.current = [];
      setHierarchyIslandItems([]);
      setHierarchyIslandLoading(false);
    } else {
      // Avoid flashing the shared empty state before HierarchyViewIsland reports load status.
      setHierarchyIslandLoading(true);
    }
  }, [isLazyHierarchyView]);

  // Prefer the memoized ACL scope array so HierarchicalTableIsland does not see a
  // fresh companyIds reference on every buildFilters() identity change.
  const hierarchyCompanyIds = listQueryYamlCompanyIds;

  const flushPendingHierarchyMutations = useCallback(() => {
    const pending = pendingHierarchyMutationsRef.current;
    if (!pending.length || !hierarchyIslandRef.current) return;
    pendingHierarchyMutationsRef.current = [];
    for (const mutation of pending) {
      hierarchyIslandRef.current.applyMutation(mutation);
    }
  }, []);

  const handleHierarchyIslandHandleChange = useCallback(
    (handle: HierarchyViewIslandHandle | null) => {
      // next/dynamic often drops refs; keep an explicit handle for refresh/mutations.
      hierarchyIslandRef.current = handle;
      if (handle) {
        flushPendingHierarchyMutations();
      }
    },
    [flushPendingHierarchyMutations],
  );

  const applyHierarchyMutation = useCallback(
    (mutation: HierarchyMutation) => {
      if (isLazyHierarchyView) {
        if (hierarchyIslandRef.current) {
          hierarchyIslandRef.current.applyMutation(mutation);
        } else {
          pendingHierarchyMutationsRef.current.push(mutation);
        }
        return;
      }
      if (viewMode === 'hierarchy') {
        patchEntities((prev) => applyFlatHierarchyMutation(prev, mutation));
      }
    },
    [isLazyHierarchyView, viewMode, patchEntities],
  );

  const handleHierarchyMutation = useCallback(
    async (mutation: HierarchyMutation) => {
      if (!isLazyHierarchyView && viewMode !== 'hierarchy') return;
      applyHierarchyMutation(mutation);
    },
    [viewMode, isLazyHierarchyView, applyHierarchyMutation],
  );

  const refreshEntitiesAfterHierarchyMutation = useCallback(async () => {
    if (isLazyHierarchyView) {
      await hierarchyIslandRef.current?.refresh();
      return;
    }
    const filters = buildFilters();
    if (filters) {
      await fetchEntities(filters, {
        disableCache: true,
        page: currentPage,
        limit: pageSize,
        sortArray: sortConfig,
        ...relationCalcFetchExtras,
      });
    } else {
      await fetchEntities(undefined, {
        disableCache: true,
        page: currentPage,
        limit: pageSize,
        sortArray: sortConfig,
        ...relationCalcFetchExtras,
      });
    }
  }, [
    buildFilters,
    fetchEntities,
    currentPage,
    pageSize,
    sortConfig,
    relationCalcFetchExtras,
    isLazyHierarchyView,
  ]);

  const {
    handlers: hierarchyHandlers,
    relationTargetSchemasById,
    dialogState: hierarchyDialogState,
  } = useEntityHierarchyActions({
    schema,
    items: (isLazyHierarchyView ? hierarchyIslandItems : entities) || [],
    deleteEntity,
    onAfterMutation: handleHierarchyMutation,
    deleteDescendants: isLazyHierarchyView,
    relationCalculationSpecs: effectiveRelationCalculationSpecs ?? undefined,
    singularName,
  });

  const handleOpenCreateModal = hierarchyHandlers.onAddChild;
  const handleDeleteWithConfirmationRaw = hierarchyHandlers.onDelete;
  const handleChangeParent = hierarchyHandlers.onChangeParent;

  const {
    currentUserId: sharedSchemaCurrentUserId,
    bypassCreatorOwnership: sharedSchemaBypassCreatorOwnership,
    canMutateRecord: canMutateSharedRecord,
  } = useSharedSchemaRecordMutationAccess();

  const handleDeleteWithConfirmation = useCallback(
    (entity: any) => {
      if (!canMutateSharedRecord(schema, entity)) {
        toast.error('You can only delete records you created');
        return;
      }
      return handleDeleteWithConfirmationRaw(entity);
    },
    [canMutateSharedRecord, schema, handleDeleteWithConfirmationRaw],
  );

  const handleManualRefresh = useCallback(async () => {
    if (viewMode === 'kanban') {
      setKanbanOptionsRefreshToken((prev) => prev + 1);
    }
    const filters = buildFilters();
    if (!filters) {
      const lang = useLanguageStore.getState().language ?? 'en';
      const defLang = getDefaultLanguage();
      toast.warning(getT(TRANSLATION_KEYS.TOAST_SELECT_COMPANY_TO_REFRESH, lang, defLang), {
        description: getT(TRANSLATION_KEYS.TOAST_SELECT_COMPANY_TO_REFRESH_DESCRIPTION, lang, defLang),
      });
      return;
    }

    const lang = useLanguageStore.getState().language ?? 'en';
    const defLang = getDefaultLanguage();
    const loadingMsg = getT(TRANSLATION_KEYS.TOAST_REFRESHING_X, lang, defLang).replace('{name}', pluralName.toLowerCase());
    const toastId = toast.loading(loadingMsg);
    manualRefreshToastIdRef.current = toastId;
    setIsManualRefresh(true);
    try {
      if (isLazyHierarchyView) {
        const refreshHierarchy = hierarchyIslandRef.current?.refresh;
        if (!refreshHierarchy) {
          throw new Error(
            getT(TRANSLATION_KEYS.TOAST_FAILED_TO_REFRESH, lang, defLang),
          );
        }
        await refreshHierarchy();
        const successLang = useLanguageStore.getState().language ?? 'en';
        const successDefLang = getDefaultLanguage();
        toast.success(
          getT(TRANSLATION_KEYS.TOAST_X_UPDATED, successLang, successDefLang).replace('{name}', pluralName),
          { id: toastId },
        );
        return;
      }
      const result = await fetchEntities(filters, {
        disableCache: true,
        page: currentPage,
        limit: pageSize,
        sortArray: sortConfig,
        ...relationCalcFetchExtras,
      });
      if (result && result.success === false) {
        throw new Error(result.error || getT(TRANSLATION_KEYS.TOAST_FAILED_TO_REFRESH, lang, defLang));
      }
      const successLang = useLanguageStore.getState().language ?? 'en';
      const successDefLang = getDefaultLanguage();
      toast.success(getT(TRANSLATION_KEYS.TOAST_X_UPDATED, successLang, successDefLang).replace('{name}', pluralName), { id: toastId });
    } catch (error) {
      const errLang = useLanguageStore.getState().language ?? 'en';
      const errDefLang = getDefaultLanguage();
      const errorMessage = error instanceof Error ? error.message : getT(TRANSLATION_KEYS.TOAST_FAILED_TO_REFRESH, errLang, errDefLang);
      toast.error(errorMessage, { id: toastId });
    } finally {
      manualRefreshToastIdRef.current = null;
      setIsManualRefresh(false);
    }
  }, [buildFilters, fetchEntities, pluralName, currentPage, pageSize, sortConfig, viewMode, relationCalcFetchExtras, isLazyHierarchyView]);

  // Update loading toast message when language changes during manual refresh
  useEffect(() => {
    if (!isManualRefresh || manualRefreshToastIdRef.current == null) return;
    const lang = language ?? 'en';
    const msg = getT(TRANSLATION_KEYS.TOAST_REFRESHING_X, lang, defaultLang).replace('{name}', pluralName.toLowerCase());
    toast.loading(msg, { id: manualRefreshToastIdRef.current });
  }, [language, defaultLang, isManualRefresh, pluralName]);

  const buildFiltersRef = useLatestRef(buildFilters);
  const fetchEntitiesRef = useLatestRef(fetchEntities);
  const setFiltersRef = useLatestRef(setFilters);
  const stopListLoadingRef = useLatestRef(stopListLoading);
  const listFetchArgsRef = useLatestRef({
    currentPage,
    pageSize,
    sortConfig,
    relationCalcFetchExtras,
  });

  // Value-based key for filters so effect doesn't re-run when hook returns new object ref with same content (avoids "Maximum update depth" loop)
  const currentFiltersKey = useMemo(() => JSON.stringify(currentFilters ?? {}), [currentFilters]);

  // Stable key so effect only runs when inputs that affect fetch actually change (avoids loop when buildFilters/fetchEntities/setFilters get new references)
  const relationCalcSpecsKey = useMemo(
    () => JSON.stringify(effectiveRelationCalculationSpecs ?? []),
    [effectiveRelationCalculationSpecs],
  );

  // Re-fetch list when view-as subject changes (own-record ACL) without requiring a hard reload.
  const viewAsActive = useViewAsStore((s) => s.active);
  const viewAsSubjectId = useViewAsStore((s) => s.subject?.id) ?? null;
  const viewAsIdentityKey =
    viewAsActive && viewAsSubjectId ? `view-as:${viewAsSubjectId}` : 'self';

  // Ready when scope ids / a specific company exist, or scope resolution finished
  // (even empty — then we stop loading; companies fallback may trigger a later refetch).
  // Do not wait on useCompanies() — that only delays TTFB for labels.
  const companyScopeReady =
    Boolean(schema?.isNotCompanyBased) ||
    resolvedCompanyIds.length > 0 ||
    (selectedCompany != null &&
      selectedCompany.id !== undefined &&
      selectedCompany.id !== null &&
      String(selectedCompany.id) !== '-1') ||
    !isCompanyScopeResolving;

  const fetchInputKey = useMemo(
    () =>
      JSON.stringify({
        schemaId: schema?.id ?? '',
        currentPage,
        pageSize,
        sortConfig,
        currentFiltersKey,
        filterConfigKey: JSON.stringify(toGenoraFilterPayload(filterConfig) ?? null),
        selectedCompanyId: selectedCompany?.id,
        schemaNotCompanyBased: schema?.isNotCompanyBased,
        resolvedCompanyIdsKey: resolvedCompanyIds.join(','),
        companyScopeReady,
        isLazyHierarchyView,
        relationCalcSpecsKey,
        relationCalcFetchKey: JSON.stringify(relationCalcFetchExtras ?? {}),
        viewMode,
        isKanbanColumnsLoading,
        kanbanFieldOptionsReady: kanbanFieldOptions !== null,
        viewAsIdentityKey,
      }),
    [
      schema?.id,
      currentPage,
      pageSize,
      sortConfig,
      currentFiltersKey,
      filterConfig,
      selectedCompany?.id,
      schema?.isNotCompanyBased,
      resolvedCompanyIds,
      companyScopeReady,
      isLazyHierarchyView,
      relationCalcSpecsKey,
      relationCalcFetchExtras,
      viewMode,
      isKanbanColumnsLoading,
      kanbanFieldOptions,
      viewAsIdentityKey,
    ]
  );

  useEffect(() => {
    if (isLazyHierarchyView) {
      return;
    }
    if (viewMode === 'kanban' && (isKanbanColumnsLoading || kanbanFieldOptions === null)) {
      return;
    }
    if (!schema?.isNotCompanyBased && !companyScopeReady) {
      return;
    }

    const filters = buildFiltersRef.current();
    if (!filters) {
      // Company scope finished but still no companyIds — don't leave the page spinning forever.
      if (!schema?.isNotCompanyBased && companyScopeReady && resolvedCompanyIds.length === 0) {
        stopListLoadingRef.current();
      }
      return;
    }

    const args = listFetchArgsRef.current;
    setFiltersRef.current(filters);
    void fetchEntitiesRef.current(filters, {
      disableCache: true,
      page: args.currentPage,
      limit: args.pageSize,
      sortArray: args.sortConfig,
      ...args.relationCalcFetchExtras,
    });
  }, [fetchInputKey]);

  // After list paint: load Flow engagement counts without blocking Genora list TTFB.
  const engagementCountsAttemptedRef = useRef<string>('');
  useEffect(() => {
    if (isLazyHierarchyView || isLoading || !schema?.id) return;
    if (!Array.isArray(entities) || entities.length === 0) return;

    const ids = entities
      .map((row: any) => (row?.id != null ? String(row.id) : ''))
      .filter(Boolean);
    if (ids.length === 0) return;

    const attemptKey = `${schema.id}:${ids.join(',')}`;
    if (engagementCountsAttemptedRef.current === attemptKey) return;

    const needsCounts = entities.some(
      (row: any) => row && typeof row === 'object' && row.engagementCounts == null,
    );
    if (!needsCounts) {
      engagementCountsAttemptedRef.current = attemptKey;
      return;
    }

    engagementCountsAttemptedRef.current = attemptKey;

    let cancelled = false;
    const run = () => {
      void (async () => {
        try {
          const res = await apiRequest<
            Array<{ referenceInstanceId: string; counts: unknown }>
          >('/api/engagements/counts/batch', {
            method: 'POST',
            body: {
              referenceType: 'schema',
              referenceId: schema.id,
              items: ids.map((referenceInstanceId) => ({ referenceInstanceId })),
            },
            disableCache: true,
          });
          if (cancelled || !res?.success || !Array.isArray(res.data)) return;
          const map = new Map(
            res.data.map((row) => [row.referenceInstanceId, row.counts] as const),
          );
          patchEntities((prev) =>
            prev.map((row: any) => {
              const id = row?.id != null ? String(row.id) : '';
              if (!id || !map.has(id)) return row;
              return { ...row, engagementCounts: map.get(id) };
            }),
          );
        } catch {
          // non-fatal — badges stay empty
        }
      })();
    };

    let idleId: number | undefined;
    let timeoutId: ReturnType<typeof setTimeout> | undefined;
    if (typeof window !== 'undefined' && 'requestIdleCallback' in window) {
      idleId = window.requestIdleCallback(run, { timeout: 2000 });
    } else {
      timeoutId = setTimeout(run, 0);
    }

    return () => {
      cancelled = true;
      if (idleId != null && typeof window !== 'undefined' && 'cancelIdleCallback' in window) {
        window.cancelIdleCallback(idleId);
      }
      if (timeoutId != null) clearTimeout(timeoutId);
    };
  }, [entities, isLazyHierarchyView, isLoading, schema?.id, patchEntities]);

  // Handle edit entity - set entity ID to trigger FormModal
  const handleEditEntity = useCallback(async (entity: any, options?: { adminBypass?: boolean }) => {
    if (!entity?.id || !schema?.id) {
      loggingCustom(LogType.CLIENT_LOG, 'error', 'Missing entity ID or schema ID for edit');
      return;
    }
    if (
      options?.adminBypass !== true &&
      !canMutateSharedRecord(schema, entity)
    ) {
      toast.error('You can only edit records you created');
      return;
    }
    const entityId = String(entity.id);
    if (isEditLoading[entityId] || isEditLoading[entity.id]) return;

    try {
      // Close the card sheet first. Leaving it open under FormModal (Vaul + Radix)
      // fights over modal lock and can hit "Maximum update depth exceeded".
      setIsDetailDialogOpen(false);
      setIsEditLoading((prev) => ({ ...prev, [entityId]: true, [entity.id]: true }));
      setEditAdminBypass(options?.adminBypass === true);
      setEditEntityId(entity.id);
    } catch (error) {
      loggingCustom(LogType.CLIENT_LOG, 'error', `Failed to open edit modal: ${error instanceof Error ? error.message : String(error)}`);
      setIsEditLoading((prev) => {
        const next = { ...prev };
        delete next[entityId];
        delete next[entity.id];
        return next;
      });
    }
  }, [schema, isEditLoading, canMutateSharedRecord]);

  const handleEditEntityAdmin = useCallback(
    (entity: any) => {
      void handleEditEntity(entity, { adminBypass: true });
    },
    [handleEditEntity],
  );

  const getEditFormModalInitialSchema = useCallback(
    (requestedId: string) => (schema && requestedId === schema.id ? schema : null),
    [schema]
  );

  const enrichEditFormData = useCallback(
    (formData: Record<string, any>) => {
      const isValidEmail = (email: string) => {
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        return emailRegex.test(email);
      };

      if (formData.email && !isValidEmail(formData.email)) {
        throw new Error(`Invalid email format: ${formData.email}`);
      }

      if (formData.contacts && Array.isArray(formData.contacts)) {
        for (const contact of formData.contacts) {
          if (contact.email && !isValidEmail(contact.email)) {
            throw new Error(`Invalid email format: ${contact.email}`);
          }
        }
      }

      const companyId = selectedCompany?.id && selectedCompany.id !== -1 ? String(selectedCompany.id) : undefined;

      const hasContactsField = schema?.fields?.some((f: any) => f.name === 'contacts') ||
        schema?.sections?.some((s: any) => s.id === 'contacts' || s.title?.toLowerCase().includes('contact'));
      const isUsersSchema = schema?.id === 'users';
      const hasStatusRole = schema?.fields?.some((f: any) => f.role === 'status');
      const hasRatingRole = schema?.fields?.some((f: any) => f.role === 'rating');

      const { contacts: _, ...formDataWithoutContacts } = formData;

      return {
        ...(isUsersSchema ? formDataWithoutContacts : formData),
        ...(formData.companyId ? {} : companyId ? { companyId } : {}),
        ...(formData.categories && formData.categories.length > 0 ? { categories: formData.categories } : {}),
        ...(hasContactsField && !isUsersSchema
          ? {
              contacts: formData.contacts
                ? formData.contacts.map((contact: any) => ({
                    ...contact,
                    isPrimary: contact.isPrimary === true || contact.isPrimary === 'true' ? true : false,
                    email: contact.email ? contact.email.trim() : contact.email,
                    department: contact.department || '',
                    notes: contact.notes || '',
                  }))
                : formData.email
                  ? [
                      {
                        name: formData.primaryContactName || formData.name,
                        email: formData.primaryContactEmail || formData.email,
                        phone: formData.primaryContactPhone || formData.phone,
                        position: formData.primaryContactPosition || 'Primary Contact',
                        isPrimary: true,
                      },
                    ]
                  : [],
            }
          : {}),
        ...(hasStatusRole && formData.status !== undefined && formData.status !== null && formData.status !== ''
          ? { status: formData.status }
          : {}),
        ...(hasRatingRole && formData.rating !== undefined && formData.rating !== null && formData.rating !== ''
          ? { rating: Number(formData.rating) }
          : {}),
      };
    },
    [schema, selectedCompany]
  );

  const handleEditFormModalSuccess = useCallback(
    async (data?: unknown) => {
      if (isLazyHierarchyView) {
        const entity = normalizeEntityFromMutationResult(data);
        if (entity) {
          applyHierarchyMutation(buildUpsertMutationFromEntity(entity));
        }
      } else {
        setSuppressNewItemHighlights(true);
        try {
          const filters = buildFilters();
          if (filters) {
            await fetchEntities(filters, {
              disableCache: true,
              sortArray: sortConfig,
              ...relationCalcFetchExtras,
            });
          }
        } finally {
          setSuppressNewItemHighlights(false);
        }
      }
      setEditEntityId(null);
      setEditAdminBypass(false);
      setIsEditLoading({});
    },
    [
      isLazyHierarchyView,
      applyHierarchyMutation,
      buildFilters,
      fetchEntities,
      sortConfig,
      relationCalcFetchExtras,
      setSuppressNewItemHighlights,
    ],
  );

  const handleEditFormModalIncompleteSave = useCallback(
    async (data?: unknown) => {
      if (isLazyHierarchyView) {
        const entity = normalizeEntityFromMutationResult(data);
        if (entity) {
          applyHierarchyMutation(buildUpsertMutationFromEntity(entity));
        }
        return;
      }
      setSuppressNewItemHighlights(true);
      try {
        const filters = buildFilters();
        if (filters) {
          await fetchEntities(filters, {
            disableCache: true,
            sortArray: sortConfig,
            ...relationCalcFetchExtras,
          });
        }
      } finally {
        setSuppressNewItemHighlights(false);
      }
    },
    [
      isLazyHierarchyView,
      applyHierarchyMutation,
      buildFilters,
      fetchEntities,
      sortConfig,
      relationCalcFetchExtras,
      setSuppressNewItemHighlights,
    ],
  );

  const handleEditFormModalClose = useCallback(() => {
    const closingId = editEntityId != null ? String(editEntityId) : null;
    setEditEntityId(null);
    setEditAdminBypass(false);
    if (closingId) {
      setIsEditLoading((prev) => {
        const next = { ...prev };
        delete next[closingId];
        delete next[editEntityId as string | number];
        return next;
      });
    }
  }, [editEntityId]);

  useEffect(() => {
    if (!editEntityId || !schema?.id) return;
    componentRenderDevLog(
      `[DynamicPageRenderer] edit modal branch active schemaId=${schema.id} entityId=${editEntityId}`
    );
  }, [editEntityId, schema?.id]);

  // Debounce search term, then sync to API filters (?search= on /api/data)
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearchTerm(searchTermLocal);
    }, 600);
    return () => clearTimeout(timer);
  }, [searchTermLocal]);

  useEffect(() => {
    handleSearch(debouncedSearchTerm.trim());
  }, [debouncedSearchTerm, handleSearch]);

  // Search filtering is handled server-side via ?search=; entities are already filtered
  const filteredEntities = useMemo(
    () => (Array.isArray(entities) ? entities : []),
    [entities],
  );

  /**
   * Hierarchical schemas: Kanban only shows last-layer leaves (no children).
   * Table nesting keeps the full tree; hierarchy view uses lazy island separately.
   */
  const kanbanEntities = useMemo(() => {
    if (schema?.allowHierarchicalParent !== true) return filteredEntities;
    return collectLeafEntities(filteredEntities);
  }, [schema?.allowHierarchicalParent, filteredEntities]);

  const isSearchDebouncing =
    searchTermLocal.trim() !== debouncedSearchTerm.trim();

  const listRefreshLoading = isLazyHierarchyView
    ? hierarchyIslandLoading || isManualRefresh || isSearchDebouncing
    : isLoading || isSearchDebouncing;

  // Lazy hierarchy skips the bulk list fetch, so empty-state / pagination must use
  // hierarchy island items — not filteredEntities (which stays [] in that mode).
  const listItemsForEmptyAndCount = isLazyHierarchyView
    ? hierarchyIslandItems
    : filteredEntities;

  /**
   * Hierarchical schemas skip the bulk list fetch in table + hierarchy modes
   * (`filteredEntities` stays []). Export must use island / forest data instead.
   */
  const hierarchyExportDataset = useMemo(() => {
    if (!isLazyHierarchyView || !schema?.id) {
      return null;
    }
    return hierarchyEntitiesToGraphExport({
      schemaId: schema.id,
      entities: listItemsForEmptyAndCount,
    });
  }, [isLazyHierarchyView, schema?.id, listItemsForEmptyAndCount]);

  const resolveHierarchyExportDataset = useCallback(async () => {
    if (!schema?.id) {
      return { nodes: [], edges: [] };
    }
    const fallback =
      hierarchyExportDataset ??
      hierarchyEntitiesToGraphExport({
        schemaId: schema.id,
        entities: listItemsForEmptyAndCount,
      });
    try {
      const graph = await fetchHierarchyExportGraph({
        schemaId: schema.id,
        companyIds: hierarchyCompanyIds,
      });
      if (graph.nodes.length > 0) {
        return graph;
      }
    } catch (error) {
      loggingCustom(
        LogType.CLIENT_LOG,
        'error',
        `Failed to fetch hierarchy forest for export; falling back to loaded nodes: ${
          error instanceof Error ? error.message : String(error)
        }`,
      );
    }
    return fallback;
  }, [
    schema?.id,
    hierarchyCompanyIds,
    hierarchyExportDataset,
    listItemsForEmptyAndCount,
  ]);

  /**
   * Flat / kanban list export: UI pageSize only holds the current page in memory.
   * Side-fetch matching rows (same filters/sort) so export is not capped at 100/etc.
   */
  const resolveFlatListExportDataset = useCallback(async () => {
    const fallback = filteredEntities;
    if (!schema?.id) {
      return fallback;
    }
    try {
      const filters = buildFilters();
      return await fetchEntityListForExport({
        schema,
        filters,
        loadedEntities: filteredEntities,
        totalItems: paginationMeta?.totalItems ?? null,
        listOptions: {
          sortArray: sortConfig,
          ...relationCalcFetchExtras,
        },
      });
    } catch (error) {
      loggingCustom(
        LogType.CLIENT_LOG,
        'error',
        `Failed to fetch full list for export; falling back to current page: ${
          error instanceof Error ? error.message : String(error)
        }`,
      );
      return fallback;
    }
  }, [
    schema,
    buildFilters,
    filteredEntities,
    paginationMeta?.totalItems,
    sortConfig,
    relationCalcFetchExtras,
  ]);

  const listHighlightBaselineKey = useMemo(
    () =>
      JSON.stringify({
        page: currentPage,
        pageSize,
        sort: sortConfig,
        search: debouncedSearchTerm,
        filters: currentFilters,
        viewMode,
      }),
    [currentPage, pageSize, sortConfig, debouncedSearchTerm, currentFilters, viewMode],
  );

  const { isNewlyAdded } = useNewItemHighlights({
    items: filteredEntities,
    baselineKey: listHighlightBaselineKey,
    enabled: !isLoading && !suppressNewItemHighlights,
    getItemLabel: (entity) => {
      const title = getValueByRole(schema, entity, 'title');
      if (title && String(title).trim()) return String(title).trim();
      const name = (entity as { name?: unknown })?.name;
      if (name != null && String(name).trim()) return String(name).trim();
      const id = (entity as { id?: unknown })?.id;
      return id != null ? String(id) : 'New item';
    },
    toastSingle: (label) =>
      getT(dataTranslationKeys.TOAST_NEW_ITEM_ADDED, language, defaultLang).replace('{name}', label),
    toastMultiple: (count) =>
      getT(dataTranslationKeys.TOAST_NEW_ITEMS_ADDED, language, defaultLang).replace('{count}', String(count)),
  });

  const websocketsEnabled = useFeatureEnabled('WEBSOCKETS');

  const handleSilentListRefresh = useCallback(async () => {
    if (isLazyHierarchyView) {
      await hierarchyIslandRef.current?.refresh();
      return;
    }
    const filters = buildFilters();
    if (!filters) return;
    await fetchEntities(filters, {
      disableCache: true,
      page: currentPage,
      limit: pageSize,
      sortArray: sortConfig,
      ...relationCalcFetchExtras,
    });
  }, [
    isLazyHierarchyView,
    buildFilters,
    fetchEntities,
    currentPage,
    pageSize,
    sortConfig,
    relationCalcFetchExtras,
  ]);

  useEntityListRealtime({
    schemaId: schema?.id,
    enabled: websocketsEnabled,
    onRefresh: handleSilentListRefresh,
  });

  // Catalog refresh after view-as start/exit (covers hierarchy island + any missed key changes).
  useEffect(() => {
    const onViewAsCatalogRefresh = () => {
      void handleSilentListRefresh();
    };
    window.addEventListener('gradian:view-as-catalogs-refresh', onViewAsCatalogRefresh);
    return () => {
      window.removeEventListener('gradian:view-as-catalogs-refresh', onViewAsCatalogRefresh);
    };
  }, [handleSilentListRefresh]);

  // Get repeating sections from schema (guard against null/undefined from backend)
  const repeatingSections = useMemo(() => {
    return Array.isArray(schema?.sections) ? schema.sections.filter((section) => section.isRepeatingSection) : [];
  }, [schema?.sections]);

  // Get field IDs that belong to repeating sections (to exclude from main table)
  const repeatingSectionFieldIds = useMemo(() => {
    const fieldIds = new Set<string>();
    const fields = Array.isArray(schema?.fields) ? schema.fields : [];
    repeatingSections.forEach((section) => {
      const sectionFields = fields.filter((field: any) => field.sectionId === section.id);
      sectionFields.forEach((field: any) => {
        fieldIds.add(field.id);
      });
    });
    return fieldIds;
  }, [repeatingSections, schema?.fields]);

  const schemaCaps = useMemo(
    () => schemaUiCapabilities(schema),
    [schema?.accessLevel, schema?.permissions],
  );
  const hasSchemaEditPermission = schemaCaps.canUpdate;
  const canCreateByRole = schemaCaps.canCreate;
  const canDeleteByRole = schemaCaps.canDelete;

  const processFlowListEnabled = useIsProcessFlowEligible(schema?.id, schema);

  const allowInlineTableEdit =
    schema?.enableDataQuickEdit === true &&
    hasSchemaEditPermission &&
    !processFlowListEnabled;

  /** Field columns from `buildTableColumns` — loaded only for table view (avoids field-formatters in card/list/grid). */
  const [fieldBaseColumns, setFieldBaseColumns] = useState<TableColumn[] | null>(null);
  const loadedFieldColumnsKeyRef = useRef<string | null>(null);

  const tableFieldColumnsKey = useMemo(() => {
    if (!Array.isArray(schema?.fields) || schema.fields.length === 0) return '';
    return JSON.stringify({
      schemaId: schema.id,
      language,
      defaultLang,
      fieldSig: schema.fields.map((f: any) => f?.id ?? f?.name).filter(Boolean),
      allowDataEntityCode: Boolean(schema.allowDataEntityCode),
      repeating: [...repeatingSectionFieldIds].sort(),
    });
  }, [schema, language, defaultLang, repeatingSectionFieldIds]);

  useEffect(() => {
    if (viewMode !== 'table') return;
    if (!tableFieldColumnsKey) {
      loadedFieldColumnsKeyRef.current = '';
      setFieldBaseColumns([]);
      return;
    }

    // Already built for this field signature — keep showing until superseded.
    if (loadedFieldColumnsKeyRef.current === tableFieldColumnsKey) {
      return;
    }

    let cancelled = false;
    setFieldBaseColumns(null);

    const run = async () => {
      try {
        const { buildTableColumns } = await import(
          '@/gradian-ui/data-display/table/utils/column-builder'
        );
        if (cancelled || !Array.isArray(schema?.fields)) return;

        const visibleFields = schema.fields.filter((field: any) => {
          if (
            isFieldHiddenInListOrRelatedTable(field, schema.id) ||
            repeatingSectionFieldIds.has(field.id)
          ) {
            return false;
          }
          if (
            field.role === 'avatar' ||
            field.role === 'image' ||
            field.role === 'icon' ||
            field.role === 'color' ||
            (!field.role && (field.name === 'icon' || field.name === 'color'))
          ) {
            return false;
          }
          if (schema.allowDataEntityCode && isEntityCodeTableField(field)) {
            return false;
          }
          return true;
        });

        const cols = buildTableColumns(visibleFields, schema, undefined, language, defaultLang);
        if (!cancelled) {
          loadedFieldColumnsKeyRef.current = tableFieldColumnsKey;
          setFieldBaseColumns(cols);
        }
      } catch (err) {
        if (!cancelled) {
          loggingCustom(
            LogType.CLIENT_LOG,
            'warn',
            `[DynamicPageRenderer] Failed to load buildTableColumns: ${err instanceof Error ? err.message : String(err)}`,
          );
          loadedFieldColumnsKeyRef.current = tableFieldColumnsKey;
          setFieldBaseColumns([]);
        }
      }
    };

    void run();
    return () => {
      cancelled = true;
    };
  }, [
    viewMode,
    tableFieldColumnsKey,
    schema,
    language,
    defaultLang,
    repeatingSectionFieldIds,
  ]);

  // Defer island prefetch until after the first list paint so FormModal / Table /
  // Card chunks do not compete with the initial Genora list request on slow links.
  useEffect(() => {
    if (isLoading || !Array.isArray(entities)) return;
    const run = () =>
      prefetchDynamicPageIslands({
        allowHierarchy: availableViewModes.includes('hierarchy'),
        allowKanban: availableViewModes.includes('kanban'),
        allowInlineEdit: allowInlineTableEdit,
      });
    if (typeof window !== 'undefined' && 'requestIdleCallback' in window) {
      const id = window.requestIdleCallback(run, { timeout: 2500 });
      return () => window.cancelIdleCallback(id);
    }
    const timer = setTimeout(run, 800);
    return () => clearTimeout(timer);
  }, [availableViewModes, allowInlineTableEdit, isLoading, entities]);

  const editableInlineFields = useMemo(() => {
    if (!Array.isArray(schema?.fields)) return [];
    const blockedRoles = new Set(['createdAt', 'updatedAt', 'id', 'force']);
    const blockedNames = new Set(['id', 'createdAt', 'updatedAt', 'createdBy', 'updatedBy']);
    return schema.fields.filter((field: any) => {
      if (!field || !field.name) return false;
      if (isFieldHiddenInListOrRelatedTable(field, schema?.id)) return false;
      if (field.readonly || field.disabled) return false;
      if (field.component === 'formula' || field.component === 'graph') return false;
      if (repeatingSectionFieldIds.has(field.id)) return false;
      if (blockedRoles.has(String(field.role ?? ''))) return false;
      if (blockedNames.has(String(field.name ?? ''))) return false;
      // Auto-serialized entity codes are system-owned — never editable in quick edit.
      if (isEntityCodeLockedBySerialization(schema, field)) return false;
      return true;
    });
  }, [schema, repeatingSectionFieldIds]);

  const inlineEditing = useTableInlineEditing({
    schemaId: schema?.id,
    rows: filteredEntities,
    editableFields: editableInlineFields,
    onSaveSuccess: async () => {
      const filters = buildFilters();
      if (filters) {
        await fetchEntities(filters, {
          disableCache: true,
          page: currentPage,
          limit: pageSize,
          sortArray: sortConfig,
          ...relationCalcFetchExtras,
        });
      }
    },
  });

  const relationCalculationSortOptions = useMemo(() => {
    if (!effectiveRelationCalculationSpecs?.length) return undefined;
    const aggByName = new Map(
      relationListAggregationTypes.map((t) => [String(t.name ?? '').toLowerCase(), t]),
    );
    return effectiveRelationCalculationSpecs.map((spec) => {
      const summaryKey = relationCalculationSummaryKeyFromSpec(spec);
      const sortId = relationCalculationSortColumnId(summaryKey);
      const target = relationTargetSchemasById[spec.otherSchemaId];
      const field = target?.fields?.find((f: any) => f.name === spec.fieldName || f.id === spec.fieldName);
      const agg = aggByName.get(String(spec.aggregationType || '').toLowerCase());
      const aggShort = (agg?.title || agg?.name || spec.aggregationType) as string;
      const fk = String(spec.fieldName ?? '').trim();
      const subFk = String(spec.keyValueSubField ?? '').trim();
      const isRowCount = !fk && isRelationRowCountAggregation(spec.aggregationType);
      let fieldTitle = isRowCount
        ? getSchemaTranslatedPluralName(
            (target ?? schema) as FormSchema,
            language,
            (target as FormSchema | undefined)?.plural_name ||
              (target as FormSchema | undefined)?.title ||
              (target as FormSchema | undefined)?.name ||
              spec.otherSchemaId,
          )
        : (field ? resolveSchemaFieldLabel(field as any, language, defaultLang) : '') || fk || spec.otherSchemaId;
      if (subFk) {
        fieldTitle = `${fieldTitle} · ${subFk}`;
      }
      return { id: sortId, name: sortId, label: `${fieldTitle} | ${aggShort}` };
    });
  }, [
    effectiveRelationCalculationSpecs,
    relationListAggregationTypes,
    relationTargetSchemasById,
    language,
    defaultLang,
    schema,
  ]);

  // Build table columns from all schema fields (field formatters via lazy buildTableColumns)
  const tableColumns = useMemo(() => {
    if (viewMode !== 'table') {
      return [];
    }
    if (!Array.isArray(schema?.fields) || schema.fields.length === 0) {
      return [];
    }
    // Wait for async column-builder chunk before assembling full column defs.
    if (fieldBaseColumns == null) {
      return [];
    }

    // Build columns from fields (with translated labels for current language)
    const baseColumns = fieldBaseColumns;
    
    // Add columns for repeating sections
    const repeatingSectionColumns: TableColumn[] = repeatingSections.map((section) => {
      // Check if this is a relation-based repeating section (connectToSchema)
      const isRelationBased = !!(section.repeatingConfig?.targetSchema && section.repeatingConfig?.relationTypeId);
      
      const sectionTitleResolved = getSectionTranslatedTitle(section, language, section.title || section.id);
      return {
        id: `repeating-section-${section.id}`,
        label: sectionTitleResolved,
        accessor: (row: any) => {
          if (isRelationBased) {
            // For relation-based sections, we can't get count from entity data
            return null;
          }
          const sectionData = row[section.id];
          return Array.isArray(sectionData) ? sectionData.length : 0;
        },
        sortable: !isRelationBased, // Disable sorting for relation-based sections
        align: 'center',
        width: 150,
        allowWrap: false,
        cellClassName: 'overflow-visible',
        render: (value: any, row: any) => {
          // Only show count for non-relation-based sections
          let itemCount: number | null = null;
          if (!isRelationBased) {
            const sectionData = row[section.id];
            itemCount = Array.isArray(sectionData) ? sectionData.length : 0;
          }
          
          return (
            <div className="flex items-center justify-center gap-2 overflow-visible">
              <div
                className="overflow-visible"
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                }}
              >
                <RepeatingSectionButton
                  sectionId={section.id}
                  sectionTitle={sectionTitleResolved}
                  entityData={row}
                  entityId={row.id}
                  itemCount={itemCount}
                  isActive={
                    repeatingSectionDialog.isOpen &&
                    repeatingSectionDialog.sectionId === section.id &&
                    String(repeatingSectionDialog.entityId ?? '') === String(row.id ?? '')
                  }
                  onOpen={({ sectionId, sectionTitle, entityData, entityId }) => {
                    setRepeatingSectionDialog({
                      isOpen: true,
                      sectionId,
                      sectionTitle: sectionTitle || sectionId,
                      entityData,
                      entityId,
                    });
                  }}
                />
              </div>
            </div>
          );
        },
      } as TableColumn;
    });
    
    const surfaceQuickActions = getSurfaceQuickActions(schema?.detailPageMetadata?.quickActions, undefined, schema?.id);

    // Add action column
    const actionColumn: TableColumn = {
      id: 'actions',
      label: getT(TRANSLATION_KEYS.LABEL_ACTIONS, language, defaultLang),
      accessor: 'id',
      sortable: false,
      align: 'center',
      width: 140,
      render: (value: any, row: any) => {
        const hasDiscussion = Boolean(schema?.id && row?.id);
        return (
          <div className="flex items-center justify-center gap-1 overflow-visible">
            <EntityRowActionsCell
              schema={schema}
              data={row}
              includeSurfaceQuickActions={false}
              menuProps={{
              ...buildEntityRowMenuProps(schema, row, {
                minimalButtons: true,
                includePrint: true,
                currentUserId: sharedSchemaCurrentUserId,
                bypassCreatorOwnership: sharedSchemaBypassCreatorOwnership,
                onEdit: !inlineEditing.isEditMode
                  ? () => {
                      if (isEditLoading[row.id]) return;
                      void handleEditEntity(row);
                    }
                  : undefined,
                onEditAdmin:
                  processFlowListEnabled &&
                  processFlowAdminEnabled &&
                  !inlineEditing.isEditMode
                    ? () => {
                        if (isEditLoading[row.id]) return;
                        handleEditEntityAdmin(row);
                      }
                    : undefined,
                onDelete: canDeleteByRole
                  ? () => handleDeleteWithConfirmation(row)
                  : undefined,
                onDiscussions:
                  hasDiscussion && hierarchyHandlers.onDiscussions
                    ? () => hierarchyHandlers.onDiscussions(row)
                    : undefined,
                onAuditTrail:
                  schema?.id && row?.id && hierarchyHandlers.onAuditTrail
                    ? () => hierarchyHandlers.onAuditTrail(row)
                    : undefined,
                graphAnalysis: getEntityGraphAnalysisMenuProps({
                  graphDesignerEnabled,
                  featureAccessLoaded,
                  schemaId: schema?.id,
                  instanceId: row?.id,
                  onOpen: () => handleOpenGraphAnalysis(row),
                }),
                onWhiteboards:
                  schema?.id && row?.id
                    ? () => handleOpenWhiteboards(row)
                    : undefined,
              }),
              actionLoading: {
                edit: Boolean(isEditLoading[row.id]),
              },
            }}
          />
          </div>
        );
      },
    };

    const rowQuickActionsColumn: TableColumn | null =
      surfaceQuickActions.length > 0
        ? {
            id: 'row-quick-actions',
            label: getT(TRANSLATION_KEYS.LABEL_CUSTOM_ACTIONS, language, defaultLang),
            accessor: 'id',
            sortable: false,
            align: 'center',
            width: 200,
            maxWidth: 280,
            allowWrap: true,
            render: (_value: unknown, row: Record<string, unknown>) => (
              <motion.div
                className="flex items-center justify-center gap-1"
                onClick={(e) => e.stopPropagation()}
                onMouseDown={(e) => e.stopPropagation()}
              >
                <DynamicQuickActions
                  actions={getSurfaceQuickActions(schema?.detailPageMetadata?.quickActions, row, schema?.id)}
                  schema={schema}
                  data={row}
                  layout="inline"
                  inlineActionIconDensity="compact"
                  disableAnimation
                />
              </motion.div>
            ),
          }
        : null;

    // Created/Updated columns — same EntityMetadata chip as detail page (avatar + name over relative date)
    const metadataColumns: TableColumn[] = [
      {
        id: 'createdAt',
        label: labelCreated,
        accessor: (row: any) => row.createdAt,
        sortable: true,
        align: 'left',
        width: 200,
        render: (value: any, row: any) => {
          if (!value) return <span className="text-slate-400 dark:text-slate-600 text-xs">—</span>;
          return (
            <EntityMetadata
              createdAt={value}
              createdBy={row.createdBy}
              variant="compact"
              avatarType="user"
              className="text-slate-600 dark:text-slate-400"
            />
          );
        },
      },
      {
        id: 'updatedAt',
        label: labelUpdated,
        accessor: (row: any) => {
          // Always return updatedAt, or fall back to createdAt if updatedAt is missing
          return row.updatedAt || row.createdAt;
        },
        sortable: true,
        align: 'left',
        width: 200,
        render: (_value: any, row: any) => {
          // Always show updatedAt, or fall back to createdAt if updatedAt is missing
          const updatedAt = row.updatedAt || row.createdAt;
          if (!updatedAt) return <span className="text-slate-400 dark:text-slate-600 text-xs">—</span>;
          return (
            <EntityMetadata
              updatedAt={updatedAt}
              updatedBy={row.updatedBy || row.createdBy}
              variant="compact"
              avatarType="user"
              className="text-slate-600 dark:text-slate-400"
            />
          );
        },
      },
      {
        id: 'id',
        label: 'ID',
        accessor: (row: any) => row.id,
        sortable: true,
        align: 'left',
        width: 200,
        render: (value: any, row: any) => {
          const rawId = value ?? row?.id;
          if (rawId === null || rawId === undefined || rawId === '') {
            return <span className="text-slate-400 dark:text-slate-600 text-xs">—</span>;
          }
          const displayId = String(rawId);
          return (
            <div className="flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-400">
              <span className="truncate [unicode-bidi:isolate]" dir="ltr">{displayId}</span>
              <CopyContent content={displayId} className="h-5 w-5 min-h-5 min-w-5" />
            </div>
          );
        },
      },
    ];

    const pickRelationCalcSortValue = (row: any, summaryKey: string): number | string | null => {
      const raw = row?.[RELATION_CALCULATION_SUMMARIES_KEY];
      if (!Array.isArray(raw)) return null;
      const hit = raw.find((s: any) => s?.key === summaryKey);
      if (hit?.value === null || hit?.value === undefined) return null;
      if (typeof hit.value === 'string') return hit.value;
      const n = Number(hit.value);
      return Number.isFinite(n) ? n : null;
    };

    const fieldUnitFromField = (field: any): string => {
      if (!field) return '';
      const v = field.validation as Record<string, unknown> | undefined;
      const u = (v?.unit ?? field.unit) as string | undefined;
      return typeof u === 'string' && u.trim() ? u.trim() : '';
    };

    const relationCalculationTableColumns: TableColumn[] =
      effectiveRelationCalculationSpecs?.length && relationCalculationSortOptions?.length
        ? effectiveRelationCalculationSpecs.map((spec, specIdx) => {
            const summaryKey = relationCalculationSummaryKeyFromSpec(spec);
            const colId = relationCalculationSortColumnId(summaryKey);
            const target = relationTargetSchemasById[spec.otherSchemaId];
            const field = target?.fields?.find((f: any) => f.name === spec.fieldName || f.id === spec.fieldName);
            const agg = relationListAggregationTypes.find(
              (t) => String(t.name ?? '').toLowerCase() === String(spec.aggregationType || '').toLowerCase(),
            );
            const aggShort = (agg?.title || agg?.name || spec.aggregationType) as string;
            const fk = String(spec.fieldName ?? '').trim();
            const isRowCount = !fk && isRelationRowCountAggregation(spec.aggregationType);
            const isCommaSeparatedAgg = normalizeDashboardAggregation(spec.aggregationType) === 'commaSeparated';
            const fieldTitle = isRowCount
              ? getSchemaTranslatedPluralName(
                  (target ?? schema) as FormSchema,
                  language,
                  (target as FormSchema | undefined)?.plural_name ||
                    (target as FormSchema | undefined)?.title ||
                    (target as FormSchema | undefined)?.name ||
                    spec.otherSchemaId,
                )
              : (field ? resolveSchemaFieldLabel(field as any, language, defaultLang) : '') || fk || spec.otherSchemaId;
            const unit = fieldUnitFromField(field);
            const colorKey = normalizeMetricCardColor(agg?.color);
            const { label: labelColor, value: valueColor } = getMetricCardTextColorParts(colorKey);
            const sortLabel = relationCalculationSortOptions[specIdx]?.label ?? `${fieldTitle} | ${aggShort}`;

            return {
              id: colId,
              label: sortLabel,
              headerRender: () => (
                <span
                  className={cn(
                    'min-w-0 shrink wrap-break-word leading-normal py-0.5 normal-case flex flex-col gap-0.5 items-end',
                  )}
                  dir="auto"
                >
                  <span className={cn('font-semibold leading-normal', labelColor)}>{fieldTitle}</span>
                  <span className={cn('text-[10px] font-semibold uppercase tracking-wide', valueColor)}>
                    {aggShort}
                  </span>
                </span>
              ),
              accessor: (row: any) => pickRelationCalcSortValue(row, summaryKey),
              sortable: true,
              align: (isCommaSeparatedAgg ? 'left' : 'right') as 'left' | 'right',
              width: isCommaSeparatedAgg ? 220 : 148,
              minWidth: isCommaSeparatedAgg ? 160 : 112,
              cellClassName: isCommaSeparatedAgg ? 'whitespace-normal' : 'tabular-nums',
              render: (value: any) => {
                if (typeof value === 'string') {
                  const t = value.trim();
                  if (!t) {
                    return <span className="text-slate-400 dark:text-slate-600">—</span>;
                  }
                  return (
                    <span className="text-slate-900 dark:text-slate-100 wrap-break-word" dir="auto" title={t}>
                      {value}
                    </span>
                  );
                }
                const n = value != null && Number.isFinite(Number(value)) ? Number(value) : null;
                if (n == null) {
                  return <span className="text-slate-400 dark:text-slate-600">—</span>;
                }
                const formatted = new Intl.NumberFormat(localeCode || language || defaultLang || 'en', {
                  maximumFractionDigits: 8,
                  minimumFractionDigits: 0,
                  useGrouping: true,
                }).format(n);
                return (
                  <span className="text-slate-900 dark:text-slate-100" dir="ltr">
                    {unit ? (
                      <>
                        <span className="font-medium text-muted-foreground">{unit}</span>{' '}
                      </>
                    ) : null}
                    {formatted}
                  </span>
                );
              },
            };
          })
        : [];

    // Data columns, then optional metadata, then relation metric columns, then quick actions (always last)
    const coreWithExtras = [
      actionColumn,
      ...baseColumns,
      ...repeatingSectionColumns,
    ];
    const withMetadata = showMetadataColumns ? [...coreWithExtras, ...metadataColumns] : coreWithExtras;
    const withRelationCalc =
      relationCalculationTableColumns.length > 0
        ? [...withMetadata, ...relationCalculationTableColumns]
        : withMetadata;
    const finalColumns = rowQuickActionsColumn
      ? [...withRelationCalc, rowQuickActionsColumn]
      : withRelationCalc;

    return finalColumns;
  }, [
    viewMode,
    fieldBaseColumns,
    schema,
    schema?.detailPageMetadata?.quickActions,
    repeatingSections,
    repeatingSectionFieldIds,
    handleViewDetailPage,
    handleEditEntity,
    handleDeleteWithConfirmation,
    inlineEditing.isEditMode,
    sharedSchemaCurrentUserId,
    sharedSchemaBypassCreatorOwnership,
    isEditLoading,
    showMetadataColumns,
    labelCreated,
    labelUpdated,
    localeCode,
    language,
    defaultLang,
    effectiveRelationCalculationSpecs,
    relationTargetSchemasById,
    relationListAggregationTypes,
    relationCalculationSortOptions,
    graphDesignerEnabled,
    featureAccessLoaded,
    handleOpenGraphAnalysis,
    handleOpenWhiteboards,
    // Re-render repeating-section cells so `isActive` / spinner tracks dialog open state.
    repeatingSectionDialog.isOpen,
    repeatingSectionDialog.sectionId,
    repeatingSectionDialog.entityId,
  ]);

  // Create table config
  const tableConfig: TableConfig = useMemo(
    () => ({
      id: `table-${schema.id}`,
      columns: tableColumns,
      data: filteredEntities,
      pagination: {
        enabled: false, // Disabled - pagination is shown in page header
        pageSize: DEFAULT_LIMIT,
        showPageSizeSelector: true,
        pageSizeOptions: [10, 25, 50, 100, 200, 500],
        alwaysShow: false,
      },
      sorting: {
        enabled: true,
      },
      filtering: {
        enabled: false,
      },
      selection: {
        enabled: Boolean(enableCheckboxes),
        multiple: selectionMultiple !== false,
        selectedIds,
        onSelectedIdsChange: onSelectionChange,
        onSelectionChange: onSelectionChange
          ? (rows: any[]) =>
              onSelectionChange(
                rows.map((r) => String(r?.id ?? '')).filter(Boolean),
                rows,
              )
          : undefined,
      },
      hideEmptyState: true, // Hide table's empty state - DynamicPageRenderer handles it below
      loading: isLoading || (viewMode === 'table' && fieldBaseColumns == null),
      striped: true,
      hoverable: true,
      bordered: true,
      stickyHeader: true,
      // Match task-inbox density: shorter type scale in the grid shell.
      compact: true,
      // Expand/collapse-all already lives in DynamicFilterPane / ViewSwitcher.
      showHierarchyExpandCollapse: false,
      scroll: {
        // Same capped split-scroll shell as task-inbox: sticky header, top X-scroll,
        // and H-scrollbar stay in the viewport instead of below every row.
        enabled: true,
        // Fill the board pane; Table falls back to a dvh cap when the parent is content-sized.
        maxHeight: '100%',
      },
    }),
    [
      schema.id,
      tableColumns,
      filteredEntities,
      isLoading,
      viewMode,
      fieldBaseColumns,
      pluralName,
      searchTermLocal,
      enableCheckboxes,
      selectionMultiple,
      selectedIds,
      onSelectionChange,
    ]
  );

  const getInlineMergedRows = useCallback((rows: any[]) => {
    return rows.map((row) => {
      const rowId = row?.id != null ? String(row.id) : '';
      const draft = inlineEditing.editedRowsById[rowId];
      return draft ? { ...row, ...draft } : row;
    });
  }, [inlineEditing.editedRowsById]);

  const inlineEditorConfig = useMemo(() => ({
    isEditMode: inlineEditing.isEditMode,
    isCellEditable: (row: any, column: TableColumn) => {
      const field = column?.field;
      if (!field?.name) return false;
      if (field.readonly || field.disabled) return false;
      if (isEntityCodeLockedBySerialization(schema, field)) return false;
      return editableInlineFields.some((f: any) => f.name === field.name);
    },
    getCellValue: (row: any, column: TableColumn, defaultValue: any) => {
      const field = column?.field;
      const fieldName = field?.name;
      if (!fieldName) return defaultValue;
      // Accessor resolves translation arrays to the visible language; keep raw for edit.
      const fallback = getAllowTranslationInlineValue(field, row, defaultValue);
      return inlineEditing.getDraftValue(row, fieldName, fallback);
    },
    onCellValueChange: (row: any, column: TableColumn, nextValue: any) => {
      const fieldName = column?.field?.name;
      if (!fieldName) return;
      inlineEditing.updateCell(row, fieldName, nextValue);
    },
    getCellError: (row: any, column: TableColumn) => {
      const rowId = row?.id != null ? String(row.id) : '';
      const fieldName = column?.field?.name;
      if (!rowId || !fieldName) return undefined;
      return inlineEditing.fieldErrorsByRow[rowId]?.[fieldName];
    },
    renderCellEditor: ({ row, column, value, error, onChange }: any) => (
      <TableInlineFieldRenderer
        field={column.field}
        value={value}
        error={error}
        onChange={onChange}
        disabled={inlineEditing.isSaving}
      />
    ),
  }), [editableInlineFields, inlineEditing, schema]);

  // Group entities by companyId - only when "All Companies" (-1) is selected and schema is company-based
  const groupedEntities = useMemo(() => {
    // Skip grouping if schema is not company-based
    if (schema?.isNotCompanyBased) {
      return null;
    }
    
    if (!filteredEntities || filteredEntities.length === 0) return null;
    
    // Only group when "All Companies" is selected (id === -1)
    if (!selectedCompany || selectedCompany.id !== -1) {
      return null;
    }
    
    // Check if any entity has companyId
    const hasCompanyId = filteredEntities.some((e: any) => e.companyId);
    
    if (!hasCompanyId) return null;
    
    const grouped: Record<string, any[]> = {};
    const ungrouped: any[] = [];
    
    filteredEntities.forEach((entity: any) => {
      if (entity.companyId) {
        if (!grouped[entity.companyId]) {
          grouped[entity.companyId] = [];
        }
        grouped[entity.companyId].push(entity);
      } else {
        ungrouped.push(entity);
      }
    });
    
    return { grouped, ungrouped };
  }, [filteredEntities, selectedCompany, schema?.isNotCompanyBased]);

  // Schema-based grouping (groupConfig): nested tree for accordions (empty values use translated label, field labels and values respect language)
  const labelEmpty = getT(TRANSLATION_KEYS.LABEL_EMPTY, language, defaultLang);
  const schemaGroupedData = useMemo(() => {
    if (!groupConfig.length || !filteredEntities?.length || !schema) return null;
    const nodes = buildSchemaGrouped(filteredEntities, schema, groupConfig, 0, language, defaultLang, labelEmpty);
    return nodes.length > 0 ? nodes : null;
  }, [filteredEntities, schema, groupConfig, language, defaultLang, labelEmpty]);

  const kanbanGroupingField = useMemo(() => {
    if (!kanbanGroupingColumn) return null;
    return schema?.fields?.find(
      (f) =>
        f.id === kanbanGroupingColumn ||
        f.name === kanbanGroupingColumn ||
        (kanbanGroupingColumn === 'status' && f.role === 'status') ||
        (kanbanGroupingColumn === 'entityType' && f.role === 'entityType')
    ) ?? null;
  }, [schema?.fields, kanbanGroupingColumn]);

  const hasKanbanOptionSource = useMemo(() => {
    if (!kanbanGroupingColumn) return false;
    if (kanbanGroupingColumn === 'status' && Array.isArray(schema?.statusGroup) && schema.statusGroup.length > 0) return true;
    if (kanbanGroupingColumn === 'entityType' && Array.isArray(schema?.entityTypeGroup) && schema.entityTypeGroup.length > 0) return true;
    return Boolean(
      kanbanGroupingField?.options?.length ||
      kanbanGroupingField?.targetSchema ||
      kanbanGroupingField?.sourceUrl ||
      (kanbanGroupingField?.referenceSchema && kanbanGroupingField?.referenceRelationTypeId && kanbanGroupingField?.referenceEntityId)
    );
  }, [kanbanGroupingColumn, kanbanGroupingField, schema?.statusGroup, schema?.entityTypeGroup]);

  const kanbanColumns = useMemo<KanbanColumnMeta[]>(() => {
    if (!kanbanGroupingColumn || kanbanFieldOptions === null) return [];
    const dedup = new Map<string, KanbanColumnMeta>();
    const optionOrder = new Map<string, number>();

    if (kanbanFieldOptions.length > 0) {
      for (const [index, option] of kanbanFieldOptions.entries()) {
        const optionId = option.id ?? option.value;
        if (!optionId) continue;
        const id = String(optionId);
        optionOrder.set(id, index);
        dedup.set(id, {
          id,
          label: resolveDisplayLabel(option.label, language, defaultLang) || id,
          color: option.color,
          icon: option.icon,
        });
      }
    }
    if (dedup.size === 0 && !hasKanbanOptionSource) {
      for (const entity of kanbanEntities as any[]) {
        let rawValue: any;
        if (kanbanGroupingColumn === 'status') {
          rawValue = kanbanGroupingField ? entity?.[kanbanGroupingField.name] : entity?.status;
        } else if (kanbanGroupingColumn === 'entityType') {
          rawValue = kanbanGroupingField ? entity?.[kanbanGroupingField.name] : entity?.entityType;
        } else if (kanbanGroupingField) {
          rawValue = entity?.[kanbanGroupingField.name];
        } else {
          rawValue = entity?.[kanbanGroupingColumn];
        }

        const normalized = normalizeOptionArray(rawValue)[0];
        if (normalized?.id) {
          const id = String(normalized.id);
          if (!dedup.has(id)) {
            dedup.set(id, {
              id,
              label: resolveDisplayLabel(normalized.label, language, defaultLang) || id,
              color: normalized.color,
              icon: normalized.icon,
            });
          }
        } else if (typeof rawValue === 'string' || typeof rawValue === 'number') {
          const id = String(rawValue);
          if (!dedup.has(id)) {
            dedup.set(id, { id, label: id });
          }
        }
      }
    }

    return Array.from(dedup.values()).sort((a, b) => {
      const ai = optionOrder.get(a.id);
      const bi = optionOrder.get(b.id);
      if (ai != null && bi != null) return ai - bi;
      if (ai != null) return -1;
      if (bi != null) return 1;

      const aLabel = resolveDisplayLabel(a.label, language, defaultLang) || a.id;
      const bLabel = resolveDisplayLabel(b.label, language, defaultLang) || b.id;
      return aLabel.localeCompare(bLabel);
    });
  }, [kanbanGroupingColumn, kanbanGroupingField, kanbanFieldOptions, kanbanEntities, language, defaultLang, hasKanbanOptionSource]);

  const canRenderKanban = viewMode === 'kanban' && kanbanGroupingColumn && kanbanColumns.length > 0;
  const showKanbanGroupingMessage =
    viewMode === 'kanban' &&
    (!kanbanGroupingColumn || (Boolean(selectedGroupingColumn) && !isSelectedGroupingKanbanAllowed));
  const kanbanStorageKey = useMemo(
    () => (schema?.id && kanbanGroupingColumn ? `kanban-order:${schema.id}:${kanbanGroupingColumn}` : null),
    [schema?.id, kanbanGroupingColumn]
  );
  const [kanbanColumnOrder, setKanbanColumnOrder] = useState<string[]>([]);
  useEffect(() => {
    if (!kanbanStorageKey || typeof window === 'undefined') {
      setKanbanColumnOrder([]);
      return;
    }
    try {
      const raw = window.localStorage.getItem(kanbanStorageKey);
      const parsed = raw ? JSON.parse(raw) : [];
      setKanbanColumnOrder(Array.isArray(parsed) ? parsed.filter((x) => typeof x === 'string') : []);
    } catch {
      setKanbanColumnOrder([]);
    }
  }, [kanbanStorageKey]);

  const kanbanFieldName = kanbanGroupingField?.name ?? kanbanGroupingColumn ?? null;
  const kanbanAllowedColumnIds = useMemo(() => new Set(kanbanColumns.map((c) => c.id)), [kanbanColumns]);
  const getKanbanItemColumnId = useCallback((entity: any): string | null => {
    if (!kanbanGroupingColumn || !kanbanFieldName) return null;
    const rawValue = entity?.[kanbanFieldName] ?? entity?.[kanbanGroupingColumn];
    const normalized = normalizeOptionArray(rawValue)[0];
    if (normalized?.id) return String(normalized.id);
    if (typeof rawValue === 'string' || typeof rawValue === 'number') return String(rawValue);
    return null;
  }, [kanbanFieldName, kanbanGroupingColumn]);

  const handleKanbanCardMove = useCallback(async (entity: any, targetColumnId: string) => {
    if (!schema?.id || !kanbanFieldName) {
      throw new Error('Kanban move is not available.');
    }
    if (!kanbanAllowedColumnIds.has(targetColumnId)) {
      throw new Error('Invalid target column.');
    }

    const targetColumn = kanbanColumns.find((c) => c.id === targetColumnId);
    const nextValue = {
      id: targetColumnId,
      label: targetColumn?.label || targetColumnId,
      color: targetColumn?.color,
      icon: targetColumn?.icon,
    };

    const updateResponse = await apiRequest(`/api/data/${schema.id}/${String(entity.id)}`, {
      method: 'PATCH',
      body: {
        [kanbanFieldName]: nextValue,
      },
    });

    if (!updateResponse.success) {
      throw new Error(updateResponse.error || 'Failed to move card.');
    }
  }, [schema?.id, kanbanFieldName, kanbanAllowedColumnIds, kanbanColumns]);

  const handleKanbanColumnOrderChange = useCallback((orderedIds: string[]) => {
    setKanbanColumnOrder(orderedIds);
    if (!kanbanStorageKey || typeof window === 'undefined') return;
    try {
      window.localStorage.setItem(kanbanStorageKey, JSON.stringify(orderedIds));
    } catch {
      // Ignore localStorage write failures in private mode.
    }
  }, [kanbanStorageKey]);

  function flattenSchemaGroupKeys(nodes: SchemaGroupNode[]): string[] {
    const keys: string[] = [];
    for (const n of nodes) {
      keys.push(n.key);
      const isNested = n.children.length > 0 && typeof (n.children[0] as SchemaGroupNode).key === 'string';
      if (isNested) keys.push(...flattenSchemaGroupKeys(n.children as SchemaGroupNode[]));
    }
    return keys;
  }

  const allSchemaGroupKeys = useMemo(
    () => (schemaGroupedData ? flattenSchemaGroupKeys(schemaGroupedData) : []),
    [schemaGroupedData]
  );

  const [schemaGroupAccordionValues, setSchemaGroupAccordionValues] = useState<string[]>([]);
  const allSchemaGroupKeysJoined = useMemo(() => allSchemaGroupKeys.join(','), [allSchemaGroupKeys]);
  const lastSyncedGroupKeysRef = useRef<string>('');
  useEffect(() => {
    if (!schemaGroupedData || allSchemaGroupKeys.length === 0) {
      lastSyncedGroupKeysRef.current = '';
      setSchemaGroupAccordionValues((prev) => (prev.length === 0 ? prev : []));
      return;
    }
    if (allSchemaGroupKeysJoined === lastSyncedGroupKeysRef.current) return;
    lastSyncedGroupKeysRef.current = allSchemaGroupKeysJoined;
    setSchemaGroupAccordionValues([...allSchemaGroupKeys]);
  // Only sync when group structure actually changes (allSchemaGroupKeysJoined); avoid re-running when allSchemaGroupKeys is new ref
  }, [schemaGroupedData, allSchemaGroupKeysJoined]);

  const expandAllSchemaGroup = useCallback(() => {
    setSchemaGroupAccordionValues(allSchemaGroupKeys);
  }, [allSchemaGroupKeys]);

  const collapseAllSchemaGroup = useCallback(() => {
    setSchemaGroupAccordionValues([]);
  }, []);

  const createFromVersionLabel = getT(
    processFlowTranslationKeys.PROCESS_FLOW_CREATE_FROM_VERSION_LIST_ACTION,
    language,
    defaultLang,
  );

  // Memoize Details toggle so Radix Switch refs stay stable when groupConfig/sortConfig change (avoids "Maximum update depth" loop)
  const metadataToggleCustomActions = useMemo(
    () => (
      <div className="flex items-center gap-2">
        {schema?.id === 'process' ? (
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="h-9 rounded-full"
            asChild
            title={createFromVersionLabel}
          >
            <Link href="/builder/flow/create-from-version">
              <GitBranchPlus className="me-1.5 h-4 w-4" />
              {createFromVersionLabel}
            </Link>
          </Button>
        ) : null}
        <div className="px-1 sm:px-2" title={labelDetails}>
          <Switch
            compact
            config={{
              name: 'metadata-toggle',
              label: labelDetails,
            }}
            checked={showMetadataColumns}
            onChange={setShowMetadataColumns}
          />
        </div>
      </div>
    ),
    [showMetadataColumns, labelDetails, schema?.id, createFromVersionLabel]
  );

  useEffect(() => {
    if (pathname?.includes('/analytics')) {
      setIsAnalyticsNavigating(false);
    }
  }, [pathname]);

  const analyticsSearchTrailing = useMemo(() => {
    if (pathname?.includes('/analytics') || !schema?.id) return null;
    const analyticsHref = `/page/${schema.id}/analytics#overview`;
    return (
      <Button
        asChild
        variant="outline"
        size="sm"
        className={cn(
          'group h-8 w-8 shrink-0 rounded-full p-0 sm:h-9 sm:w-9 md:h-10 md:w-auto md:gap-2 md:px-4',
          'border-violet-200/70 bg-gradient-to-br from-violet-50/95 via-white to-orange-50/70 text-violet-700',
          'shadow-[0_1px_0_rgba(15,23,42,0.04),0_8px_18px_-14px_rgba(124,58,237,0.35)]',
          'backdrop-blur-[2px]',
          'transition-[border-color,background-color,box-shadow,color] duration-300 ease-[cubic-bezier(0.16,1,0.3,1)]',
          'hover:border-violet-300/80 hover:from-violet-100 hover:via-fuchsia-50/80 hover:to-orange-50 hover:text-violet-800',
          'hover:shadow-[0_1px_0_rgba(15,23,42,0.04),0_12px_22px_-14px_rgba(124,58,237,0.45)]',
          'dark:border-white/12 dark:from-violet-500/25 dark:via-[#1a1a1d] dark:to-orange-400/15 dark:text-violet-100 dark:shadow-none',
          'dark:hover:border-white/18 dark:hover:from-violet-500/35 dark:hover:to-orange-400/20 dark:hover:text-orange-100',
          isAnalyticsNavigating && 'pointer-events-none opacity-80',
        )}
      >
        <Link
          href={analyticsHref}
          prefetch={false}
          aria-busy={isAnalyticsNavigating || undefined}
          aria-label={labelAnalytics}
          title={labelAnalytics}
          onClick={(event) => {
            // Keep middle-click / modified clicks as native new-tab navigation.
            if (
              event.defaultPrevented ||
              event.button !== 0 ||
              event.metaKey ||
              event.ctrlKey ||
              event.shiftKey ||
              event.altKey
            ) {
              return;
            }
            setIsAnalyticsNavigating(true);
          }}
        >
          {isAnalyticsNavigating ? (
            <Loader2 className="h-4 w-4 shrink-0 animate-spin" aria-hidden />
          ) : (
            <BarChart3 className="h-4 w-4 shrink-0 opacity-90" aria-hidden />
          )}
          <span className="hidden md:inline text-xs font-semibold tracking-tight">
            {labelAnalytics}
          </span>
        </Link>
      </Button>
    );
  }, [isAnalyticsNavigating, labelAnalytics, pathname, schema?.id]);

  // Calculate default values for accordion (all expanded initially)
  const accordionDefaultValues = useMemo(() => {
    if (!groupedEntities) return [];
    
    const values: string[] = [];
    // Add all company IDs
    Object.keys(groupedEntities.grouped).forEach(companyId => {
      values.push(companyId);
    });
    // Add "ungrouped" if there are ungrouped entities
    if (groupedEntities.ungrouped.length > 0) {
      values.push('ungrouped');
    }
    return values;
  }, [groupedEntities]);
  
  // Get company info by ID (company.name may be string or localized e.g. [{ en }, { fa }])
  const getCompanyInfo = useCallback((companyId: string) => {
    const company = companies.find((c: any) => c.id === companyId);
    if (!company) return null;

    const resolveTitle = (raw: unknown): string =>
      typeof raw === 'string' ? raw : resolveLocalizedField(raw as Parameters<typeof resolveLocalizedField>[0], language, 'en');

    if (companySchema) {
      const imageUrl = getSingleValueByRole(companySchema, company, 'image') || company.logo;
      const rawTitle = getSingleValueByRole(companySchema, company, 'title') || company.name;
      const title = resolveTitle(rawTitle);
      return { imageUrl, title, company };
    }

    const title = resolveTitle(company.name);
    return { imageUrl: company.logo, title, company };
  }, [companies, companySchema, language]);

  const getStatusColor = useCallback((status: string) => {
    switch (status) {
      case 'ACTIVE': return 'success';
      case 'INACTIVE': return 'danger';
      case 'PENDING': return 'warning';
      default: return 'default';
    }
  }, []);

  const getStatusIcon = useCallback((status: string) => {
    switch (status) {
      case 'ACTIVE': return <CheckCircle className="h-4 w-4" />;
      case 'INACTIVE': return <AlertCircle className="h-4 w-4" />;
      case 'PENDING': return <Clock className="h-4 w-4" />;
      default: return <Clock className="h-4 w-4" />;
    }
  }, []);

  const getRatingStars = useCallback((rating: number) => {
    return Array.from({ length: 5 }, (_, i) => (
      <Star
        key={i}
        className={`h-4 w-4 ${
          i < Math.floor(rating) ? 'text-yellow-400 fill-current' : 'text-slate-300'
        }`}
      />
    ));
  }, []);

  // Check if "All Companies" is selected (id === -1), which means we can't create new records
  // Skip this check if schema is not company-based
  const canCreateRecords = schema?.isNotCompanyBased || (selectedCompany && selectedCompany.id !== -1);

  const handleOpenListBulkAi = useCallback(() => {
    if (!schema?.id || schema.allowFillWithAi !== true) return;
    if (!canCreateByRole || !canCreateRecords) return;
    setIsListBulkAiOpen(true);
  }, [schema?.id, schema?.allowFillWithAi, canCreateByRole, canCreateRecords]);

  const handleListBulkAiItemsCreated = useCallback(
    async (createdEntities: Record<string, any>[]) => {
      setIsListBulkAiOpen(false);
      const entities = createdEntities.filter((e) => e?.id != null);
      if (viewMode === 'hierarchy' && entities.length > 0) {
        applyHierarchyMutation({
          type: 'upsert',
          entities,
          expandParentId: entities.map((e) => getParentIdFromEntity(e)).find(Boolean) ?? undefined,
        });
        return;
      }
      setCurrentPage(1);
      const filters = buildFilters();
      await fetchEntities(filters || undefined, {
        disableCache: true,
        page: 1,
        limit: pageSize,
        sortArray: sortConfig,
        ...relationCalcFetchExtras,
      });
    },
    [
      viewMode,
      applyHierarchyMutation,
      buildFilters,
      fetchEntities,
      pageSize,
      sortConfig,
      relationCalcFetchExtras,
    ],
  );

  useSetLayoutProps({
    title: pluralName,
    subtitle: schemaDescription,
    icon: schema.icon,
    showEndLine: false,
    editSchemaPath: schema.id ? `/builder/schemas/${schema.id}` : undefined,
    // Same tight shell padding as table for every list view mode.
    hidePadding: true,
    // List/grid/hierarchy grow + scroll with the page; table/kanban keep a locked pane.
    growMainContent: viewMode !== 'table' && viewMode !== 'kanban',
    fullPageScrollOnMobile: false,
  });

  const isTableFillLayout = viewMode === 'table';
  const isKanbanFillLayout = viewMode === 'kanban';
  const isBoardFillLayout = isTableFillLayout || isKanbanFillLayout;
  /** Grouped accordions need the list pane to scroll; flat table owns its own split-scroll. */
  const isGroupedListLayout = Boolean(schemaGroupedData) || Boolean(groupedEntities);

  if (!isLoading && isSchemaAccessDenied(errorStatusCode, error)) {
    const accessCheck = buildSchemaAccessDeniedCheck({
      schemaId: schema.id,
      message: error,
      reason: errorReason,
    });
    return (
      <AccessDenied
        title="Access Denied"
        description={accessCheck.reason}
        helperText="If you believe you should have access, please contact your system administrator."
        showGoBackButton={true}
        showHomeButton={true}
        homeHref="/apps"
        onRefresh={handleManualRefresh}
        refreshing={listRefreshLoading || isManualRefresh}
        accessCheck={accessCheck}
      />
    );
  }

  return (
    <>
      {/* Individual entity loading indicator */}
      <div 
        id="entity-loading-indicator" 
        className="fixed top-4 right-4 bg-blue-500 text-white px-4 py-2 rounded-md shadow-md z-50"
        style={{ display: 'none' }}
      >
        Loading {entityName.toLowerCase()} data...
      </div>
      <motion.div
        className={cn(
          // Match table-mode inset for card/list/hierarchy (main shell stays p-0).
          'p-2 pt-1.5 max-sm:px-1.5 max-sm:pt-1 md:p-3 lg:p-3',
          // Keep width stable with DynamicPageSkeleton / main-content scrollport.
          '[scrollbar-gutter:stable]',
          isTableFillLayout
            ? // Filters stay put; table owns vertical + top X scroll (task-inbox style).
              'flex h-full min-h-0 flex-1 flex-col gap-1.5 overflow-x-clip overflow-hidden max-sm:gap-1 md:gap-2.5 pb-0'
            : isKanbanFillLayout
              ? 'flex h-full min-h-0 flex-1 flex-col gap-1.5 overflow-x-clip overflow-y-auto max-sm:gap-1 md:gap-2.5 pb-0'
              : 'space-y-2 max-sm:space-y-1.5 md:space-y-3',
        )}
      >
        {listCustomButtons.length > 0 ? (
          <motion.div
            className="flex flex-row flex-wrap gap-2"
          >
            {listCustomButtons.map((action) => {
              const handleCustomAction = () => {
                if (action.action === 'goToUrl' && action.targetUrl) {
                  router.push(action.targetUrl);
                } else if (action.action === 'openUrl' && action.targetUrl) {
                  window.open(action.targetUrl, '_blank', 'noopener,noreferrer');
                } else if (action.action === 'openFormDialog' && action.targetSchema) {
                  // Handle form dialog opening - could be implemented later
                  loggingCustom(LogType.CLIENT_LOG, 'log', `Open form dialog for schema: ${action.targetSchema}`);
                }
              };

              // Map QuickAction variants to Button variants (Button: 'default' | 'destructive' | 'outline' | 'secondary' | 'ghost' | 'link' | 'gradient')
              const buttonVariant = (() => {
                const variant = action.variant;
                if (variant === 'destructive') {
                  return 'destructive' as const;
                }
                if (variant === 'outline' || variant === 'default' || variant === 'secondary' ||
                    variant === 'ghost' || variant === 'link' || variant === 'gradient') {
                  return variant;
                }
                return 'outline' as const;
              })();

              const label = resolveDisplayLabel(action.label, language, defaultLang);
              const iconName = resolveRtlDirectionalIconName(
                action.icon,
                isRTL(language),
              );

              return (
                <Button
                  key={action.id}
                  variant={buttonVariant}
                  size="sm"
                  onClick={handleCustomAction}
                  className="whitespace-nowrap"
                >
                  {iconName && (
                    <IconRenderer iconName={iconName} className="h-4 w-4 me-2" />
                  )}
                  {label}
                </Button>
              );
            })}
          </motion.div>
        ) : null}

        <div className={cn('space-y-1.5 max-sm:space-y-1 md:space-y-2', isTableFillLayout && 'shrink-0')}>
        {/* Search and Filters */}
        <DynamicFilterPane
          searchTerm={searchTermLocal}
          onSearchChange={setSearchTermLocal}
          searchTrailing={analyticsSearchTrailing}
          viewMode={viewMode}
          onViewModeChange={handleViewModeChange}
          onAddNew={handleOpenCreateModal}
          onRefresh={handleManualRefresh}
          isRefreshing={listRefreshLoading || isManualRefresh}
          addButtonText={`${labelAdd} ${singularName}`}
          onExpandAllHierarchy={() => void hierarchyIslandRef.current?.expandAll()}
          onCollapseAllHierarchy={() => hierarchyIslandRef.current?.collapseAll()}
          showHierarchy={availableViewModes.includes('hierarchy')}
          showOnlyViews={availableViewModes}
          showGroupExpandCollapse={!!schemaGroupedData}
          onExpandAllGroups={expandAllSchemaGroup}
          onCollapseAllGroups={collapseAllSchemaGroup}
          sortConfig={sortConfig}
          onSortChange={handleSortChange}
          groupConfig={groupConfig}
          onGroupChange={handleGroupChange}
          filterConfig={filterConfig}
          onFilterChange={handleFilterConfigChange}
          pageSize={pageSize}
          onPageSizeChange={handlePageSizeChange}
          companyIds={listQueryYamlCompanyIds}
          schema={schema}
          excludedFieldIds={repeatingSectionFieldIds}
          customActions={metadataToggleCustomActions}
          hasListRelationCalculations={Boolean(schema?.listRelationCalculations?.length)}
          relationCalculationsHidden={relationCalculationsHidden}
          onRelationCalculationsHiddenChange={
            schema?.listRelationCalculations?.length ? handleRelationCalculationsHiddenChange : undefined
          }
          relationCalculationSortOptions={relationCalculationSortOptions}
          showAddButton={canCreateByRole}
          addButtonDisabled={!canCreateRecords}
          addButtonLoading={hierarchyDialogState.createModalOpen}
          addButtonTooltip={
            canCreateRecords
              ? undefined
              : toastSelectCompanyToCreateDescription
          }
          showBulkAiButton={
            schema?.allowFillWithAi === true &&
            canCreateByRole &&
            Boolean(canCreateRecords)
          }
          onBulkAiAdd={handleOpenListBulkAi}
          bulkAiButtonText={getT(TRANSLATION_KEYS.BUTTON_FILL_WITH_AI, language, defaultLang)}
        />
        {statusGroupEnabled && statusTabOptions.length > 0 ? (
          <StatusFilterTabs
            options={statusTabOptions}
            value={activeStatusTabId}
            onChange={handleStatusTabChange}
          />
        ) : null}

        {/* Pagination - always show the control row */}
        <div className="mb-2 border-b border-violet-200/40 dark:border-white/10">
          <DynamicPagination
            currentPage={currentPage}
            totalPages={
              isLazyHierarchyView
                ? 1
                : paginationMeta?.totalPages || 1
            }
            totalItems={
              isLazyHierarchyView
                ? listItemsForEmptyAndCount.length
                : paginationMeta?.totalItems || filteredEntities.length
            }
            pageSize={pageSize}
            pageSizeOptions={[10, 25, 50, 100, 200, 500]}
            showPageSizeSelector={true}
            isLoading={isLoading}
            onPageChange={handlePageChange}
            onPageSizeChange={handlePageSizeChange}
            beforeExportActions={
              viewMode === 'table' && allowInlineTableEdit && !inlineEditing.isEditMode ? (
                <Button type="button" variant="outline" size="sm" onClick={inlineEditing.startEditMode}>
                  {getT(TRANSLATION_KEYS.BUTTON_EDIT, language, defaultLang)}
                </Button>
              ) : undefined
            }
            exportConfig={{
              dataset: isLazyHierarchyView
                ? hierarchyExportDataset ?? { nodes: [], edges: [] }
                : filteredEntities,
              fileName: schema?.id || pluralName || 'entity-export',
              // Hierarchy: forest API. Flat list: side-fetch all matching pages (not UI pageSize).
              resolveDataset: isLazyHierarchyView
                ? resolveHierarchyExportDataset
                : resolveFlatListExportDataset,
            }}
          />
        </div>

        {viewMode === 'table' && allowInlineTableEdit && (
          <>
            {inlineEditing.isEditMode ? (
              <TableInlineEditor
                changedCount={inlineEditing.editedDataIds.length}
                isSaving={inlineEditing.isSaving}
                cancelLabel={getT(TRANSLATION_KEYS.BUTTON_CANCEL, language, defaultLang)}
                resetLabel={getT(TRANSLATION_KEYS.BUTTON_RESET, language, defaultLang)}
                saveLabel={getT(TRANSLATION_KEYS.BUTTON_SAVE, language, defaultLang)}
                onCancel={() => {
                  if (inlineEditing.editedDataIds.length === 0) {
                    inlineEditing.resetAndExit();
                    return;
                  }
                  setInlineCancelConfirmOpen(true);
                }}
                onReset={() => {
                  if (inlineEditing.editedDataIds.length === 0) return;
                  setInlineResetConfirmOpen(true);
                }}
                onSave={async () => {
                  const result = await inlineEditing.saveChangedRows();
                  if (result.success) {
                    toast.success(getT(TRANSLATION_KEYS.TOAST_CHANGES_SAVED, language, defaultLang));
                    inlineEditing.setIsEditMode(false);
                  } else if (result.validationErrors) {
                    toast.error('Please fix validation errors before saving.');
                  } else {
                    toast.error('Failed to save inline edits.');
                  }
                }}
              />
            ) : null}
          </>
        )}
        </div>

        {/* Entities List — flat table fills + owns scroll; grouped table scrolls this pane. */}
        <div
          className={cn(
            isBoardFillLayout && 'min-w-0',
            isTableFillLayout &&
              (isGroupedListLayout
                ? 'min-h-0 min-w-0 flex-1 overflow-y-auto pb-2 [scrollbar-gutter:stable]'
                : 'flex min-h-0 min-w-0 flex-1 flex-col'),
          )}
        >
        <NewItemHighlightProvider isNewlyAdded={isNewlyAdded}>
        {schemaGroupedData ? (
          // Prefer field grouping over hierarchy when the user applied groupConfig.
          <Accordion type="multiple" value={schemaGroupAccordionValues} onValueChange={setSchemaGroupAccordionValues} className="w-full space-y-4">
            {schemaGroupedData.map((node) => (
              <SchemaGroupAccordionNode
                key={node.key}
                node={node}
                schema={schema}
                accordionValue={schemaGroupAccordionValues}
                onAccordionValueChange={setSchemaGroupAccordionValues}
                asFormSchema={asFormSchema}
                viewMode={viewMode}
                tableConfig={tableConfig}
                tableColumns={tableColumns}
                isLoading={isLoading}
                isEditLoading={isEditLoading}
                onTableRowClick={handleTableRowClick}
                highlightQuery={debouncedSearchTerm}
                onView={handleViewEntity}
                onViewDetail={handleViewDetailPage}
                onEdit={handleEditEntity}
                onDelete={handleDeleteWithConfirmation}
                onDiscussions={hierarchyHandlers.onDiscussions}
                onAuditTrail={hierarchyHandlers.onAuditTrail}
                onOpenGraphAnalysis={handleOpenGraphAnalysis}
                onOpenWhiteboards={handleOpenWhiteboards}
                showUserDetails={showMetadataColumns}
                labelItem={getT(TRANSLATION_KEYS.LABEL_ITEM, language, defaultLang)}
                labelItems={getT(TRANSLATION_KEYS.LABEL_ITEMS, language, defaultLang)}
                inlineEditor={inlineEditorConfig}
                mapRowsForInlineEditing={getInlineMergedRows}
                relationTargetSchemasById={relationTargetSchemasById}
              />
            ))}
          </Accordion>
        ) : viewMode === 'hierarchy' ? (
          <HierarchyViewIsland
            ref={hierarchyIslandRef}
            schema={schema}
            companyIds={hierarchyCompanyIds}
            searchTerm={debouncedSearchTerm}
            sortConfig={sortConfig}
            fallbackItems={filteredEntities}
            fallbackLoading={isLoading}
            showUserDetails={showMetadataColumns}
            relationTargetSchemasById={relationTargetSchemasById}
            onAddChild={(e) => handleOpenCreateModal(e)}
            onAddChildWithAi={hierarchyHandlers.onAddChildWithAi}
            onEdit={handleEditEntity}
            onDelete={handleDeleteWithConfirmation}
            onChangeParent={handleChangeParent}
            onView={(entity) => {
              const canonicalEntity = (hierarchyIslandItems.length
                ? hierarchyIslandItems
                : filteredEntities
              ).find((item: any) => String(item?.id) === String(entity?.id));
              handleViewEntity(canonicalEntity ?? entity);
            }}
            onViewDetail={handleViewDetailPage}
            onDiscussions={hierarchyHandlers.onDiscussions}
            onAuditTrail={hierarchyHandlers.onAuditTrail}
            isEditLoading={isEditLoading}
            onItemsChange={setHierarchyIslandItems}
            onLoadingChange={setHierarchyIslandLoading}
            onHandleChange={handleHierarchyIslandHandleChange}
            onReady={flushPendingHierarchyMutations}
          />
        ) : viewMode === 'kanban' && showKanbanGroupingMessage ? (
          <EmptyState
            icon={<IconRenderer iconName="Columns3" className="h-12 w-12 text-slate-400" />}
            title={getT(TRANSLATION_KEYS.TITLE_GROUP_BY, language, defaultLang)}
            description={getT(TRANSLATION_KEYS.MESSAGE_SELECT_COLUMNS_FROM_LEFT_GROUP, language, defaultLang)}
          />
        ) : viewMode === 'kanban' && !canRenderKanban && !isKanbanColumnsLoading ? (
          <EmptyState
            icon={<IconRenderer iconName="Columns3" className="h-12 w-12 text-slate-400" />}
            title={getT(TRANSLATION_KEYS.LABEL_EMPTY, language, defaultLang)}
            description={getT(TRANSLATION_KEYS.MESSAGE_SELECT_COLUMNS_FROM_LEFT_GROUP, language, defaultLang)}
          />
        ) : viewMode === 'kanban' ? (
          <div className="flex min-h-0 flex-1 flex-col" dir={isRTL(language) ? 'rtl' : 'ltr'}>
            {isLoading || isKanbanColumnsLoading ? (
              <div className="flex h-full w-full items-stretch gap-3 overflow-x-auto pb-0 sm:gap-3.5">
                {(kanbanColumns.length > 0 ? kanbanColumns : [1, 2, 3, 4]).map((col, idx) => (
                  <div
                    key={typeof col === 'number' ? col : col.id || idx}
                    className="flex h-full min-w-[260px] flex-1 basis-0 flex-col rounded-[1.75rem] border border-slate-300/80 bg-slate-100/90 p-3 dark:border-white/[0.1] dark:bg-[#1a1a1d]"
                  >
                    <div className="mb-3 flex items-center justify-between">
                      <Skeleton className="h-5 w-36 rounded-md" />
                      <Skeleton className="h-6 w-16 rounded-full" />
                    </div>
                    <div className="space-y-2">
                      <Skeleton className="h-28 w-full rounded-xl" />
                      <Skeleton className="h-24 w-full rounded-xl" />
                      <Skeleton className="h-20 w-full rounded-xl" />
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <KanbanWrapper
                columns={kanbanColumns}
                items={kanbanEntities}
                getItemColumnId={getKanbanItemColumnId}
                onCardMove={handleKanbanCardMove}
                onCardMoveError={() => {
                  toast.error(kanbanMoveErrorLabel);
                }}
                onColumnOrderChange={handleKanbanColumnOrderChange}
                allowColumnReorder={false}
                initialColumnOrder={kanbanColumnOrder}
                cardHandleLabel={kanbanCardHandleLabel}
                columnHandleLabel={kanbanColumnHandleLabel}
                emptyColumnLabel={getT(TRANSLATION_KEYS.LABEL_EMPTY, language, defaultLang)}
                renderCard={(entity: any, index: number) => (
                  <DynamicCardRenderer
                    schema={asFormSchema(schema)}
                    data={entity}
                    index={index}
                    viewMode="list"
                    cardVariant="kanban"
                    maxBadges={2}
                    maxMetrics={3}
                    onView={handleViewEntity}
                    onViewDetail={handleViewDetailPage}
                    onEdit={(e) => {
                      if (!isEditLoading[e.id]) {
                        void handleEditEntity(e);
                      }
                    }}
                    onEditAdmin={
                      processFlowListEnabled && processFlowAdminEnabled
                        ? handleEditEntityAdmin
                        : undefined
                    }
                    onDelete={canDeleteByRole ? handleDeleteWithConfirmation : undefined}
                    onDiscussions={hierarchyHandlers.onDiscussions}
                    onAuditTrail={hierarchyHandlers.onAuditTrail}
                    onOpenGraphAnalysis={handleOpenGraphAnalysis}
                    onOpenWhiteboards={handleOpenWhiteboards}
                    className={isEditLoading[entity.id] ? "opacity-70" : ""}
                    highlightQuery={debouncedSearchTerm}
                    showUserDetails={false}
                    relationTargetSchemasById={relationTargetSchemasById}
                  />
                )}
              />
            )}
          </div>
        ) : viewMode === 'quadrant' ? (
          <div className="flex w-full min-w-0 flex-col">
            {isLoading ? (
              <div className="space-y-4">
                <Skeleton className="h-10 w-full max-w-xl rounded-xl" />
                <Skeleton className="mx-auto aspect-square w-full max-w-md rounded-2xl" />
              </div>
            ) : (
              <QuadrantSchemaView
                schema={asFormSchema(schema)}
                entities={filteredEntities as Array<Record<string, unknown>>}
                canEdit={hasSchemaEditPermission}
                showFilter={false}
                onSaved={async () => {
                  await handleManualRefresh();
                }}
                onViewEntity={handleViewEntity}
                onEditEntity={handleEditEntity}
                onEditEntityAdmin={
                  processFlowListEnabled && processFlowAdminEnabled
                    ? handleEditEntityAdmin
                    : undefined
                }
                onDeleteEntity={canDeleteByRole ? handleDeleteWithConfirmation : undefined}
                onDiscussions={hierarchyHandlers.onDiscussions}
                onAuditTrail={hierarchyHandlers.onAuditTrail}
                onOpenGraphAnalysis={handleOpenGraphAnalysis}
                onOpenWhiteboards={handleOpenWhiteboards}
                currentUserId={sharedSchemaCurrentUserId}
                bypassCreatorOwnership={sharedSchemaBypassCreatorOwnership}
                matrixProps={{
                  title: pluralName,
                  hideRoster: true,
                  compact: false,
                  allowMaximize: true,
                  className: 'max-w-none',
                }}
              />
            )}
          </div>
        ) : groupedEntities ? (
          // Grouped view with accordion (by company)
          <Accordion type="multiple" defaultValue={accordionDefaultValues} className="w-full space-y-4">
            {/* Groups by Company */}
            {Object.entries(groupedEntities.grouped).map(([companyId, companyEntities]) => {
              const companyInfo = getCompanyInfo(companyId);
              return (
                <AccordionItem key={companyId} value={companyId} className={SCHEMA_GROUP_ROOT_ITEM_CLASS}>
                  <AccordionTrigger className={SCHEMA_GROUP_ROOT_TRIGGER_CLASS}>
                    <div className="flex min-w-0 flex-1 items-center gap-2 pe-2">
                      {isLoadingCompanies ? (
                        <Skeleton className="h-10 w-10 shrink-0 rounded-xl" />
                      ) : (
                        <ImageText
                          config={{} as any}
                          value={{
                            imageUrl: companyInfo?.imageUrl,
                            text: companyInfo?.title || `Company ${companyId}`
                          }}
                          imageUrl={companyInfo?.imageUrl}
                          text={companyInfo?.title || `Company ${companyId}`}
                          imageSize="lg"
                        />
                      )}
                      <span className="ms-auto shrink-0 rounded-md bg-white/90 px-1.5 py-0.5 text-[11px] tabular-nums text-slate-600 shadow-sm dark:bg-white/10 dark:text-slate-300 dark:shadow-none">
                        {companyEntities.length}{' '}
                        {companyEntities.length === 1
                          ? getT(TRANSLATION_KEYS.LABEL_ITEM, language, defaultLang)
                          : getT(TRANSLATION_KEYS.LABEL_ITEMS, language, defaultLang)}
                      </span>
                    </div>
                  </AccordionTrigger>
                  <AccordionContent className="pb-0 pt-0">
                  <div className={SCHEMA_GROUP_CONTENT_PAD_CLASS}>
                  {viewMode === 'table' ? (
                    <div className={SCHEMA_GROUP_TABLE_HOST_CLASS}>
                      <TableWrapper
                        tableConfig={{
                          ...tableConfig,
                          id: `table-${schema.id}-${companyId}`,
                          data: getInlineMergedRows(companyEntities),
                        }}
                          columns={tableColumns}
                          data={getInlineMergedRows(companyEntities)}
                          showCards={false}
                          disableAnimation={false}
                          index={0}
                          isLoading={isLoading}
                          onRowClick={handleTableRowClick}
                          highlightQuery={debouncedSearchTerm}
                          schema={schema}
                          inlineEditor={inlineEditorConfig}
                        />
                      </div>
                    ) : (
                      <div className={cn(
                        SCHEMA_GROUP_CARDS_STACK_CLASS,
                        viewMode === 'grid'
                          ? 'grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4 md:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4'
                          : 'space-y-3 sm:space-y-4',
                      )}>
                        {companyEntities.map((entity: any, index: number) => {
                        const entityKey = String(entity?.id ?? entity?.code ?? `${companyId}-${index}`);
                        return (
                        <div key={entityKey} className="relative min-w-0">
                          {isEditLoading[entity.id] && (
                            <div className="absolute inset-0 bg-white/70 dark:bg-slate-800/30 flex items-center justify-center z-10 rounded-lg">
                              <div className="flex flex-col items-center space-y-2">
                                <Spinner size="lg" variant="primary" />
                                <span className="text-sm font-medium text-violet-600">Loading...</span>
                              </div>
                            </div>
                          )}
                          <DynamicCardRenderer
                            key={entityKey}
                            schema={asFormSchema(schema)}
                            data={entity}
                            index={index}
                            viewMode={viewMode}
                            maxBadges={3}
                            maxMetrics={5}
                            onView={handleViewEntity}
                            onViewDetail={handleViewDetailPage}
                            onEdit={(e) => {
                              if (!isEditLoading[e.id]) {
                                void handleEditEntity(e);
                              }
                            }}
                            onEditAdmin={
                              processFlowListEnabled && processFlowAdminEnabled
                                ? handleEditEntityAdmin
                                : undefined
                            }
                            onDelete={canDeleteByRole ? handleDeleteWithConfirmation : undefined}
                            onDiscussions={hierarchyHandlers.onDiscussions}
                            onAuditTrail={hierarchyHandlers.onAuditTrail}
                            onOpenGraphAnalysis={handleOpenGraphAnalysis}
                            onOpenWhiteboards={handleOpenWhiteboards}
                            className={isEditLoading[entity.id] ? "opacity-70" : ""}
                            highlightQuery={debouncedSearchTerm}
                            showUserDetails={showMetadataColumns}
                            relationTargetSchemasById={relationTargetSchemasById}
                          />
                        </div>
                      )})}
                      </div>
                    )}
                  </div>
                  </AccordionContent>
                </AccordionItem>
              );
            })}
            
            {/* Ungrouped entities */}
            {groupedEntities.ungrouped.length > 0 && (
              <AccordionItem value="ungrouped" className={SCHEMA_GROUP_ROOT_ITEM_CLASS}>
                <AccordionTrigger className={SCHEMA_GROUP_ROOT_TRIGGER_CLASS}>
                  <div className="flex min-w-0 flex-1 items-center gap-2 pe-2">
                    <span className="font-pitch-display text-sm font-medium text-slate-900 dark:text-slate-100">Ungrouped</span>
                    <span className="ms-auto shrink-0 rounded-md bg-white/90 px-1.5 py-0.5 text-[11px] tabular-nums text-slate-600 shadow-sm dark:bg-white/10 dark:text-slate-300 dark:shadow-none">
                      {groupedEntities.ungrouped.length}{' '}
                      {groupedEntities.ungrouped.length === 1
                        ? getT(TRANSLATION_KEYS.LABEL_ITEM, language, defaultLang)
                        : getT(TRANSLATION_KEYS.LABEL_ITEMS, language, defaultLang)}
                    </span>
                  </div>
                </AccordionTrigger>
                <AccordionContent className="pb-0 pt-0">
                  <div className={SCHEMA_GROUP_CONTENT_PAD_CLASS}>
                  {viewMode === 'table' ? (
                    <div className={SCHEMA_GROUP_TABLE_HOST_CLASS}>
                      <TableWrapper
                        tableConfig={{
                          ...tableConfig,
                          id: `table-${schema.id}-ungrouped`,
                          data: getInlineMergedRows(groupedEntities.ungrouped),
                        }}
                        columns={tableColumns}
                        data={getInlineMergedRows(groupedEntities.ungrouped)}
                        showCards={false}
                        disableAnimation={false}
                        index={0}
                        isLoading={isLoading}
                        onRowClick={handleTableRowClick}
                        highlightQuery={debouncedSearchTerm}
                        schema={schema}
                        inlineEditor={inlineEditorConfig}
                      />
                    </div>
                  ) : (
                    <div className={cn(
                      SCHEMA_GROUP_CARDS_STACK_CLASS,
                      viewMode === 'grid'
                        ? 'grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4 md:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4'
                        : 'space-y-3 sm:space-y-4',
                    )}>
                      {groupedEntities.ungrouped.map((entity: any, index: number) => {
                      const entityKey = String(entity?.id ?? entity?.code ?? `ungrouped-${index}`);
                      return (
                      <div key={entityKey} className="relative min-w-0">
                        {isEditLoading[entity.id] && (
                          <div className="absolute inset-0 bg-white/70 dark:bg-slate-900/60 flex items-center justify-center z-10 rounded-lg">
                            <div className="flex flex-col items-center space-y-2">
                              <Spinner size="lg" variant="primary" />
                              <span className="text-sm font-medium text-violet-600">Loading...</span>
                            </div>
                          </div>
                        )}
                        <DynamicCardRenderer
                          key={entityKey}
                          schema={asFormSchema(schema)}
                          data={entity}
                          index={index}
                          viewMode={viewMode}
                          maxBadges={3}
                          maxMetrics={5}
                          onView={handleViewEntity}
                          onViewDetail={handleViewDetailPage}
                          onEdit={(e) => {
                            if (!isEditLoading[e.id]) {
                              void handleEditEntity(e);
                            }
                          }}
                          onEditAdmin={
                            processFlowListEnabled && processFlowAdminEnabled
                              ? handleEditEntityAdmin
                              : undefined
                          }
                          onDelete={canDeleteByRole ? handleDeleteWithConfirmation : undefined}
                          onDiscussions={hierarchyHandlers.onDiscussions}
                          onAuditTrail={hierarchyHandlers.onAuditTrail}
                          onOpenGraphAnalysis={handleOpenGraphAnalysis}
                          onOpenWhiteboards={handleOpenWhiteboards}
                          className={isEditLoading[entity.id] ? "opacity-70" : ""}
                          highlightQuery={debouncedSearchTerm}
                          showUserDetails={showMetadataColumns}
                          relationTargetSchemasById={relationTargetSchemasById}
                        />
                      </div>
                    )})}
                    </div>
                  )}
                  </div>
                </AccordionContent>
              </AccordionItem>
            )}
          </Accordion>
        ) : viewMode === 'table' ? (
          // Table view — capped split-scroll shell (task-inbox style): sticky header + top X-scroll.
          // Hierarchical schemas use lazy roots (same as hierarchy / hr-competencies).
          // When empty, skip this shell so the EmptyState below can occupy and center in the fill area.
          listItemsForEmptyAndCount.length === 0 && !listRefreshLoading ? null : (
          <div className="flex h-full min-h-0 w-full min-w-0 flex-1 flex-col">
            {schema?.allowHierarchicalParent === true ? (
              <HierarchicalTableIsland
                ref={hierarchyIslandRef}
                schema={schema}
                companyIds={hierarchyCompanyIds}
                searchTerm={debouncedSearchTerm}
                sortConfig={sortConfig}
                fallbackItems={filteredEntities}
                fallbackLoading={isLoading}
                tableConfig={tableConfig}
                columns={tableColumns}
                mapRowsForInlineEditing={getInlineMergedRows}
                inlineEditor={inlineEditorConfig}
                onRowClick={handleTableRowClick}
                highlightQuery={debouncedSearchTerm}
                onItemsChange={setHierarchyIslandItems}
                onLoadingChange={setHierarchyIslandLoading}
                onHandleChange={handleHierarchyIslandHandleChange}
                onReady={flushPendingHierarchyMutations}
              />
            ) : (
              <TableWrapper
                tableConfig={{ ...tableConfig, data: getInlineMergedRows(filteredEntities) }}
                columns={tableColumns}
                data={getInlineMergedRows(filteredEntities)}
                showCards={false}
                disableAnimation={false}
                index={0}
                isLoading={isLoading}
                onRowClick={handleTableRowClick}
                highlightQuery={debouncedSearchTerm}
                schema={schema}
                inlineEditor={inlineEditorConfig}
              />
            )}
          </div>
          )
        ) : (
          // Regular list / grid (no company tray — cards carry their own AppList-style shell)
          <div
            className={cn(
              viewMode === 'grid'
                ? 'grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4 md:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4'
                : 'space-y-3 sm:space-y-3.5',
            )}
          >
            {isLoading ? (
              // Skeleton cards while loading — embedded so parent grid owns breakpoints
              viewMode === 'grid' ? (
                <LoadingSkeleton variant="card" count={8} embedded />
              ) : (
                <LoadingSkeleton variant="list" count={6} />
              )
            ) : (
              filteredEntities.map((entity: any, index: number) => {
                const entityKey = String(entity?.id ?? entity?.code ?? `entity-${index}`);
                return (
                <div key={entityKey} className="relative">
                  {isEditLoading[entity.id] && (
                    <div className="absolute inset-0 bg-white/70 dark:bg-slate-900/60 flex items-center justify-center z-10 rounded-lg">
                      <div className="flex flex-col items-center space-y-2">
                        <Spinner size="lg" variant="primary" />
                        <span className="text-sm font-medium text-violet-600">Loading...</span>
                      </div>
                    </div>
                  )}
                  <DynamicCardRenderer
                    key={entityKey}
                    schema={asFormSchema(schema)}
                    data={entity}
                    index={index}
                    viewMode={viewMode}
                    maxBadges={3}
                    maxMetrics={5}
                    onView={handleViewEntity}
                    onViewDetail={handleViewDetailPage}
                    onEdit={(e) => {
                      if (!isEditLoading[e.id]) {
                        void handleEditEntity(e);
                      }
                    }}
                    onEditAdmin={
                      processFlowListEnabled && processFlowAdminEnabled
                        ? handleEditEntityAdmin
                        : undefined
                    }
                    onDelete={canDeleteByRole ? handleDeleteWithConfirmation : undefined}
                    onDiscussions={hierarchyHandlers.onDiscussions}
                    onAuditTrail={hierarchyHandlers.onAuditTrail}
                    onOpenGraphAnalysis={handleOpenGraphAnalysis}
                    onOpenWhiteboards={handleOpenWhiteboards}
                    className={isEditLoading[entity.id] ? "opacity-70" : ""}
                    highlightQuery={debouncedSearchTerm}
                    showUserDetails={showMetadataColumns}
                    relationTargetSchemasById={relationTargetSchemasById}
                  />
                </div>
              )})
            )}
          </div>
        )}

        {!listRefreshLoading && listItemsForEmptyAndCount.length === 0 && (
          <motion.div
            className={cn(
              isBoardFillLayout &&
                'flex min-h-0 flex-1 flex-col items-center justify-center',
            )}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.3 }}
          >
            <EmptyState
              icon={
                schema.icon ? (
                  <IconRenderer iconName={schema.icon} className="h-12 w-12 text-slate-400" />
                ) : (
                  <Building className="h-12 w-12 text-slate-400" />
                )
              }
              title={getT(TRANSLATION_KEYS.EMPTY_NO_X_FOUND, language, defaultLang).replace(
                '{name}',
                resolveEmptyStateEntityLabel(singularName, schema?.id),
              )}
              description={
                searchTermLocal
                  ? getT(TRANSLATION_KEYS.EMPTY_TRY_ADJUSTING_SEARCH, language, defaultLang)
                  : getT(TRANSLATION_KEYS.EMPTY_GET_STARTED_ADD_FIRST, language, defaultLang).replace(
                      '{name}',
                      resolveEmptyStateEntityLabel(singularName, schema?.id),
                    )
              }
              action={
                canCreateByRole ? (
                <div className="flex flex-wrap items-center justify-center gap-2">
                  <Button
                    onClick={() => {
                      if (!canCreateRecords || hierarchyDialogState.createModalOpen) return;
                      handleOpenCreateModal();
                    }}
                    variant="gradient"
                    disabled={!canCreateRecords || hierarchyDialogState.createModalOpen}
                    aria-busy={hierarchyDialogState.createModalOpen || undefined}
                    tooltipText={
                      canCreateRecords ? undefined : toastSelectCompanyToCreateDescription
                    }
                  >
                    {hierarchyDialogState.createModalOpen ? (
                      <Loader2 className="h-4 w-4 me-2 animate-spin" aria-hidden />
                    ) : (
                      <Plus className="h-4 w-4 me-2" />
                    )}
                    {labelAdd} {singularName}
                  </Button>
                  {schema?.allowFillWithAi === true && Boolean(canCreateRecords) ? (
                    <Button
                      type="button"
                      variant="outline"
                      onClick={handleOpenListBulkAi}
                    >
                      <Sparkles className="h-4 w-4 me-2" />
                      {getT(TRANSLATION_KEYS.BUTTON_FILL_WITH_AI, language, defaultLang)}
                    </Button>
                  ) : null}
                </div>
                ) : undefined
              }
            />
          </motion.div>
        )}
        </NewItemHighlightProvider>
        </div>
      </motion.div>

      {/* Detail Dialog — keep mounted after close so the drawer can slide out. */}
      {selectedEntityForDetail && (
        <DynamicCardDialog
          isOpen={isDetailDialogOpen}
          onClose={closeDetailCardDialog}
          schema={asFormSchema(schema)}
          data={selectedEntityForDetail}
          title={detailCardDialogTitle}
          onView={handleViewEntity}
          onViewDetail={handleViewDetailPageInNewTab}
          onEdit={handleEditEntity}
          onEditAdmin={
            processFlowListEnabled && processFlowAdminEnabled
              ? handleEditEntityAdmin
              : undefined
          }
          onDelete={canDeleteByRole ? handleDeleteWithConfirmation : undefined}
          onDiscussions={
            selectedEntityForDetail?.id
              ? () => hierarchyHandlers.onDiscussions(selectedEntityForDetail)
              : undefined
          }
          onAuditTrail={
            selectedEntityForDetail?.id
              ? () => hierarchyHandlers.onAuditTrail(selectedEntityForDetail)
              : undefined
          }
          onOpenGraphAnalysis={handleOpenGraphAnalysis}
          onOpenWhiteboards={handleOpenWhiteboards}
          relationTargetSchemasById={relationTargetSchemasById}
        />
      )}

      {/* Create Modal - using unified FormModal */}
      {hierarchyDialogState.createModalOpen && schema?.id && (
        <FormModal
          schemaId={schema.id}
          mode="create"
          getInitialSchema={(requestedId) => (requestedId === schema.id ? schema : null)}
          initialValues={(() => {
            const base: Record<string, any> = {};

            // Pre-fill parent for hierarchical schemas when creating from a parent item
            // Note: Parent is pre-filled but not locked, allowing users to change it if needed
            if (hierarchyDialogState.fixedParentForCreate && (schema as any).allowHierarchicalParent) {
              base.parent = [
                    {
                      id: String(hierarchyDialogState.fixedParentForCreate.id),
                      label:
                        getValueByRole(schema, hierarchyDialogState.fixedParentForCreate, 'title') ||
                        hierarchyDialogState.fixedParentForCreate.name ||
                        hierarchyDialogState.fixedParentForCreate.title ||
                        String(hierarchyDialogState.fixedParentForCreate.id),
                      icon:
                    getSingleValueByRole(
                      schema,
                      hierarchyDialogState.fixedParentForCreate,
                      'icon',
                      (hierarchyDialogState.fixedParentForCreate as any).icon
                    ) || undefined,
                    },
              ];
            }

            // Pre-fill relatedCompanies for company-based schemas that support multi-company
            const isCompanyBased = schema?.isNotCompanyBased !== true;
            if (
              schema?.canSelectMultiCompanies &&
              isCompanyBased &&
              selectedCompany &&
              selectedCompany.id !== -1
            ) {
              base['relatedCompanies'] = [
                {
                  id: String(selectedCompany.id),
                  label:
                    (selectedCompany as any).name ||
                    (selectedCompany as any).title ||
                    (selectedCompany as any).abbreviation ||
                    String(selectedCompany.id),
                  // We don't have a consistent icon field; leave undefined so PickerInput falls back gracefully
                },
              ];
            }

            return Object.keys(base).length > 0 ? base : undefined;
          })()}
          enrichData={(formData) => {
            // Email validation function
            const isValidEmail = (email: string) => {
              const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
              return emailRegex.test(email);
            };

            // Validate primary email if exists
            if (formData.email && !isValidEmail(formData.email)) {
              throw new Error(`Invalid email format: ${formData.email}`);
            }

            // Validate emails in contacts if exists
            if (formData.contacts && Array.isArray(formData.contacts)) {
              for (const contact of formData.contacts) {
                if (contact.email && !isValidEmail(contact.email)) {
                  throw new Error(`Invalid email format: ${contact.email}`);
                }
              }
            }

            // Add companyId from Zustand store (if not already present and schema is company-based)
            const companyId = !schema?.isNotCompanyBased && selectedCompany?.id && selectedCompany.id !== -1 ? String(selectedCompany.id) : undefined;

            // Transform form data to match the expected schema
            // Check if schema supports contacts (vendors, companies, etc. but not users)
            const hasContactsField = schema?.fields?.some((f: any) => f.name === 'contacts') || 
                                    schema?.sections?.some((s: any) => s.id === 'contacts' || s.title?.toLowerCase().includes('contact'));
            const isUsersSchema = schema?.id === 'users';
            const hasStatusRole = schema?.fields?.some((f: any) => f.role === 'status');
            const hasRatingRole = schema?.fields?.some((f: any) => f.role === 'rating');

            // Remove contacts from formData if it's users schema
            const { contacts: _, ...formDataWithoutContacts } = formData;

            return {
              ...(isUsersSchema ? formDataWithoutContacts : formData),
              companyId: formData.companyId || companyId, // Use provided companyId or from store
              ...(formData.categories && formData.categories.length > 0 ? { categories: formData.categories } : {}),
              // Only add contacts if schema supports it (not for users)
              ...(hasContactsField && !isUsersSchema ? {
                contacts: formData.contacts ? formData.contacts.map((contact: any) => ({
                  ...contact,
                  isPrimary: contact.isPrimary === true || contact.isPrimary === "true" ? true : false,
                  email: contact.email ? contact.email.trim() : contact.email,
                  department: contact.department || "",
                  notes: contact.notes || ""
                })) : formData.email ? [{
                  name: formData.primaryContactName || formData.name,
                  email: formData.primaryContactEmail || formData.email,
                  phone: formData.primaryContactPhone || formData.phone,
                  position: formData.primaryContactPosition || 'Primary Contact',
                  isPrimary: true,
                }] : []
              } : {}),
              ...(hasStatusRole && formData.status !== undefined && formData.status !== null && formData.status !== ''
                ? { status: formData.status }
                : {}),
              ...(hasRatingRole && formData.rating !== undefined && formData.rating !== null && formData.rating !== ''
                ? { rating: Number(formData.rating) }
                : {}),
            };
          }}
          onSuccess={async (data) => {
            if (isLazyHierarchyView) {
              const entity = normalizeEntityFromMutationResult(data);
              if (entity) {
                applyHierarchyMutation(
                  buildUpsertMutationFromEntity(entity, {
                    expandParentId:
                      getParentIdFromEntity(entity) ??
                      (hierarchyDialogState.fixedParentForCreate?.id != null
                        ? String(hierarchyDialogState.fixedParentForCreate.id)
                        : undefined),
                  }),
                );
              }
              hierarchyDialogState.closeCreateModal();
              return;
            }
            // Refresh entities list after successful creation with current filters
            // Reset to page 1 and use current page size
            setCurrentPage(1);
            const filters = buildFilters();
            if (filters) {
              await fetchEntities(filters, {
                disableCache: true,
                page: 1,
                limit: pageSize,
                sortArray: sortConfig,
                ...relationCalcFetchExtras,
              });
            }
            hierarchyDialogState.closeCreateModal();
          }}
          onIncompleteSave={async (data) => {
            if (isLazyHierarchyView) {
              const entity = normalizeEntityFromMutationResult(data);
              if (entity) {
                applyHierarchyMutation(
                  buildUpsertMutationFromEntity(entity, {
                    expandParentId:
                      getParentIdFromEntity(entity) ??
                      (hierarchyDialogState.fixedParentForCreate?.id != null
                        ? String(hierarchyDialogState.fixedParentForCreate.id)
                        : undefined),
                  }),
                );
              }
              return;
            }
            // Refresh entities list when form is saved as incomplete (without closing modal)
            // Reset to page 1 and use current page size
            setCurrentPage(1);
            const filters = buildFilters();
            if (filters) {
              await fetchEntities(filters, {
                disableCache: true,
                page: 1,
                limit: pageSize,
                sortArray: sortConfig,
                ...relationCalcFetchExtras,
              });
            }
          }}
          onClose={hierarchyDialogState.closeCreateModal}
        />
      )}

      <EntityHierarchyActionDialogs
        schema={schema}
        dialogState={hierarchyDialogState}
        hideCreateModal
        hideEditModal
        enrichCreateData={undefined}
        enrichEditData={enrichEditFormData}
        onCreateSuccess={handleHierarchyMutation}
        onEditSuccess={handleHierarchyMutation}
        onEditIncompleteSave={handleEditFormModalIncompleteSave}
      />

      {isListBulkAiOpen && schema?.id && schema.allowFillWithAi === true && (
        <BulkAiGeneratorDialog
          isOpen={isListBulkAiOpen}
          onClose={() => setIsListBulkAiOpen(false)}
          targetSchema={schema}
          parentFormData={{}}
          parentSchemaId={schema.id}
          createAsIncomplete={false}
          onItemsCreated={handleListBulkAiItemsCreated}
        />
      )}

      {inlineResetConfirmOpen && (
        <ConfirmationMessage
          isOpen={inlineResetConfirmOpen}
          onOpenChange={setInlineResetConfirmOpen}
          title={getT(TRANSLATION_KEYS.BUTTON_RESET, language, defaultLang)}
          message="Reset all inline changes back to current saved values?"
          buttons={[
            {
              label: getT(TRANSLATION_KEYS.BUTTON_CANCEL, language, defaultLang),
              variant: 'outline',
              action: () => setInlineResetConfirmOpen(false),
            },
            {
              label: getT(TRANSLATION_KEYS.BUTTON_RESET, language, defaultLang),
              variant: 'destructive',
              action: () => {
                inlineEditing.clearAllChanges();
                setInlineResetConfirmOpen(false);
              },
            },
          ]}
        />
      )}

      {inlineCancelConfirmOpen && (
        <ConfirmationMessage
          isOpen={inlineCancelConfirmOpen}
          onOpenChange={setInlineCancelConfirmOpen}
          title={getT(TRANSLATION_KEYS.TITLE_UNSAVED_CHANGES, language, defaultLang)}
          message={getT(TRANSLATION_KEYS.MESSAGE_UNSAVED_CHANGES_LEAVE, language, defaultLang)}
          buttons={[
            {
              label: getT(TRANSLATION_KEYS.BUTTON_CANCEL, language, defaultLang),
              variant: 'outline',
              action: () => setInlineCancelConfirmOpen(false),
            },
            {
              label: getT(TRANSLATION_KEYS.BUTTON_EDIT, language, defaultLang),
              variant: 'default',
              action: () => {
                inlineEditing.resetAndExit();
                setInlineCancelConfirmOpen(false);
              },
            },
          ]}
        />
      )}


      {schema?.id && graphAnalysisSeed ? (
        <EntityRelationsGraphDialog
          open
          onOpenChange={(open) => {
            if (!open) setGraphAnalysisSeed(null);
          }}
          seed={{
            schemaId: graphAnalysisSeed.schemaId,
            instanceId: graphAnalysisSeed.instanceId,
          }}
          entityTitle={graphAnalysisSeed.title}
        />
      ) : null}

      {schema?.id && whiteboardsSeed ? (
        <WhiteboardsListDialog
          open
          onOpenChange={(open) => {
            if (!open) setWhiteboardsSeed(null);
          }}
          schemaId={whiteboardsSeed.schemaId}
          instanceId={whiteboardsSeed.instanceId}
          entityTitle={whiteboardsSeed.title}
        />
      ) : null}

      {/* Edit Modal - using unified FormModal */}
      {editEntityId && schema?.id && (
        <FormModal
          key={`edit-${editEntityId}-${schema.id}-${editAdminBypass ? 'admin' : 'std'}`}
          schemaId={schema.id}
          entityId={editEntityId}
          mode="edit"
          getInitialSchema={getEditFormModalInitialSchema}
          enrichData={enrichEditFormData}
          onSuccess={handleEditFormModalSuccess}
          onIncompleteSave={handleEditFormModalIncompleteSave}
          onClose={handleEditFormModalClose}
          processFlowAdminBypassEdit={editAdminBypass}
          entityRowMenuHandlers={{
            onDelete: canDeleteByRole
              ? () => {
                  const row = filteredEntities.find((item) => String(item?.id) === String(editEntityId));
                  handleDeleteWithConfirmation(row ?? { id: editEntityId });
                }
              : undefined,
            onAuditTrail: () => {
              const row = filteredEntities.find((item) => String(item?.id) === String(editEntityId));
              if (row && hierarchyHandlers.onAuditTrail) {
                hierarchyHandlers.onAuditTrail(row);
              }
            },
            onGraphAnalysis: () => {
              const row = filteredEntities.find((item) => String(item?.id) === String(editEntityId));
              if (row) handleOpenGraphAnalysis(row);
            },
            onWhiteboards: () => {
              const row = filteredEntities.find((item) => String(item?.id) === String(editEntityId));
              if (row) handleOpenWhiteboards(row);
            },
          }}
          headerActions={
        <ProcessFlowRecordActions
          schema={asFormSchema(schema)}
          instanceId={editEntityId}
          currentUserId={useUserStore.getState().user?.id}
          hideStatusBox
          hideSendButton
          hideStepsTrigger
        />
          }
        />
      )}


      {/* Repeating Section Dialog */}
      {repeatingSectionDialog.isOpen && (
        <RepeatingSectionDialog
          isOpen={repeatingSectionDialog.isOpen}
          onClose={() => setRepeatingSectionDialog({ ...repeatingSectionDialog, isOpen: false })}
          sectionId={repeatingSectionDialog.sectionId}
          sectionTitle={repeatingSectionDialog.sectionTitle}
          schema={schema}
          entityData={repeatingSectionDialog.entityData}
          entityId={repeatingSectionDialog.entityId}
        />
      )}

      {enableCheckboxes && (selectedIds?.length ?? 0) > 0 ? (
        <BulkSelectionActionBar
          selectedCount={selectedIds?.length ?? 0}
          onClear={() => onSelectionChange?.([], [])}
        >
          {bulkActions}
        </BulkSelectionActionBar>
      ) : null}
    </>
  );
}
