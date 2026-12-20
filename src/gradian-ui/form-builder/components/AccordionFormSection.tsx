// Accordion Form Section Component

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useQueryClient } from '@tanstack/react-query';
import { motion, AnimatePresence } from 'framer-motion';
import { FormSectionProps } from '@/gradian-ui/schema-manager/types/form-schema';
import { FormElementFactory } from '../form-elements/components/FormElementFactory';
import { HiddenFormulaFields } from './HiddenFormulaFields';
import { Card, CardContent, CardHeader, CardTitle } from '../../../components/ui/card';
import { Button } from '../../../components/ui/button';
import { ChevronDown, ChevronRight, ChevronLeft, Trash2, RefreshCw, X, Settings, EyeOff, AlertCircle, ListOrdered, Check, Sparkles } from 'lucide-react';
import dynamic from 'next/dynamic';
import { cn } from '../../shared/utils';
import {
  FORM_SECTION_CARD_CONTAINER_CLASS,
  FORM_SECTION_CARD_CONTENT_PADDING_CLASS,
  FORM_SECTION_COMPACT_ITEM_PADDING_X_CLASS,
  FORM_SECTION_CONTAINER_CLASS,
  FORM_SECTION_ITEM_PADDING_X_CLASS,
  FORM_SECTION_REPEATING_ITEMS_GRID_CLASS,
  getFormSectionFieldColSpanClass,
  getFormSectionGridClasses,
} from '../utils/form-section-layout';
import {
  FORM_NESTED_ITEM_CARD,
  FORM_SECTION_COUNT_CHIP,
  FORM_SECTION_EMPTY_WELL,
  FORM_SECTION_HEADER,
  FORM_SECTION_HEADER_COLLAPSED,
  FORM_SECTION_HEADER_INTERACTIVE,
  FORM_SECTION_SHELL,
  FORM_SECTION_SHELL_CARD,
  FORM_SECTION_SHELL_MINIMAL,
  FORM_SECTION_TITLE,
} from '../utils/form-chrome-styles';
import {
  getFieldsForSection,
  getValueByRole,
  getSingleValueByRole,
  getFieldsByRole,
  getArrayValuesByRole,
  isFormFieldHiddenInAdMode,
} from '../form-elements/utils/field-resolver';
import { FormAlert } from '../../../components/ui/form-alert';
import { DataRelation, FormSchema, QuickAction } from '@/gradian-ui/schema-manager/types/form-schema';
import { cacheSchemaClientSide } from '@/gradian-ui/schema-manager/utils/schema-client-cache';
import { ensureSchemaInClientCache } from '@/gradian-ui/schema-manager/utils/client-schema-cache';
import { asFormBuilderSchema } from '@/gradian-ui/schema-manager/utils/schema-utils';
import { ViewSwitcher } from '@/gradian-ui/data-display/components/ViewSwitcher';
import {
  AccordionRelationItemsDisplay,
  type AccordionRelationViewMode,
} from './AccordionRelationItemsDisplay';
import {
  AccordionRelationReorderList,
  buildAccordionReorderItems,
  type AccordionReorderItem,
} from './AccordionRelationReorderList';
import { FORM_EXPAND_FOR_FIELD_ERRORS_EVENT } from '../form-elements/go-to-top-form';
import { FormModal } from './FormModal';
import { hasDefinedFieldDefaultValue } from '@/gradian-ui/form-builder/utils/resolve-field-default-value';
import { ContentTypeRulePreviewIcons } from '@/gradian-ui/form-builder/components/ContentTypeRulePreviewIcons';
import { Rating } from '../form-elements/components/Rating';
import { PopupPicker } from '../form-elements/components/PopupPicker';
import { ConfirmationMessage } from '../form-elements/components/ConfirmationMessage';
import { AddButtonFull } from '../form-elements/components/AddButtonFull';
import { CodeBadge } from '../form-elements/components/CodeBadge';
import { Badge } from '../form-elements/components/Badge';
import { Skeleton } from '../../../components/ui/skeleton';
import { IconRenderer } from '@/gradian-ui/shared/utils/icon-renderer';
import { loggingCustom } from '@/gradian-ui/shared/utils/logging-custom';
import { LogType } from '@/gradian-ui/shared/configs/log-config';
import { getBadgeConfig, mapBadgeColorToVariant, RoleBasedAvatar } from '../../data-display/utils';
import {
  resolveEntityCodeDisplayValue,
  schemaHasCodeDisplay,
} from '@/gradian-ui/data-display/utils/entity-code-display.util';
import { NormalizedOption } from '../form-elements/utils/option-normalizer';
import { BadgeViewer } from '../form-elements/utils/badge-viewer';
import { UI_PARAMS } from '@/gradian-ui/shared/configs/ui-config';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import { HierarchyActionsMenu } from '../../data-display/hierarchy/HierarchyActionsMenu';
import { RelationActionCell } from '@/gradian-ui/data-display/table/components/RelationActionCell';
import { PopupViewSwitcher } from '../form-elements/components/PopupViewSwitcher';
import { toast } from '@/components/ui/sonner';
import { useLanguageStore } from '@/stores/language.store';
import { getT, getDefaultLanguage, getTranslationsArray, isRTL, resolveDisplayLabel, resolveSchemaFieldLabel } from '@/gradian-ui/shared/utils/translation-utils';
import { resolveDisplayedFieldLabel } from '@/gradian-ui/shared/utils/entity-system-field-label';
import { TRANSLATION_KEYS } from '@/gradian-ui/shared/translations';
import { getSectionTranslatedTitle, getSectionTranslatedDescription, getSchemaTranslatedPluralName, getSchemaTranslatedSingularName } from '@/gradian-ui/schema-manager/utils/schema-utils';
import { apiRequest } from '@/gradian-ui/shared/utils/api';
import { buildCrudSourceRequestHeaders } from '@/gradian-ui/schema-manager/utils/crud-source-schema.util';
import { areFormSectionPropsEqual } from '../utils/form-section-memo.util';
import { HierarchyExpandCollapseControls } from '@/gradian-ui/data-display/components/HierarchyExpandCollapseControls';
import { DynamicQuickActions } from '@/gradian-ui/data-display/components/DynamicQuickActions';
import {
  executeRepeatingSectionEditUrl,
  findRepeatingSectionAddQuickAction,
  findRepeatingSectionEditQuickAction,
} from '@/gradian-ui/data-display/utils/repeating-section-add-quick-action.util';
import {
  executeUrlQuickAction,
  isUrlQuickAction,
} from '@/gradian-ui/data-display/utils/resolve-quick-action-url.util';

const BulkAiGeneratorDialog = dynamic(
  () =>
    import('@/gradian-ui/ai/builder/components/BulkAiGeneratorDialog').then((mod) => ({
      default: mod.BulkAiGeneratorDialog,
    })),
  { ssr: false },
);

function SectionContentTypeSettingsButton(props: {
  chrome?: FormSectionProps['contentTypeEditorChrome'];
  sectionId: string;
  disabled?: boolean;
}) {
  const { chrome, sectionId, disabled } = props;
  if (!chrome) return null;
  return (
    <Button
      type="button"
      variant="ghost"
      size="icon"
      className="h-7 w-7 shrink-0 text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
      disabled={disabled}
      aria-label="Section content-type rules"
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        chrome.onOpenRuleEditor({ objectType: 'section', objectId: sectionId });
      }}
    >
      <Settings className="h-4 w-4" />
    </Button>
  );
}

function FieldContentTypeSettingsButton(props: {
  chrome?: FormSectionProps['contentTypeEditorChrome'];
  fieldId: string;
  disabled?: boolean;
}) {
  const { chrome, fieldId, disabled } = props;
  if (!chrome) return null;
  return (
    <Button
      type="button"
      variant="ghost"
      size="icon"
      className="absolute end-0 top-0 z-1 h-7 w-7 shrink-0 text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
      disabled={disabled}
      aria-label="Field content-type rules"
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        chrome.onOpenRuleEditor({ objectType: 'field', objectId: fieldId });
      }}
    >
      <Settings className="h-3.5 w-3.5" />
    </Button>
  );
}

const AccordionFormSectionComponent: React.FC<FormSectionProps> = ({
  section,
  schema,
  values,
  errors,
  touched,
  onChange,
  onSyncSectionValue,
  onBlur,
  onFocus,
  disabled = false,
  repeatingItems,
  onAddRepeatingItem,
  onRemoveRepeatingItem,
  initialState = 'expanded', // New prop for initial state
  isExpanded: controlledIsExpanded, // Controlled expanded state
  onToggleExpanded, // Callback to toggle expanded state
  addItemError, // Error message to display under the Add button
  refreshRelationsTrigger, // Trigger to refresh relations
  isAddingItem = false, // Whether the add item modal is currently open (for loading state)
  pendingSelectedIds = [],
  pendingSelectedEntities = {},
  pendingAddedIds = [],
  pendingAddedEntities = {},
  onAddPendingSelected,
  onRemovePending,
  onBulkAiItemsCreated,
  annotationMode,
  onElementClick,
  annotatedFields,
  contentTypeFieldUi,
  contentTypeEditorChrome,
  contentTypeSectionHidden = false,
  contentTypeSectionHasExplicitRule = false,
  contentTypeSectionRulePreview = null,
  contentTypeExplicitFieldRule,
  highlightedFieldRuleMap,
  systemSectionFieldNames,
}) => {
  // Get fields for this section from the schema
  const fields = getFieldsForSection(schema, section.id);
  const { 
    title: sectionTitle, 
    description: sectionDescription, 
    columns = 2, // Default to 2 columns if not specified
    gap = 4, // Default gap
    styling, 
    isRepeatingSection 
  } = section;
  const language = useLanguageStore((s) => s.language) || getDefaultLanguage();
  const defaultLang = getDefaultLanguage();
  const isRtl = isRTL(language);
  const title = getSectionTranslatedTitle(section, language, typeof sectionTitle === 'string' ? sectionTitle : section.id);
  const description = getSectionTranslatedDescription(section, language, typeof sectionDescription === 'string' ? (sectionDescription ?? '') : '');
  
  // Check if this is a relation-based repeating section
  const isRelationBased = isRepeatingSection && section.repeatingConfig?.targetSchema && section.repeatingConfig?.relationTypeId;
  const targetSchema = section.repeatingConfig?.targetSchema;
  const relationTypeId = section.repeatingConfig?.relationTypeId;
  
  // State for relation-based sections
  const [relatedEntities, setRelatedEntities] = useState<any[]>([]);
  const [relations, setRelations] = useState<DataRelation[]>([]);
  const [isLoadingRelations, setIsLoadingRelations] = useState(false);
  const [editEntityId, setEditEntityId] = useState<string | null>(null);
  const [editRelationId, setEditRelationId] = useState<string | null>(null);
  const [deleteConfirmDialog, setDeleteConfirmDialog] = useState<{
    open: boolean;
    relationId: string | null;
  }>({ open: false, relationId: null });
  const [targetSchemaData, setTargetSchemaData] = useState<FormSchema | null>(null);
  const [isLoadingTargetSchema, setIsLoadingTargetSchema] = useState(false);
  const [isPickerOpen, setIsPickerOpen] = useState(false);
  const [naConfirmDialog, setNaConfirmDialog] = useState<{
    open: boolean;
    willEnable: boolean;
  }>({ open: false, willEnable: false });
  const [inlineDeleteDialog, setInlineDeleteDialog] = useState<{
    open: boolean;
    index: number | null;
  }>({ open: false, index: null });
  const [sectionView, setSectionView] = useState<AccordionRelationViewMode>(
    isRelationBased ? 'table' : 'grid',
  );
  const [hierarchyCreateParent, setHierarchyCreateParent] = useState<any | null>(null);
  const [isHierarchyCreateOpen, setIsHierarchyCreateOpen] = useState(false);
  const [isReorderMode, setIsReorderMode] = useState(false);
  const [reorderItems, setReorderItems] = useState<AccordionReorderItem[]>([]);
  const [isSavingReorder, setIsSavingReorder] = useState(false);
  const [isBulkAiOpen, setIsBulkAiOpen] = useState(false);
  const queryClient = useQueryClient();
  const router = useRouter();
  const addLabel = getT(TRANSLATION_KEYS.BUTTON_ADD, language, defaultLang);
  const addRelationText = getT(TRANSLATION_KEYS.BUTTON_ADD_RELATION, language, defaultLang);
  const noItemsAddedYet = getT(TRANSLATION_KEYS.EMPTY_NO_ITEMS_ADDED_YET, language, defaultLang);
  const hiddenSectionHint = getT(TRANSLATION_KEYS.SCHEMA_CONTENT_TYPE_HIDDEN_PLACEHOLDER, language, defaultLang);
  const hiddenFieldHint = getT(TRANSLATION_KEYS.SCHEMA_CONTENT_TYPE_HIDDEN_FIELD, language, defaultLang);
  const reorderLabel = getT(TRANSLATION_KEYS.BUTTON_REORDER, language, defaultLang);
  const reorderTitle = getT(TRANSLATION_KEYS.TITLE_REORDER_ITEMS, language, defaultLang);
  const saveOrderLabel = getT(TRANSLATION_KEYS.BUTTON_SAVE_ORDER, language, defaultLang);
  const cancelLabel = getT(TRANSLATION_KEYS.BUTTON_CANCEL, language, defaultLang);
  const sectionExplicitRuleClass =
    Boolean(contentTypeEditorChrome) &&
    contentTypeSectionHasExplicitRule &&
    !contentTypeSectionHidden
      ? 'border-2 border-dashed !border-amber-500 dark:!border-amber-300/90'
      : '';

  // Get current entity ID from form values (for creating relations)
  const currentEntityId = values?.id || (values as any)?.[schema.id]?.id;
  const sourceSchemaId = schema.id;
  const crudSourceRequestHeaders = React.useMemo(
    () =>
      buildCrudSourceRequestHeaders(
        sourceSchemaId,
        currentEntityId != null ? String(currentEntityId) : undefined,
      ),
    [sourceSchemaId, currentEntityId],
  );
  
  // Check if section is eligible for N.A switch
  // Eligible if: IS a repeating section, AND NOT a repeating section with minItems > 1, AND showNotApplicable is explicitly true
  const isEligibleForNA = isRepeatingSection && (section.repeatingConfig?.minItems ?? 0) <= 1;
  const showNotApplicableSwitch = section.showNotApplicable === true && isEligibleForNA;
  
  // Read N.A state from form values (sections array)
  const sectionsNAArray = Array.isArray(values?.sections) ? values.sections : [];
  const sectionNAEntry = sectionsNAArray.find((s: any) => s.sectionId === section.id);
  const isNotApplicable = sectionNAEntry?.isNA === true;
  
  // Get addType from config (default: 'addOnly')
  const addType = section.repeatingConfig?.addType || 'addOnly';

  const sectionAddQuickAction = React.useMemo(
    () =>
      findRepeatingSectionAddQuickAction(
        schema?.id,
        section.id,
        schema?.detailPageMetadata?.quickActions,
      ),
    [schema?.id, schema?.detailPageMetadata?.quickActions, section.id],
  );
  /** Set when the section's quick action sends row Edit to a URL instead of the edit form. */
  const sectionEditQuickAction = React.useMemo(
    () =>
      findRepeatingSectionEditQuickAction(
        schema?.id,
        section.id,
        schema?.detailPageMetadata?.quickActions,
      ),
    [schema?.id, schema?.detailPageMetadata?.quickActions, section.id],
  );
  const [triggeredRepeatingAddAction, setTriggeredRepeatingAddAction] =
    React.useState<QuickAction | null>(null);
  const clearTriggeredRepeatingAddAction = React.useCallback(() => {
    setTriggeredRepeatingAddAction(null);
  }, []);

  const handleRepeatingAddClick = React.useCallback(() => {
    if (disabled) return;
    if (sectionAddQuickAction) {
      if (!currentEntityId) return;
      // openUrl/goToUrl must run in the click stack — deferred window.open is blocked
      // and left the Add button spinning via triggeredRepeatingAddAction.
      if (isUrlQuickAction(sectionAddQuickAction)) {
        const rowData = {
          ...(values && typeof values === 'object' ? values : {}),
          id: currentEntityId,
        } as Record<string, unknown>;
        executeUrlQuickAction(sectionAddQuickAction, schema, rowData, {
          routerPush: (url) => router.push(url),
          forceNewTab: sectionAddQuickAction.openInNewTab === true,
          markCloseOnSave: sectionAddQuickAction.openInNewTab === true,
        });
        return;
      }
      setTriggeredRepeatingAddAction(sectionAddQuickAction);
      return;
    }
    onAddRepeatingItem?.();
  }, [
    disabled,
    sectionAddQuickAction,
    currentEntityId,
    onAddRepeatingItem,
    values,
    schema,
    router,
  ]);

  const showRepeatingAddButton =
    Boolean(onAddRepeatingItem || sectionAddQuickAction) &&
    addType !== 'mustSelectFromData';
  
  // Helper function to format relation type ID (e.g., HAS_APPLICATION -> Has Application)
  const formatRelationTypeId = (relationTypeId: string | undefined): string | null => {
    if (!relationTypeId) return null;
    const cleaned = relationTypeId.replace(/_/g, ' ').toLowerCase();
    return cleaned.replace(/\b\w/g, (char) => char.toUpperCase());
  };
  
  const formattedRelationType = formatRelationTypeId(relationTypeId);
  
  // Fetch target schema — IndexedDB first, then API, then persist back to IndexedDB
  useEffect(() => {
    if (!targetSchema) {
      setTargetSchemaData(null);
      setIsLoadingTargetSchema(false);
      return;
    }

    let cancelled = false;

    const fetchTargetSchema = async () => {
      setIsLoadingTargetSchema(true);
      try {
        const cachedOrFresh = await ensureSchemaInClientCache(targetSchema);
        if (cancelled) return;

        if (cachedOrFresh?.id) {
          const normalized = asFormBuilderSchema(cachedOrFresh as any);
          await cacheSchemaClientSide(normalized, { queryClient });
          setTargetSchemaData(normalized);
        } else {
          setTargetSchemaData(null);
        }
      } catch (error) {
        if (!cancelled) {
          loggingCustom(
            LogType.CLIENT_LOG,
            'error',
            `Error fetching target schema: ${error instanceof Error ? error.message : String(error)}`,
          );
          setTargetSchemaData(null);
        }
      } finally {
        if (!cancelled) {
          setIsLoadingTargetSchema(false);
        }
      }
    };

    fetchTargetSchema();

    return () => {
      cancelled = true;
    };
  }, [targetSchema, queryClient]);

  // Fetch relations and related entities function
  const fetchRelations = React.useCallback(async () => {
    if (!isRelationBased || !currentEntityId || !targetSchema || !relationTypeId) {
      return;
    }
    
    setIsLoadingRelations(true);
    try {
      // Same path-based route as RepeatingSection / useRepeatingTableData (demo relations live in all-relations).
      const allRelationsUrl =
        `/api/all-relations/${encodeURIComponent(sourceSchemaId)}/${encodeURIComponent(currentEntityId)}/${encodeURIComponent(targetSchema)}/${encodeURIComponent(relationTypeId)}?direction=both&includeFieldRelations=true`;

      const allRelationsResponse = await apiRequest<
        Array<{
          schema: string;
          direction: string;
          relation_type: string;
          data: Array<
            Record<string, unknown> & {
              id?: string;
              __relationId?: string;
              __relationType?: string;
              __sortOrder?: number;
              __isCurrent?: boolean;
            }
          >;
        }>
      >(allRelationsUrl);

      if (!allRelationsResponse.success || !Array.isArray(allRelationsResponse.data)) {
        setRelations([]);
        setRelatedEntities([]);
        return;
      }

      const relationsList: DataRelation[] = [];
      const resolvedEntities: any[] = [];

      for (const group of allRelationsResponse.data) {
        if (group.schema !== targetSchema) continue;
        if (group.relation_type !== relationTypeId) continue;

        for (const item of group.data) {
          const targetId = item?.id != null ? String(item.id) : '';
          if (!targetId) continue;

          const relationRowId =
            item.__relationId != null ? String(item.__relationId) : targetId;
          const sortOrder =
            item.__sortOrder !== undefined && item.__sortOrder !== null
              ? Number(item.__sortOrder)
              : undefined;
          const edgeIsCurrent = item.__isCurrent === true;

          relationsList.push({
            id: relationRowId,
            sourceSchema: sourceSchemaId,
            sourceId: currentEntityId,
            targetSchema,
            targetId,
            relationTypeId: group.relation_type ?? relationTypeId,
            ...(Number.isFinite(sortOrder) ? { sortOrder } : {}),
            ...(edgeIsCurrent ? { isCurrent: true } : { isCurrent: false }),
          });

          resolvedEntities.push({
            ...item,
            id: targetId,
            __relationId: item.__relationId ?? relationRowId,
            __relationType: group.relation_type,
            __isCurrent: edgeIsCurrent,
            ...(Number.isFinite(sortOrder) ? { __sortOrder: sortOrder } : {}),
          });
        }
      }

      relationsList.sort((a, b) => {
        const aNull = a.sortOrder === undefined || a.sortOrder === null;
        const bNull = b.sortOrder === undefined || b.sortOrder === null;
        if (aNull && bNull) return 0;
        if (aNull) return 1;
        if (bNull) return -1;
        return Number(a.sortOrder) - Number(b.sortOrder);
      });
      resolvedEntities.sort((a, b) => {
        const aNull = a.__sortOrder === undefined || a.__sortOrder === null;
        const bNull = b.__sortOrder === undefined || b.__sortOrder === null;
        if (aNull && bNull) return 0;
        if (aNull) return 1;
        if (bNull) return -1;
        return Number(a.__sortOrder) - Number(b.__sortOrder);
      });

      setRelations(relationsList);
      setRelatedEntities(resolvedEntities);
    } catch (error) {
      loggingCustom(LogType.CLIENT_LOG, 'error', `Error fetching relations: ${error instanceof Error ? error.message : String(error)}`);
    } finally {
      setIsLoadingRelations(false);
    }
  }, [isRelationBased, currentEntityId, targetSchema, relationTypeId, sourceSchemaId]);
  
  // Fetch relations and related entities for relation-based sections
  useEffect(() => {
    fetchRelations();
  }, [fetchRelations, refreshRelationsTrigger]); // Also refresh when trigger changes

  const pendingSelectedEntitiesList = React.useMemo(() => {
    return (pendingSelectedIds || []).map(id => (pendingSelectedEntities || {})[id] ?? { id });
  }, [pendingSelectedIds, pendingSelectedEntities]);
  const pendingAddedEntitiesList = React.useMemo(() => {
    return (pendingAddedIds || []).map(id => (pendingAddedEntities || {})[id] ?? { id });
  }, [pendingAddedIds, pendingAddedEntities]);

  useEffect(() => {
    if (!isRelationBased || !onChange) {
      return;
    }

    const allItems = [...relatedEntities, ...pendingSelectedEntitiesList, ...pendingAddedEntitiesList];
    const normalized = allItems.map((entity) => {
      const label = targetSchemaData
        ? (getValueByRole(targetSchemaData, entity, 'title') || entity.name || entity.title || String(entity.id))
        : (entity.name || entity.title || String(entity.id));
      return {
        id: String(entity.id ?? ''),
        label,
      };
    });

    const currentValue = Array.isArray(values?.[section.id]) ? values[section.id] : [];
    const currentSerialized = JSON.stringify(currentValue);
    const normalizedSerialized = JSON.stringify(normalized);

    if (currentSerialized !== normalizedSerialized) {
      (onSyncSectionValue ?? onChange)(section.id, normalized);
    }
  }, [isRelationBased, relatedEntities, pendingSelectedEntitiesList, pendingAddedEntitiesList, onSyncSectionValue, onChange, section.id, targetSchemaData, values]);
  
  
  // Check if sections are collapsible (default to true for backward compatibility)
  const isCollapsible = schema.isCollapsibleSections !== false;
  
  // Use controlled state if provided, otherwise use internal state
  const [internalIsExpanded, setInternalIsExpanded] = useState(initialState === 'expanded');
  const [collapsedRepeatingItemKeys, setCollapsedRepeatingItemKeys] = useState<Record<string, boolean>>({});
  // If not collapsible, always keep expanded
  // If N.A is active, force collapse
  const isExpanded = isCollapsible 
    ? (isNotApplicable ? false : (controlledIsExpanded !== undefined ? controlledIsExpanded : internalIsExpanded))
    : (!isNotApplicable);

  const getRepeatingItemKey = (item: any, index: number) => String(item?.id ?? `item-${index}`);
  const isRepeatingItemCollapsed = (item: any, index: number) =>
    Boolean(collapsedRepeatingItemKeys[getRepeatingItemKey(item, index)]);
  const expandAllRepeatingItems = () => {
    setCollapsedRepeatingItemKeys({});
  };
  const collapseAllRepeatingItems = () => {
    const next: Record<string, boolean> = {};
    (repeatingItems || []).forEach((item, index) => {
      next[getRepeatingItemKey(item, index)] = true;
    });
    setCollapsedRepeatingItemKeys(next);
  };
  const allRepeatingItemsExpanded =
    (repeatingItems || []).length > 0 &&
    (repeatingItems || []).every((item, index) => !isRepeatingItemCollapsed(item, index));
  const allRepeatingItemsCollapsed =
    (repeatingItems || []).length === 0 ||
    (repeatingItems || []).every((item, index) => isRepeatingItemCollapsed(item, index));
  const toggleRepeatingItemCollapsed = (item: any, index: number) => {
    const itemKey = getRepeatingItemKey(item, index);
    setCollapsedRepeatingItemKeys((prev) => ({ ...prev, [itemKey]: !prev[itemKey] }));
  };

  useEffect(() => {
    if (!Array.isArray(repeatingItems) || repeatingItems.length === 0) {
      setCollapsedRepeatingItemKeys({});
      return;
    }
    const validKeys = new Set(repeatingItems.map((item, index) => getRepeatingItemKey(item, index)));
    setCollapsedRepeatingItemKeys((prev) => {
      const next = Object.fromEntries(Object.entries(prev).filter(([key]) => validKeys.has(key)));
      return Object.keys(next).length === Object.keys(prev).length ? prev : next;
    });
  }, [repeatingItems]);

  useEffect(() => {
    const handleExpandForErrors = (event: Event) => {
      const errorKeys = (event as CustomEvent<{ errorKeys?: string[] }>).detail?.errorKeys ?? [];
      const keysForSection = errorKeys.filter(
        (key) => key.startsWith(`${section.id}[`) || key === section.id
      );
      if (keysForSection.length === 0) return;

      setCollapsedRepeatingItemKeys((prev) => {
        const next = { ...prev };
        keysForSection.forEach((key) => {
          const match = key.match(/\[(\d+)\]/);
          if (!match) return;
          const index = Number.parseInt(match[1], 10);
          const item = repeatingItems?.[index];
          if (!item) return;
          next[getRepeatingItemKey(item, index)] = false;
        });
        return next;
      });
    };

    window.addEventListener(FORM_EXPAND_FOR_FIELD_ERRORS_EVENT, handleExpandForErrors);
    return () => {
      window.removeEventListener(FORM_EXPAND_FOR_FIELD_ERRORS_EVENT, handleExpandForErrors);
    };
  }, [section.id, repeatingItems]);
  
  // Get section-level error
  const sectionError = errors?.[section.id];
  const sectionErrorValue = typeof sectionError === 'string' ? sectionError : undefined;
  let displaySectionError = sectionErrorValue;

  const relatedValueArray = Array.isArray(values?.[section.id]) ? values[section.id] : [];

  // If relation-based repeating section already has related or pending entities, suppress min-item validation message
  if (section.isRepeatingSection && section.repeatingConfig?.targetSchema && sectionError) {
    const totalItems = (relatedEntities?.length ?? 0) + (pendingSelectedIds?.length ?? 0) + (pendingAddedIds?.length ?? 0);
    if (totalItems > 0 || relatedValueArray.length > 0) {
      displaySectionError = undefined;
    }
  }

  const toggleExpanded = () => {
    if (onToggleExpanded) {
      // Use controlled toggle if provided
      onToggleExpanded();
    } else {
      // Use internal state toggle
      setInternalIsExpanded(!internalIsExpanded);
    }
  };

  // List/grid view should control how repeating *items* are laid out, not force fields inside each item to full width.
  // Field layout must always respect section columns/colSpan.
  const effectiveColumns = columns;

  const sectionClasses = cn(
    'space-y-3',
    styling?.className
  );

  const gridClasses = getFormSectionGridClasses(effectiveColumns, { gap });

  const repeatingItemsContainerClass =
    sectionView === 'list'
      ? 'space-y-3'
      : sectionView === 'table'
        ? 'w-full'
        : FORM_SECTION_REPEATING_ITEMS_GRID_CLASS;

  // Helper function to determine column span based on width
  const getColSpan = (field: any): number => {
    // First check for explicit colSpan at field level
    if (field.colSpan != null) {
      return field.colSpan;
    }
    
    // Fallback to layout.colSpan for backward compatibility
    if (field.layout?.colSpan != null) {
      return field.layout.colSpan;
    }

    // Then check for width percentages and convert to colSpan
    const width = field.layout?.width;
    
    if (width === '100%') {
      return effectiveColumns; // Full width spans all columns
    } else if (width === '50%') {
      return Math.ceil(effectiveColumns / 2); // Half width
    } else if (width === '33.33%' || width === '33.3%') {
      return Math.ceil(effectiveColumns / 3); // One third width
    } else if (width === '25%') {
      return Math.ceil(effectiveColumns / 4); // One fourth width
    } else if (width === '66.66%' || width === '66.6%') {
      return Math.ceil((effectiveColumns / 3) * 2); // Two thirds width
    } else if (width === '75%') {
      return Math.ceil((effectiveColumns / 4) * 3); // Three fourths width
    }
    
    // Default to 1 column if no width specified
    return 1;
  };

  const renderFields = (fieldsToRender: typeof fields, itemIndex?: number) => {
    // Filter and sort fields (excluding hidden/inactive) to ensure correct order
    const visibleFields = fieldsToRender
      .filter(
        (field) =>
          field &&
          !field.hidden &&
          !(field as any).layout?.hidden &&
          !field.inactive &&
          !isFormFieldHiddenInAdMode(field) &&
          !systemSectionFieldNames?.has(field.name)
      )
      .sort((a, b) => {
        const orderA = a.order ?? 999;
        const orderB = b.order ?? 999;
        return orderA - orderB;
      });

    return (
      <>
        {visibleFields.map((field, index) => {

          // Build name/value/error/touched for normal vs repeating sections
          const isItem = itemIndex !== undefined && isRepeatingSection;

          const fieldName = isItem 
            ? `${section.id}[${itemIndex}].${field.name}`
            : field.name;

          const ctUi = contentTypeFieldUi?.[fieldName] ?? contentTypeFieldUi?.[field.name];
          const hasExplicitCtFieldRule =
            Boolean(contentTypeExplicitFieldRule?.[fieldName]) ||
            Boolean(contentTypeExplicitFieldRule?.[field.name]) ||
            Boolean(field.id && contentTypeExplicitFieldRule?.[field.id]);
          const hasHighlightRule =
            Boolean(highlightedFieldRuleMap?.[fieldName]) ||
            Boolean(highlightedFieldRuleMap?.[field.name]);
          const showFieldRuleAmberChrome =
            (Boolean(contentTypeEditorChrome) && hasExplicitCtFieldRule) || hasHighlightRule;
          const fieldHeading =
            resolveDisplayedFieldLabel(field, schema, language, defaultLang) ||
            resolveSchemaFieldLabel(field, language, defaultLang) ||
            resolveDisplayLabel(field.label, language, defaultLang) ||
            field.name;

          // Calculate column span for this field (needed for hidden + visible rows)
          const colSpan = getColSpan(field);
          const colSpanClass = getFormSectionFieldColSpanClass(colSpan, effectiveColumns);

          if (ctUi?.hidden) {
            if (!contentTypeEditorChrome) {
              return <React.Fragment key={field.id} />;
            }
            return (
              <div
                key={field.id}
                className={cn(
                  'space-y-2',
                  colSpanClass,
                  (field as any).layout?.rowSpan && `row-span-${(field as any).layout.rowSpan}`
                )}
                style={{ order: field.order ?? (field as any).layout?.order }}
              >
                <div className="relative w-full pe-8">
                  <FieldContentTypeSettingsButton
                    chrome={contentTypeEditorChrome}
                    fieldId={field.id}
                    disabled={disabled}
                  />
                  <div
                    className={cn(
                      'flex items-start gap-2 rounded-lg px-3 py-2',
                      hasExplicitCtFieldRule
                        ? 'border border-dashed border-amber-500 dark:border-amber-300/90 bg-amber-50/45 dark:bg-amber-950/30'
                        : 'border border-amber-200/90 dark:border-amber-800/55 bg-amber-50/30 dark:bg-amber-950/20',
                    )}
                  >
                    <ContentTypeRulePreviewIcons
                      ruleType={ctUi?.ruleType ?? 'hidden'}
                      showRuleRequiredAsterisk={Boolean(ctUi?.showRuleRequiredInChrome)}
                    />
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-medium text-amber-950 dark:text-amber-100/90 truncate" dir="auto">
                        {fieldHeading}
                      </p>
                      <p className="text-[11px] text-amber-800/80 dark:text-amber-200/65">{hiddenFieldHint}</p>
                    </div>
                  </div>
                </div>
              </div>
            );
          }

          // Safe access helpers for nested structures
          const nestedValues = (values as any) || {};
          const nestedErrors = (errors as any) || {};
          const nestedTouched = (touched as any) || {};

          let fieldValue = isItem 
            ? nestedValues?.[section.id]?.[itemIndex]?.[field.name]
            : nestedValues?.[field.name];
          
          // Use defaultValue if value is undefined, null, or empty string
          if ((fieldValue === undefined || fieldValue === null || fieldValue === '') && hasDefinedFieldDefaultValue(field.defaultValue)) {
            fieldValue = field.defaultValue;
          }

          const fieldError = isItem 
            ? (nestedErrors?.[section.id]?.[itemIndex]?.[field.name] 
                || nestedErrors?.[`${section.id}[${itemIndex}].${field.name}`])
            : nestedErrors?.[field.name];

          const fieldTouched = isItem 
            ? Boolean(
                nestedTouched?.[section.id]?.[itemIndex]?.[field.name] 
                || nestedTouched?.[`${section.id}[${itemIndex}].${field.name}`]
              )
            : Boolean(nestedTouched?.[field.name]);

          const effectiveRequired = ctUi?.required ?? field.validation?.required ?? false;
          const effectiveMaxItems =
            typeof ctUi?.maxItems === 'number'
              ? ctUi.maxItems
              : field.validation?.maxItems;
          const lockWhenHasDefaultValue =
            (field as any).readOnlyWhenDefaultValue === true ||
            (field as any).disabledWhenDefaultValue === true;
          const hasCurrentValue =
            !(fieldValue === undefined || fieldValue === null || fieldValue === '' || (Array.isArray(fieldValue) && fieldValue.length === 0));
          const fieldForFactory = {
            ...field,
            validation: {
              ...(field.validation ?? {}),
              ...(effectiveMaxItems !== undefined ? { maxItems: effectiveMaxItems } : {}),
            },
            maxItems: effectiveMaxItems,
            readonly:
              Boolean((field as any).readonly) ||
              Boolean((field as any).readOnly) ||
              Boolean(ctUi?.readonly) ||
              (lockWhenHasDefaultValue && hasCurrentValue),
            readOnly:
              Boolean((field as any).readOnly) ||
              Boolean((field as any).readonly) ||
              Boolean(ctUi?.readonly) ||
              (lockWhenHasDefaultValue && hasCurrentValue),
          };

          const hasAnnotation =
            Array.isArray(annotatedFields) && annotatedFields.includes(fieldName);

          return (
            <div
              key={field.id}
              className={cn(
                'space-y-2',
                colSpanClass,
                (field as any).layout?.rowSpan && `row-span-${(field as any).layout.rowSpan}`
              )}
              style={{ order: field.order ?? (field as any).layout?.order }}
            >
              <div
                data-form-field={fieldName}
                className={cn(
                  annotationMode ? 'cursor-target w-full rounded-lg transition-shadow' : 'w-full',
                  annotationMode &&
                    'hover:outline hover:outline-2 hover:outline-slate-500/70 dark:hover:outline-slate-400/60 hover:outline-offset-2',
                  contentTypeEditorChrome && 'relative pe-8',
                  showFieldRuleAmberChrome &&
                    'rounded-lg border border-dashed border-amber-500 dark:border-amber-300/90 p-1 -m-0.5',
                )}
                {...(annotationMode && onElementClick
                  ? {
                      'data-field-id': fieldName,
                      onClick: (e: React.MouseEvent) => {
                        const target = e.target as HTMLElement | null;
                        const labelEl = target?.closest('[data-annotation-label="true"]');
                        if (!labelEl) {
                          return;
                        }
                        e.stopPropagation();
                        onElementClick(fieldName, (field as any).label);
                      },
                    }
                  : {})}
              >
                <FieldContentTypeSettingsButton
                  chrome={contentTypeEditorChrome}
                  fieldId={field.id}
                  disabled={disabled}
                />
                {showFieldRuleAmberChrome && ctUi?.ruleType ? (
                  <div className="mb-1 flex items-center gap-1.5">
                    <ContentTypeRulePreviewIcons
                      ruleType={ctUi.ruleType}
                      showRuleRequiredAsterisk={Boolean(ctUi.showRuleRequiredInChrome)}
                    />
                  </div>
                ) : null}
                <FormElementFactory
                  field={fieldForFactory as any}
                  value={fieldValue}
                  error={fieldError}
                  touched={fieldTouched}
                  onChange={(value) => onChange(fieldName, value)}
                  onBlur={() => onBlur(fieldName)}
                  onFocus={() => onFocus(fieldName)}
                  disabled={
                    disabled ||
                    field.disabled ||
                    isNotApplicable ||
                    Boolean((fieldForFactory as any).readonly) ||
                    Boolean((fieldForFactory as any).readOnly)
                  }
                  required={effectiveRequired}
                  hasAnnotation={hasAnnotation}
                  formData={
                    isItem
                      ? (nestedValues?.[section.id]?.[itemIndex] as Record<string, unknown> | undefined)
                      : (nestedValues as Record<string, unknown>)
                  }
                />
              </div>
            </div>
          );
        })}
      </>
    );
  };

  const restoreRelationListSnapshot = React.useCallback(
    (snapshot: { relations: DataRelation[]; relatedEntities: any[] }) => {
      setRelations(snapshot.relations);
      setRelatedEntities(snapshot.relatedEntities);
    },
    [],
  );

  const removeRelationFromLocalState = React.useCallback((relation: DataRelation) => {
    const targetId = relation.targetId != null ? String(relation.targetId) : '';
    setRelations((prev) => prev.filter((r) => r.id !== relation.id));
    if (targetId) {
      setRelatedEntities((prev) => prev.filter((entity) => String(entity?.id ?? '') !== targetId));
    }
  }, []);

  // Optimistic delete: update list immediately, persist via API, rollback on failure (no full refetch).
  const handleRemoveRelation = async (relationId: string) => {
    const relation = relations.find((r) => r.id === relationId);
    if (!relation) {
      setDeleteConfirmDialog({ open: false, relationId: null });
      return;
    }

    const deleteType = section.repeatingConfig?.deleteType || 'itemAndRelation';
    const snapshot = { relations: [...relations], relatedEntities: [...relatedEntities] };

    setDeleteConfirmDialog({ open: false, relationId: null });
    removeRelationFromLocalState(relation);

    try {
      const relationResponse = await apiRequest(`/api/relations/${relationId}`, {
        method: 'DELETE',
        callerName: 'AccordionFormSection.removeRelation',
      });

      if (!relationResponse.success) {
        restoreRelationListSnapshot(snapshot);
        toast.error('Failed to remove item', {
          description: relationResponse.error || 'Could not delete the relation.',
        });
        return;
      }

      if (deleteType === 'itemAndRelation' && targetSchema) {
        const itemResponse = await apiRequest(`/api/data/${targetSchema}/${relation.targetId}`, {
          method: 'DELETE',
          headers: crudSourceRequestHeaders,
          callerName: 'AccordionFormSection.removeRelation.deleteTarget',
        });

        if (!itemResponse.success) {
          loggingCustom(LogType.CLIENT_LOG, 'error', `Failed to delete target item: ${itemResponse.error}`);
          toast.warning('Relation removed', {
            description: 'The link was removed but the related record could not be deleted.',
          });
        }
      }
    } catch (error) {
      restoreRelationListSnapshot(snapshot);
      loggingCustom(LogType.CLIENT_LOG, 'error', `Error removing relation: ${error instanceof Error ? error.message : String(error)}`);
      toast.error('Failed to remove item', {
        description: error instanceof Error ? error.message : 'An unexpected error occurred.',
      });
    }
  };
  
  // Handler to open delete confirmation
  const handleDeleteClick = (relationId: string, e?: React.MouseEvent) => {
    if (disabled) return;
    if (e && typeof e.preventDefault === 'function') {
      e.preventDefault();
    }
    if (e && typeof e.stopPropagation === 'function') {
      e.stopPropagation();
    }
    setDeleteConfirmDialog({ open: true, relationId });
  };

  // Handler for editing a related entity
  const handleEditEntity = (entityId: string, relationId: string) => {
    if (disabled) return;
    if (
      sectionEditQuickAction &&
      currentEntityId &&
      executeRepeatingSectionEditUrl(
        sectionEditQuickAction,
        schema,
        {
          ...(values && typeof values === 'object' ? values : {}),
          id: currentEntityId,
        } as Record<string, unknown>,
        { id: entityId },
        { routerPush: (url) => router.push(url) },
      )
    ) {
      return;
    }
    setEditEntityId(entityId);
    setEditRelationId(relationId);
  };

  const getRelatedEntityViewHref = (entityId: string | null | undefined) => {
    const schemaId = targetSchema ?? targetSchemaData?.id;
    if (!entityId || !schemaId) return undefined;
    return `/page/${schemaId}/${encodeURIComponent(String(entityId))}?showBack=true`;
  };

  const navigateToRelatedEntityPage = (entityId: string | null | undefined) => {
    const href = getRelatedEntityViewHref(entityId);
    if (href) router.push(href);
  };

  const canShowHierarchyView = targetSchemaData?.allowHierarchicalParent === true;
  const relationSectionViews = React.useMemo((): AccordionRelationViewMode[] => {
    // Hierarchical related schemas: hierarchy + table only (no card/list).
    return canShowHierarchyView
      ? ['hierarchy', 'table']
      : ['table', 'list', 'grid'];
  }, [canShowHierarchyView]);

  React.useEffect(() => {
    if (!canShowHierarchyView && sectionView === 'hierarchy') {
      setSectionView('table');
      return;
    }
    if (canShowHierarchyView && (sectionView === 'list' || sectionView === 'grid')) {
      setSectionView('hierarchy');
    }
  }, [canShowHierarchyView, sectionView]);

  const handleHierarchyAddChild = React.useCallback(
    (parentEntity: any | null) => {
      if (!currentEntityId) {
        toast.info(getT(TRANSLATION_KEYS.MESSAGE_SAVE_FIRST_BEFORE_ADDING_RELATED, language, defaultLang));
        return;
      }
      setHierarchyCreateParent(parentEntity);
      setIsHierarchyCreateOpen(true);
    },
    [currentEntityId, language, defaultLang],
  );

  const handleHierarchyCreateSuccess = React.useCallback(
    async (createdEntity: any) => {
      setIsHierarchyCreateOpen(false);
      setHierarchyCreateParent(null);
      const newEntityId = createdEntity?.id || createdEntity?.data?.id;
      if (!currentEntityId || !newEntityId || !targetSchema || !relationTypeId) {
        await fetchRelations();
        return;
      }
      try {
        const relationResponse = await apiRequest('/api/relations', {
          method: 'POST',
          body: {
            sourceSchema: sourceSchemaId,
            sourceId: currentEntityId,
            targetSchema,
            targetId: newEntityId,
            relationTypeId,
          },
          callerName: 'AccordionFormSection.hierarchyCreateChild',
        });
        if (!relationResponse.success) {
          toast.error('Item was created but could not be linked to this group.');
        }
      } catch (error) {
        loggingCustom(
          LogType.CLIENT_LOG,
          'error',
          `Error linking hierarchy child: ${error instanceof Error ? error.message : String(error)}`,
        );
        toast.error('Item was created but could not be linked to this group.');
      }
      await fetchRelations();
    },
    [currentEntityId, fetchRelations, relationTypeId, sourceSchemaId, targetSchema],
  );

  const getRelationEntityCardHandlers = (
    relation: DataRelation | undefined,
    isPendingAdded: boolean,
  ) => ({
    onViewDetail: (data: { id?: string }) => navigateToRelatedEntityPage((data as { id?: string })?.id),
    onEdit: disabled
      ? undefined
      : (data: { id?: string }) => {
          const id = (data as { id?: string })?.id;
          if (!id) return;
          if (relation) handleEditEntity(String(id), relation.id);
          else handleEditEntity(String(id), '');
        },
    onDelete: disabled
      ? undefined
      : (data: { id?: string }) => {
          const id = (data as { id?: string })?.id;
          if (relation) handleDeleteClick(relation.id, {} as React.MouseEvent);
          else if (onRemovePending && id) onRemovePending(section.id, String(id), isPendingAdded);
        },
  });

  const renderRelationEntityActionsMenu = (
    relation: DataRelation | undefined,
    entityId: string | null | undefined,
    isPendingAdded: boolean,
  ) => {
    const isPending = !relation;
    const viewHref = getRelatedEntityViewHref(entityId);
    if (relation && entityId) {
      return (
        <RelationActionCell
          itemId={entityId}
          relationId={relation.id}
          schemaId={targetSchema}
          permissions={targetSchemaData?.permissions}
          onView={() => navigateToRelatedEntityPage(entityId)}
          onEdit={
            disabled
              ? undefined
              : () => handleEditEntity(String(entityId), relation.id)
          }
          onDeleteClick={
            disabled
              ? undefined
              : (relationId) => handleDeleteClick(String(relationId))
          }
          allowSetIsCurrent={
            !disabled && section.repeatingConfig?.allowEdgeIsCurrent === true
          }
          isCurrent={relation.isCurrent === true}
          onSetIsCurrent={disabled ? undefined : fetchRelations}
        />
      );
    }
    return (
      <HierarchyActionsMenu
        stopPropagation
        outOfEllipsis={disabled ? ['view'] : ['view', 'edit']}
        minimalButtons
        permissions={targetSchemaData?.permissions}
        viewHref={viewHref ?? undefined}
        onView={entityId ? () => navigateToRelatedEntityPage(entityId) : undefined}
        onEdit={
          disabled || !entityId
            ? undefined
            : () => {
                handleEditEntity(String(entityId), '');
              }
        }
        onDelete={
          disabled || !onRemovePending || !isPending
            ? undefined
            : () => {
                if (entityId) {
                  onRemovePending(section.id, String(entityId), isPendingAdded);
                }
              }
        }
      />
    );
  };

  // Handler for selecting an item from popup picker
  const handleSelectFromPicker = async (selectedItems: NormalizedOption[], rawItems: any[]) => {
    if (!currentEntityId && !onAddPendingSelected) {
      toast.error('Cannot create relation', {
        description: 'Source entity ID is missing. Please save the form first.',
      });
      setIsPickerOpen(false);
      return;
    }
    if (!relationTypeId || !targetSchema) {
      toast.error('Cannot create relation', {
        description: 'Relation type or target schema is not configured for this section.',
      });
      setIsPickerOpen(false);
      return;
    }

    const normalizedSelections = Array.isArray(selectedItems) ? selectedItems : [];
    const selectionIds = normalizedSelections.map((s) => s?.id).filter((id): id is string => Boolean(id));
    const rawItemIds = Array.isArray(rawItems) ? rawItems.map((item) => item?.id).filter((id): id is string => Boolean(id)) : [];
    const allCandidateIds = Array.from(new Set([...selectionIds, ...rawItemIds]));

    const existingRelationKeys = new Set(
      relations.map((r) => `${r.sourceSchema}:${r.sourceId}:${r.targetSchema}:${r.targetId}:${r.relationTypeId}`)
    );
    const inPendingSelected = new Set([...(pendingSelectedIds || [])]);
    const toCreateIds = allCandidateIds.filter((targetId) => {
      if (!currentEntityId) return true;
      const relationKey = `${sourceSchemaId}:${currentEntityId}:${targetSchema}:${targetId}:${relationTypeId}`;
      return !existingRelationKeys.has(relationKey) && !inPendingSelected.has(targetId);
    });

    const skippedCount = allCandidateIds.length - toCreateIds.length;
    if (toCreateIds.length === 0) {
      toast.info('Relations already exist', {
        description: skippedCount === 1
          ? 'This item is already linked or pending.'
          : `All ${skippedCount} selected items are already linked or pending.`,
      });
      setIsPickerOpen(false);
      return;
    }

    if (onAddPendingSelected) {
      const rawById: Record<string, any> = {};
      (Array.isArray(rawItems) ? rawItems : []).forEach((r) => {
        if (r?.id != null) rawById[String(r.id)] = r;
      });
      const entities = toCreateIds.map((id) => rawById[id] ?? { id });
      onAddPendingSelected(section.id, toCreateIds, entities);
      toast.success('Items added', {
        description: `${toCreateIds.length} item(s) will be linked when you save the form.`,
      });
      setIsPickerOpen(false);
      return;
    }

    try {
      const operations = toCreateIds.map((targetId) =>
        apiRequest('/api/relations', {
          method: 'POST',
          body: {
            sourceSchema: sourceSchemaId,
            sourceId: currentEntityId,
            targetSchema: targetSchema,
            targetId,
            relationTypeId,
          },
          callerName: 'AccordionFormSection.createRelationsFromPicker',
        })
      );
      const results = await Promise.all(operations);
      const successCount = results.filter((r) => r?.success).length;
      const failureCount = results.filter((r) => !r?.success).length;
      if (failureCount > 0) {
        toast.warning('Partial success', {
          description: `Created ${successCount}, ${failureCount} failed.`,
        });
      } else {
        toast.success('Relations created', {
          description: `Successfully linked ${successCount} item(s).`,
        });
      }
      await fetchRelations();
    } catch (error) {
      loggingCustom(LogType.CLIENT_LOG, 'error', `Error creating relation from picker: ${error instanceof Error ? error.message : String(error)}`);
      toast.error('Error creating relation', {
        description: error instanceof Error ? error.message : 'An unexpected error occurred.',
      });
    } finally {
      setIsPickerOpen(false);
    }
  };

  // Get already selected IDs to exclude from picker (includes pending)
  const selectedIds = React.useMemo(() => {
    const fromRels = relations.map(r => r.targetId);
    const fromPending = [...(pendingSelectedIds || []), ...(pendingAddedIds || [])];
    return Array.from(new Set([...fromRels, ...fromPending]));
  }, [relations, pendingSelectedIds, pendingAddedIds]);
  const shouldExcludeIds = section.repeatingConfig?.isUnique === true;

  const itemsToDisplayMerged = React.useMemo(() => {
    return [...relatedEntities, ...pendingSelectedEntitiesList, ...pendingAddedEntitiesList];
  }, [relatedEntities, pendingSelectedEntitiesList, pendingAddedEntitiesList]);

  const canEnterReorderMode = Boolean(
    isRelationBased &&
      section.repeatingConfig?.allowReorder === true &&
      !disabled &&
      currentEntityId &&
      relatedEntities.length > 0 &&
      !isNotApplicable,
  );

  const enterReorderMode = React.useCallback(() => {
    if (!canEnterReorderMode) return;
    setReorderItems(
      buildAccordionReorderItems({
        entities: relatedEntities,
        targetSchemaData,
        targetSchema,
      }),
    );
    setIsReorderMode(true);
  }, [canEnterReorderMode, relatedEntities, targetSchemaData, targetSchema]);

  const exitReorderMode = React.useCallback(() => {
    setIsReorderMode(false);
    setReorderItems([]);
    setIsSavingReorder(false);
  }, []);

  const saveReorderMode = React.useCallback(async () => {
    if (!currentEntityId || !relationTypeId || reorderItems.length === 0) {
      return;
    }
    setIsSavingReorder(true);
    try {
      const response = await apiRequest(
        `/api/relations/reorder/${encodeURIComponent(sourceSchemaId)}/${encodeURIComponent(String(currentEntityId))}`,
        {
          method: 'POST',
          body: {
            relationTypeId,
            sectionId: section.id,
            edgeIds: reorderItems.map((item) => item.edgeId),
          },
          callerName: 'AccordionFormSection.saveReorderMode',
        },
      );
      if (!response?.success) {
        throw new Error(
          typeof response?.error === 'string'
            ? response.error
            : 'Failed to save relation order',
        );
      }
      toast.success(getT(TRANSLATION_KEYS.TOAST_ORDER_SAVED, language, defaultLang));
      exitReorderMode();
      await fetchRelations();
    } catch (error) {
      loggingCustom(
        LogType.CLIENT_LOG,
        'error',
        `Error saving relation reorder: ${error instanceof Error ? error.message : String(error)}`,
      );
      toast.error(getT(TRANSLATION_KEYS.TOAST_FAILED_TO_SAVE_ORDER, language, defaultLang), {
        description:
          error instanceof Error
            ? error.message
            : getT(TRANSLATION_KEYS.MESSAGE_UNEXPECTED_ERROR, language, defaultLang),
      });
    } finally {
      setIsSavingReorder(false);
    }
  }, [
    currentEntityId,
    relationTypeId,
    reorderItems,
    sourceSchemaId,
    section.id,
    exitReorderMode,
    fetchRelations,
    language,
    defaultLang,
  ]);

  // Helper function to check if section has any items/values
  const hasSectionItems = (): boolean => {
    if (isRelationBased) {
      return itemsToDisplayMerged.length > 0;
    }
    
    // For non-relation-based repeating sections, check if there are any items
    if (isRepeatingSection && !isRelationBased) {
      return (repeatingItems || []).length > 0;
    }
    
    // For regular sections, check if any field has a non-empty value
    const nestedValues = (values as any) || {};
    return fields.some(field => {
      const fieldValue = nestedValues[field.name];
      // Consider value as non-empty if it's not null, undefined, or empty string
      return fieldValue !== null && fieldValue !== undefined && fieldValue !== '';
    });
  };

  // Handler for N.A switch toggle
  const handleNAToggle = (checked: boolean) => {
    if (checked) {
      // If section has no items, enable N.A directly without confirmation
      if (!hasSectionItems()) {
        handleNAEnable();
      } else {
        // Show confirmation dialog when enabling N.A (only if section has items)
        setNaConfirmDialog({ open: true, willEnable: true });
      }
    } else {
      // Disable N.A immediately (no confirmation needed)
      handleNADisable();
    }
  };

  // Handler for disabling N.A (no confirmation needed)
  const handleNADisable = () => {
    // Update sections array in form values
    const currentSections = Array.isArray(values?.sections) ? [...values.sections] : [];
    const existingIndex = currentSections.findIndex((s: any) => s.sectionId === section.id);
    
    // Remove N.A entry
    if (existingIndex >= 0) {
      currentSections.splice(existingIndex, 1);
    }
    
    // Update sections array
    onChange('sections', currentSections.length > 0 ? currentSections : undefined);
  };

  // Handler for enabling N.A (called directly when section is empty, or after confirmation)
  const handleNAEnable = async () => {
    // Update sections array in form values
    const currentSections = Array.isArray(values?.sections) ? [...values.sections] : [];
    const existingIndex = currentSections.findIndex((s: any) => s.sectionId === section.id);
    
    // Enable N.A
    if (existingIndex >= 0) {
      currentSections[existingIndex] = { sectionId: section.id, isNA: true };
    } else {
      currentSections.push({ sectionId: section.id, isNA: true });
    }
    
    // Update sections array
    onChange('sections', currentSections);
    
    // Force collapse accordion
    if (onToggleExpanded && isExpanded) {
      onToggleExpanded();
    } else if (!onToggleExpanded) {
      setInternalIsExpanded(false);
    }
    
    // Clear all field values in the section
    fields.forEach(field => {
      const fieldName = field.name;
      onChange(fieldName, null);
    });
    
    // For relation-based sections, handle deletion based on deleteType
    if (isRelationBased && relations.length > 0) {
      const deleteType = section.repeatingConfig?.deleteType || 'itemAndRelation';
      
      // Delete all relations for this section
      for (const relation of relations) {
        try {
          // First, delete the relation
          const relationResponse = await apiRequest(`/api/relations/${relation.id}`, {
            method: 'DELETE',
          });
          
          if (relationResponse.success) {
            // If deleteType is 'itemAndRelation', also delete the target item
            if (deleteType === 'itemAndRelation' && relation && targetSchema) {
              const itemResponse = await apiRequest(`/api/data/${targetSchema}/${relation.targetId}`, {
                method: 'DELETE',
                headers: crudSourceRequestHeaders,
              });
              
              if (!itemResponse.success) {
                loggingCustom(LogType.CLIENT_LOG, 'error', `Failed to delete target item: ${itemResponse.error}`);
              }
            }
          }
        } catch (error) {
          loggingCustom(LogType.CLIENT_LOG, 'error', `Error removing relation for N.A: ${error instanceof Error ? error.message : String(error)}`);
        }
      }
      
      // Refresh relations to get updated data
      fetchRelations();
    }
    
    // Clear repeating section items if it's a non-relation-based repeating section
    if (isRepeatingSection && !isRelationBased && repeatingItems && repeatingItems.length > 0) {
      // Remove all items
      for (let i = repeatingItems.length - 1; i >= 0; i--) {
        onRemoveRepeatingItem?.(i);
      }
    }
  };

  // Handler for N.A confirmation (when enabling with items present)
  const handleNAConfirm = async (confirmed: boolean) => {
    setNaConfirmDialog({ open: false, willEnable: false });
    
    if (!confirmed) {
      return;
    }

    // Enable N.A (same logic as handleNAEnable)
    await handleNAEnable();
  };

  // Render entity summary (for relation-based sections) - Beautiful card UI
  const renderEntitySummary = (entity: any, index: number, actionButtons?: React.ReactNode) => {
    if (!targetSchemaData) {
      // Fallback if schema not loaded yet
      const displayField = entity.name || entity.title || entity.id || `Item ${index + 1}`;
      return (
        <div className="flex items-center justify-between gap-2">
          <div className="text-sm text-slate-900 dark:text-slate-100">
            {displayField}
          </div>
          {actionButtons && (
            <div className="flex gap-1">
              {actionButtons}
            </div>
          )}
        </div>
      );
    }

    // Extract data similar to DynamicCardRenderer
    const rawTitle = getValueByRole(targetSchemaData, entity, 'title') || entity.name || `Item ${index + 1}`;
    // Get subtitle value(s) - concatenate multiple fields with same role using |
    const rawSubtitle = getValueByRole(targetSchemaData, entity, 'subtitle') || entity.email || '';

    // Ensure title is never just a bare id – prefer meaningful fallback
    const title =
      (typeof rawTitle === 'string' && rawTitle.trim() && rawTitle !== String((entity as any)?.id))
        ? rawTitle
        : (targetSchemaData.singular_name
            ? `${targetSchemaData.singular_name} ${index + 1}`
            : `Item ${index + 1}`);

    const subtitle = rawSubtitle;
    const statusField = getSingleValueByRole(targetSchemaData, entity, 'status') || entity.status || '';
    const ratingField = getSingleValueByRole(targetSchemaData, entity, 'rating') || entity.rating || 0;
    
    // Check if description role exists in schema OR if any field label contains "description"
    const hasDescriptionRole = targetSchemaData?.fields?.some(field => 
      field.role === 'description' || 
      (field.label && typeof field.label === 'string' && field.label.toLowerCase().includes('description'))
    ) || false;
    
    // Get description value(s) - concatenate multiple fields with same role using |
    let descriptionValue: any = null;
    if (hasDescriptionRole) {
      // First try to get by role (concatenates multiple fields with |)
      const roleBasedDescription = getValueByRole(targetSchemaData, entity, 'description');
      if (roleBasedDescription != null && typeof roleBasedDescription === 'string' && roleBasedDescription.trim() !== '') {
        descriptionValue = roleBasedDescription;
      } else {
        // If not found by role, find by field label containing "description"
        if (targetSchemaData?.fields) {
          const descriptionFields = targetSchemaData.fields.filter(field => 
            field.label && 
            typeof field.label === 'string' && 
            field.label.toLowerCase().includes('description') &&
            !field.role // Only if it doesn't already have a role
          );
          if (descriptionFields.length > 0) {
            const values = descriptionFields
              .map(field => entity[field.name])
              .filter(val => val !== undefined && val !== null && val !== '');
            if (values.length > 0) {
              descriptionValue = values.join(' | ');
            }
          }
        }
      }
    }
    
    const description = descriptionValue && (typeof descriptionValue === 'string' ? descriptionValue.trim() !== '' : descriptionValue != null) 
      ? (typeof descriptionValue === 'string' ? descriptionValue : String(descriptionValue))
      : null;
    
    // Get badge fields
    const badgeFields = getFieldsByRole(targetSchemaData, 'badge');
    const allBadgeValues: any[] = [];
    const allOptions = new Map<string, any>();
    let combinedBadgeField: any = null;

    badgeFields.forEach(field => {
      const value = entity[field.name];
      if (value && Array.isArray(value)) {
        allBadgeValues.push(...value);
      }
      if (field.options && Array.isArray(field.options)) {
        field.options.forEach((opt: any) => {
          if (!allOptions.has(opt.value)) {
            allOptions.set(opt.value, opt);
          }
        });
      }
      if (!combinedBadgeField && field) {
        combinedBadgeField = { ...field, options: Array.from(allOptions.values()) };
      }
    });

    if (combinedBadgeField && allOptions.size > 0) {
      combinedBadgeField.options = Array.from(allOptions.values());
    }

    const badgeValues = allBadgeValues.length > 0
      ? allBadgeValues
      : (getArrayValuesByRole(targetSchemaData, entity, 'badge') || []);

    // Find status field options
    const statusFieldDef = targetSchemaData.fields?.find(f => f.role === 'status');
    const statusOptions = statusFieldDef?.options;
    const hasRatingField = targetSchemaData.fields?.some(f => f.role === 'rating') || false;
    const hasStatusField = targetSchemaData.fields?.some(f => f.role === 'status') || false;
    const hasCodeField = schemaHasCodeDisplay(targetSchemaData);
    const codeField = resolveEntityCodeDisplayValue(targetSchemaData, entity);

    return (
      <div className="flex items-start justify-between gap-2 w-full">
        {/* Left side: Avatar, Title, Subtitle */}
        <div className="flex items-start gap-2 flex-1 min-w-0">
          <RoleBasedAvatar
            schema={targetSchemaData}
            data={entity}
            size="sm"
            showBorder={true}
            showShadow={true}
            className="shrink-0"
          />
          
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-1.5 flex-wrap">
              {/* Code Badge */}
              {hasCodeField && codeField && (
                <CodeBadge code={codeField} />
              )}
              <h4 className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate flex-1 min-w-0 leading-relaxed">
                {title}
              </h4>
            </div>
            {subtitle && (
              <p className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5 leading-relaxed">
                {subtitle}
              </p>
            )}
            {description && (
              <p dir="auto" className="w-full text-xs text-slate-600 dark:text-slate-400 mt-1 line-clamp-2">
                {description}
              </p>
            )}
            
            {/* Badges */}
            {combinedBadgeField && badgeValues.length > 0 && (
              <div className="mt-1.5">
                <BadgeViewer
                  field={combinedBadgeField}
                  value={badgeValues}
                  maxBadges={2}
                  badgeVariant="outline"
                  animate={false}
                />
              </div>
            )}
          </div>
        </div>
        
        {/* Right side: Buttons, Rating and Status */}
        <div className="flex items-start gap-1.5 shrink-0">
          {actionButtons && (
            <div className="flex gap-1">
              {actionButtons}
            </div>
          )}
          
          {/* Rating and Status */}
          <div className="flex flex-col items-end gap-1">
            {hasRatingField && (
              <Rating
                value={Number(ratingField) || 0}
                size="sm"
                showValue={true}
              />
            )}
            {hasStatusField && statusField && (() => {
              const badgeConfig = getBadgeConfig(statusField, statusOptions);
              return (
                <Badge variant={mapBadgeColorToVariant(badgeConfig.color)} className="flex items-center gap-1 px-1.5 py-0.5 text-xs">
                  {badgeConfig.icon && <IconRenderer iconName={badgeConfig.icon} className="h-3 w-3" />}
                  <span>{badgeConfig.label}</span>
                </Badge>
              );
            })()}
          </div>
        </div>
      </div>
    );
  };

  if (contentTypeSectionHidden) {
    if (!contentTypeEditorChrome) {
      return null;
    }
    return (
      <Card
        dir={isRtl ? 'rtl' : undefined}
        className={cn(
          'rounded-2xl border border-dashed border-amber-500 dark:border-amber-300/90',
          'bg-amber-50/45 dark:bg-amber-950/30 overflow-visible',
        )}
      >
        <CardHeader className="py-4 px-6">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              {contentTypeSectionRulePreview ? (
                <ContentTypeRulePreviewIcons
                  ruleType={contentTypeSectionRulePreview.ruleType}
                  showRuleRequiredAsterisk={contentTypeSectionRulePreview.ruleRequired}
                />
              ) : (
                <EyeOff className="h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" aria-hidden />
              )}
              <div className="min-w-0">
                <CardTitle dir="auto" className="text-sm font-medium text-amber-950 dark:text-amber-100/90 truncate">
                  {title}
                </CardTitle>
                <p className="text-xs text-amber-900/75 dark:text-amber-200/70 mt-0.5">{hiddenSectionHint}</p>
              </div>
            </div>
            <SectionContentTypeSettingsButton
              chrome={contentTypeEditorChrome}
              sectionId={section.id}
              disabled={disabled}
            />
          </div>
        </CardHeader>
      </Card>
    );
  }

  if (isRepeatingSection) {
    // For relation-based sections
    if (isRelationBased) {
      const itemsToDisplay = itemsToDisplayMerged;
      const itemsCount = itemsToDisplay.length;
      const headerSectionMessage = displaySectionError;
      const maxItems = section.repeatingConfig?.maxItems;
      const canAddMore = maxItems === undefined || maxItems === 0 || itemsCount < maxItems;

      const relationItemsDisplay = isReorderMode ? (
        <AccordionRelationReorderList
          items={reorderItems}
          onChangeOrder={setReorderItems}
          saving={isSavingReorder}
          targetSchemaData={targetSchemaData}
          targetSchema={targetSchema}
        />
      ) : (
        <AccordionRelationItemsDisplay
          items={itemsToDisplay}
          relations={relations}
          targetSchemaData={targetSchemaData}
          targetSchema={targetSchema}
          sectionId={section.id}
          sectionView={sectionView}
          containerClass={repeatingItemsContainerClass}
          pendingAddedIds={pendingAddedIds}
          isLoading={isLoadingRelations}
          isLoadingTargetSchema={isLoadingTargetSchema}
          onRemovePending={onRemovePending}
          getRelationEntityCardHandlers={getRelationEntityCardHandlers}
          renderRelationEntityActionsMenu={renderRelationEntityActionsMenu}
          navigateToRelatedEntityPage={navigateToRelatedEntityPage}
          handleEditEntity={handleEditEntity}
          handleDeleteClick={handleDeleteClick}
          getRelatedEntityViewHref={getRelatedEntityViewHref}
          onHierarchyAddChild={
            canShowHierarchyView && !disabled ? handleHierarchyAddChild : undefined
          }
          allowSetIsCurrent={
            !disabled && section.repeatingConfig?.allowEdgeIsCurrent === true
          }
          onSetIsCurrent={disabled ? undefined : fetchRelations}
          mutationsDisabled={disabled}
        />
      );
      
      return (
        <>
      <Card
        dir={isRtl ? 'rtl' : undefined}
        data-form-section={section.id}
        className={cn(
        FORM_SECTION_CARD_CONTAINER_CLASS,
        FORM_SECTION_SHELL,
        styling?.variant === 'minimal' && FORM_SECTION_SHELL_MINIMAL,
        styling?.variant === 'card' && FORM_SECTION_SHELL_CARD,
        'overflow-visible', // Allow dropdowns + nested table scroll
        sectionExplicitRuleClass,
      )}>
            <CardHeader 
              className={cn(
                'px-6 pb-4 pt-4',
                FORM_SECTION_HEADER,
                !isExpanded && FORM_SECTION_HEADER_COLLAPSED,
                isCollapsible && FORM_SECTION_HEADER_INTERACTIVE,
              )}
              onClick={isCollapsible ? toggleExpanded : undefined}
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div className="flex min-w-0 flex-1 items-center gap-1.5">
                    <CardTitle dir="auto" className={cn(
                      FORM_SECTION_TITLE,
                      'leading-snug',
                      isNotApplicable && 'opacity-50',
                    )}>{title}</CardTitle>
                    {contentTypeEditorChrome && contentTypeSectionHasExplicitRule && contentTypeSectionRulePreview ? (
                      <ContentTypeRulePreviewIcons
                        ruleType={contentTypeSectionRulePreview.ruleType}
                        showRuleRequiredAsterisk={contentTypeSectionRulePreview.ruleRequired}
                      />
                    ) : null}
                  </div>
                  <span className={FORM_SECTION_COUNT_CHIP}>
                    {itemsCount}
                  </span>
                  {headerSectionMessage && (
                    <span
                      className="mt-0.5 inline-flex max-w-full items-center gap-1 rounded-2xl border border-red-200 bg-red-50 px-2.5 py-0.5 text-xs text-red-700 dark:border-red-800 dark:bg-red-950/40 dark:text-red-300"
                      role="alert"
                    >
                      <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                      <span className="min-w-0 wrap-break-word">{headerSectionMessage}</span>
                    </span>
                  )}
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      fetchRelations();
                    }}
                    className="h-6 w-6 p-0 text-slate-400 hover:text-blue-500 hover:bg-blue-50"
                    title="Refresh relations"
                  >
                    <RefreshCw className={`h-3 w-3 ${isLoadingRelations ? 'animate-spin' : ''}`} />
                  </Button>
                </div>
                <div className="flex max-w-full flex-wrap items-center justify-end gap-1.5">
                  <SectionContentTypeSettingsButton
                    chrome={contentTypeEditorChrome}
                    sectionId={section.id}
                    disabled={disabled}
                  />
                  {!isReorderMode && (
                    <div
                      onClick={(e) => e.stopPropagation()}
                      className="shrink-0 self-center rounded-full bg-slate-200 p-0 dark:bg-slate-900"
                    >
                      <ViewSwitcher
                        currentView={sectionView}
                        onViewChange={(view) => {
                          if (relationSectionViews.includes(view as AccordionRelationViewMode)) {
                            setSectionView(view as AccordionRelationViewMode);
                          }
                        }}
                        showOnly={relationSectionViews}
                        showHierarchy={canShowHierarchyView}
                        size="sm"
                      />
                    </div>
                  )}
                  {canEnterReorderMode && !isReorderMode && (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        enterReorderMode();
                      }}
                      className="h-8 gap-1.5 text-xs"
                      title={reorderTitle}
                    >
                      <ListOrdered className="h-3.5 w-3.5" />
                      {reorderLabel}
                    </Button>
                  )}
                  {isReorderMode && (
                    <div
                      className="flex items-center gap-1.5"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
                          exitReorderMode();
                        }}
                        disabled={isSavingReorder}
                        className="h-8 gap-1.5 text-xs"
                      >
                        <X className="h-3.5 w-3.5" />
                        {cancelLabel}
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        onClick={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
                          void saveReorderMode();
                        }}
                        disabled={isSavingReorder || reorderItems.length === 0}
                        className="h-8 gap-1.5 text-xs"
                      >
                        <Check className="h-3.5 w-3.5" />
                        {saveOrderLabel}
                      </Button>
                    </div>
                  )}
                  {/* N.A Switch */}
                  {showNotApplicableSwitch && !isReorderMode && (
                    <div 
                      dir="auto"
                      className="flex items-center gap-1.5"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <Switch
                        checked={isNotApplicable}
                        onCheckedChange={handleNAToggle}
                        disabled={disabled}
                        id={`na-switch-${section.id}`}
                      />
                      <Label 
                        htmlFor={`na-switch-${section.id}`}
                        className="text-xs text-slate-600 dark:text-slate-400 cursor-pointer"
                      >
                        N.A
                      </Label>
                    </div>
                  )}
                  {/* Select button for canSelectFromData or mustSelectFromData */}
                  {!isReorderMode && (addType === 'canSelectFromData' || addType === 'mustSelectFromData') && targetSchema && canAddMore && (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        setIsPickerOpen(true);
                      }}
                      disabled={disabled || (!currentEntityId && !onAddPendingSelected) || isNotApplicable}
                      className="h-8 text-xs"
                    >
                      {getT(TRANSLATION_KEYS.TITLE_PICKER_SELECT, language, defaultLang).replace(
                        '{0}',
                        targetSchemaData
                          ? getSchemaTranslatedPluralName(
                              targetSchemaData,
                              language,
                              targetSchemaData.plural_name ||
                                targetSchemaData.singular_name ||
                                targetSchema,
                            ) ||
                            getSchemaTranslatedSingularName(
                              targetSchemaData,
                              language,
                              targetSchemaData.singular_name || targetSchema,
                            )
                          : targetSchema,
                      )}
                    </Button>
                  )}
                  {!isReorderMode &&
                    onBulkAiItemsCreated &&
                    section.repeatingConfig?.enableAddWithAi === true &&
                    targetSchemaData &&
                    addType !== 'mustSelectFromData' &&
                    canAddMore && (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
                          if (!currentEntityId) {
                            toast.error(
                              getT(
                                TRANSLATION_KEYS.MESSAGE_SAVE_FIRST_BEFORE_ADDING_RELATED,
                                language,
                                defaultLang,
                              ),
                            );
                            return;
                          }
                          setIsBulkAiOpen(true);
                        }}
                        disabled={disabled || !currentEntityId || isNotApplicable}
                        className="h-8 gap-1.5 text-xs"
                        title={getT(TRANSLATION_KEYS.BUTTON_FILL_WITH_AI, language, defaultLang)}
                      >
                        <Sparkles className="h-3.5 w-3.5" />
                        <span className="hidden sm:inline">
                          {getT(TRANSLATION_KEYS.BUTTON_FILL_WITH_AI, language, defaultLang)}
                        </span>
                      </Button>
                    )}
                  {isCollapsible && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="p-1 h-6 w-6 hover:bg-slate-200"
                      onClick={(e) => { e.stopPropagation(); toggleExpanded(); }}
                    >
                  {isExpanded ? (
                        <ChevronDown className="h-4 w-4" />
                      ) : isRtl ? (
                        <ChevronLeft className="h-4 w-4" />
                      ) : (
                        <ChevronRight className="h-4 w-4" />
                      )}
                    </Button>
                  )}
                </div>
              </div>
              <div className="flex items-center gap-2 flex-wrap mt-1">
              {description && (
                  <p dir="auto" className="text-xs text-slate-600 dark:text-slate-400">{description}</p>
              )}
                {formattedRelationType && (
                  <Badge
                    variant="outline"
                    size="sm"
                    className="text-xs font-normal bg-slate-50 dark:bg-slate-800/50 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400"
                  >
                    {formattedRelationType}
                  </Badge>
                )}
              </div>
            </CardHeader>
            
            {isCollapsible ? (
              <AnimatePresence>
                {isExpanded && (
                  <motion.div
                    key="relation-section-content"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.12, ease: 'easeOut' }}
                    className="min-w-0"
                  >
                  <CardContent className={cn(FORM_SECTION_CARD_CONTENT_PADDING_CLASS, 'pb-6 min-w-0 overflow-visible')}>
                    <div className="space-y-4">
                      <AnimatePresence mode="wait">
                        {isLoadingRelations ? (
                          <motion.div 
                            key="skeletons"
                            className="space-y-3"
                            initial="hidden"
                            animate="visible"
                            exit="hidden"
                            variants={{
                              visible: {
                                transition: {
                                  staggerChildren: 0.05,
                                },
                              },
                            }}
                          >
                            {[1, 2, 3].map((i) => (
                              <motion.div
                                key={i}
                                className="rounded-xl bg-white dark:bg-slate-800/40 border border-slate-100 dark:border-slate-700 overflow-hidden"
                                variants={{
                                  hidden: { opacity: 0, y: 10 },
                                  visible: { 
                                    opacity: 1, 
                                    y: 0,
                                    transition: {
                                      duration: 0.3,
                                      ease: 'easeOut',
                                    },
                                  },
                                }}
                              >
                                <div className={cn(FORM_SECTION_COMPACT_ITEM_PADDING_X_CLASS, 'py-3')}>
                                  <div className="flex items-start justify-between gap-2 w-full">
                                    {/* Left side: Avatar, Title, Subtitle */}
                                    <div className="flex items-start gap-2 flex-1 min-w-0">
                                      {/* Avatar Skeleton */}
                                      <Skeleton className="h-8 w-8 rounded-full shrink-0" />
                                      
                                      {/* Content */}
                                      <div className="flex-1 min-w-0 space-y-1.5">
                                        <Skeleton className="h-4 w-2/3" />
                                        <Skeleton className="h-3 w-1/2" />
                                      </div>
                                    </div>
                                    
                                    {/* Right side: Buttons, Rating */}
                                    <div className="flex items-start gap-1.5 shrink-0">
                                      {/* Button Skeletons */}
                                      <div className="flex gap-1">
                                        <Skeleton className="h-7 w-7 rounded-full" />
                                        <Skeleton className="h-7 w-7 rounded-full" />
                                      </div>
                                      
                                      {/* Rating Skeleton */}
                                      <Skeleton className="h-4 w-12" />
                                    </div>
                                  </div>
                                </div>
                              </motion.div>
                            ))}
                          </motion.div>
                        ) : itemsCount === 0 ? (
                          <div
                            key="empty"
                            className={cn(FORM_SECTION_EMPTY_WELL, 'py-8 text-center')}
                          >
                            <p className="text-sm">{noItemsAddedYet}</p>
                          </div>
                        ) : (
                        relationItemsDisplay
                        )}
                      </AnimatePresence>

                      {/* Add button - only show if addType is 'addOnly' or 'canSelectFromData' */}
                      {!isReorderMode && showRepeatingAddButton && canAddMore && (
                        <div className="space-y-2">
                          <div className="flex justify-center mb-4">
                            <AddButtonFull
                              label={`${addLabel} ${title}`}
                              onClick={handleRepeatingAddClick}
                              // Create-new needs a saved parent; pending-select does not unlock this.
                              disabled={disabled || !currentEntityId || isNotApplicable}
                              loading={isAddingItem || Boolean(triggeredRepeatingAddAction)}
                            />
                          </div>
                          {addItemError && (
                            <FormAlert
                              type="warning"
                              density="minimal"
                              message={addItemError}
                              dismissible={false}
                            />
                          )}
                          {!currentEntityId && (
                            <FormAlert
                              type="info"
                              density="minimal"
                              message={getTranslationsArray(TRANSLATION_KEYS.MESSAGE_SAVE_FIRST_BEFORE_ADDING_RELATED)}
                              dismissible={false}
                            />
                          )}
                        </div>
                      )}
                    </div>
                  </CardContent>
                </motion.div>
              )}
            </AnimatePresence>
          ) : (
            <CardContent className={cn(FORM_SECTION_CARD_CONTENT_PADDING_CLASS, 'pb-6 min-w-0 overflow-visible')}>
              <div className="space-y-4">
                <AnimatePresence mode="wait">
                  {isLoadingRelations ? (
                    <motion.div 
                      key="skeletons"
                      className="space-y-3"
                      initial="hidden"  
                      animate="visible"
                      exit="hidden"
                      variants={{
                        visible: {
                          transition: {
                            staggerChildren: 0.05,
                          },
                        },
                      }}
                    >
                      {[1, 2, 3].map((i) => (
                        <motion.div
                          key={i}
                          className="rounded-xl bg-white border border-slate-100 overflow-hidden"
                          variants={{
                            hidden: { opacity: 0, y: 10 },
                            visible: { 
                              opacity: 1, 
                              y: 0,
                              transition: {
                                duration: 0.3,
                                ease: 'easeOut',
                              },
                            },
                          }}
                        >
                          <div className={cn(FORM_SECTION_COMPACT_ITEM_PADDING_X_CLASS, 'py-3')}>
                            <div className="flex items-start justify-between gap-2 w-full">
                              <div className="flex items-start gap-2 flex-1 min-w-0">
                                <Skeleton className="h-8 w-8 rounded-full" />
                                <div className="flex-1 space-y-1.5">
                                  <Skeleton className="h-4 w-32" />
                                  <Skeleton className="h-3 w-24" />
                                </div>
                              </div>
                            </div>
                          </div>
                        </motion.div>
                      ))}
                    </motion.div>
                  ) : itemsCount === 0 ? (
                    <div
                      key="empty"
                      className={cn(FORM_SECTION_EMPTY_WELL, 'py-8 text-center')}
                    >
                      <p className="text-xs">{noItemsAddedYet}</p>
                    </div>
                  ) : (
                  relationItemsDisplay
                  )}
                </AnimatePresence>

                {/* Add button - only show if addType is 'addOnly' or 'canSelectFromData' */}
                {!isReorderMode && showRepeatingAddButton && canAddMore && (
                  <div className="space-y-2">
                    <div className="flex justify-center mb-4">
                      <AddButtonFull
                        label={`${addLabel} ${title}`}
                        onClick={handleRepeatingAddClick}
                        disabled={disabled || !currentEntityId || isNotApplicable}
                        loading={isAddingItem || Boolean(triggeredRepeatingAddAction)}
                      />
                    </div>
                    {addItemError && (
                      <FormAlert
                        type="warning"
                        density="minimal"
                        message={addItemError}
                        dismissible={false}
                      />
                    )}
                    {!currentEntityId && (
                      <FormAlert
                        type="info"
                        density="minimal"
                        message={getTranslationsArray(TRANSLATION_KEYS.MESSAGE_SAVE_FIRST_BEFORE_ADDING_RELATED)}
                        dismissible={false}
                      />
                    )}
                  </div>
                )}
              </div>
            </CardContent>
          )}
          </Card>
          
          {/* Edit Modal for related entities */}
          {editEntityId && targetSchema && (
            <FormModal
              schemaId={targetSchema}
              mode="edit"
              entityId={editEntityId}
              crudSourceParentSchemaId={sourceSchemaId}
              crudSourceParentInstanceId={
                currentEntityId != null ? String(currentEntityId) : undefined
              }
              stampCrudSourceOnCreate={addType === 'addOnly'}
              onSuccess={() => {
                setEditEntityId(null);
                setEditRelationId(null);
                // Refresh relations using the shared fetch function
                fetchRelations();
              }}
              onClose={() => {
                setEditEntityId(null);
                setEditRelationId(null);
              }}
            />
          )}

          {isHierarchyCreateOpen && targetSchema && (
            <FormModal
              schemaId={targetSchema}
              mode="create"
              crudSourceParentSchemaId={sourceSchemaId}
              crudSourceParentInstanceId={
                currentEntityId != null ? String(currentEntityId) : undefined
              }
              stampCrudSourceOnCreate={addType === 'addOnly'}
              initialValues={
                hierarchyCreateParent?.id != null
                  ? { parent: String(hierarchyCreateParent.id) }
                  : undefined
              }
              onSuccess={(created) => {
                void handleHierarchyCreateSuccess(created);
              }}
              onClose={() => {
                setIsHierarchyCreateOpen(false);
                setHierarchyCreateParent(null);
              }}
            />
          )}
          
          {/* Delete Confirmation Dialog */}
          <ConfirmationMessage
            isOpen={deleteConfirmDialog.open}
            onOpenChange={(open) => setDeleteConfirmDialog({ open, relationId: deleteConfirmDialog.relationId })}
            title={section.repeatingConfig?.deleteType === 'relationOnly' ? [{ en: 'Remove Relation' }, { fa: 'حذف ارتباط' }, { ar: 'إزالة العلاقة' }, { es: 'Quitar relación' }, { fr: 'Supprimer la relation' }, { de: 'Beziehung entfernen' }, { it: 'Rimuovi relazione' }, { ru: 'Удалить связь' }] : [{ en: 'Delete Item' }, { fa: 'حذف آیتم' }, { ar: 'حذف العنصر' }, { es: 'Eliminar elemento' }, { fr: 'Supprimer l\'élément' }, { de: 'Element löschen' }, { it: 'Elimina elemento' }, { ru: 'Удалить элемент' }]}
            message={section.repeatingConfig?.deleteType === 'relationOnly' ? [{ en: 'Are you sure you want to remove this relation? The related item will remain but will no longer be linked to this record.' }, { fa: 'آیا مطمئن هستید که می‌خواهید این ارتباط را حذف کنید؟ آیتم مرتبط باقی می‌ماند اما دیگر به این رکورد متصل نخواهد بود.' }, { ar: 'هل أنت متأكد أنك تريد إزالة هذه العلاقة؟ سيبقى العنصر المرتبط لكنه لن يكون مرتبطًا بهذا السجل.' }, { es: '¿Está seguro de que desea quitar esta relación? El elemento relacionado permanecerá pero ya no estará vinculado a este registro.' }, { fr: 'Voulez-vous vraiment supprimer cette relation ? L\'élément associé restera mais ne sera plus lié à cet enregistrement.' }, { de: 'Möchten Sie diese Beziehung wirklich entfernen? Das zugehörige Element bleibt erhalten, ist aber nicht mehr mit diesem Datensatz verknüpft.' }, { it: 'Sei sicuro di voler rimuovere questa relazione? L\'elemento correlato rimarrà ma non sarà più collegato a questo record.' }, { ru: 'Вы уверены, что хотите удалить эту связь? Связанный элемент останется, но больше не будет связан с этой записью.' }] : [{ en: 'Are you sure you want to delete this item and its relation? This action cannot be undone.' }, { fa: 'آیا مطمئن هستید که می‌خواهید این آیتم و ارتباط آن را حذف کنید؟ این عمل قابل بازگشت نیست.' }, { ar: 'هل أنت متأكد أنك تريد حذف هذا العنصر وعلاقته؟ لا يمكن التراجع عن هذا الإجراء.' }, { es: '¿Está seguro de que desea eliminar este elemento y su relación? Esta acción no se puede deshacer.' }, { fr: 'Voulez-vous vraiment supprimer cet élément et sa relation ? Cette action est irréversible.' }, { de: 'Möchten Sie dieses Element und seine Beziehung wirklich löschen? Diese Aktion kann nicht rückgängig gemacht werden.' }, { it: 'Sei sicuro di voler eliminare questo elemento e la sua relazione? Questa azione non può essere annullata.' }, { ru: 'Вы уверены, что хотите удалить этот элемент и его связь? Это действие нельзя отменить.' }]}
            variant={section.repeatingConfig?.deleteType === 'relationOnly' ? 'default' : 'destructive'}
            buttons={[
              {
                label: getT(TRANSLATION_KEYS.BUTTON_CANCEL, language, defaultLang),
                variant: 'outline',
                action: () => setDeleteConfirmDialog({ open: false, relationId: null }),
              },
              {
                label: section.repeatingConfig?.deleteType === 'relationOnly' ? getT(TRANSLATION_KEYS.BUTTON_REMOVE, language, defaultLang) : getT(TRANSLATION_KEYS.BUTTON_DELETE, language, defaultLang),
                variant: section.repeatingConfig?.deleteType === 'relationOnly' ? 'default' : 'destructive',
                icon: 'Trash2',
                action: () => {
                  if (deleteConfirmDialog.relationId) {
                    handleRemoveRelation(deleteConfirmDialog.relationId);
                  }
                },
              },
            ]}
          />
          
          {/* Popup Picker for selecting existing items */}
          {targetSchema && (addType === 'canSelectFromData' || addType === 'mustSelectFromData') && (
            <PopupPicker
              isOpen={isPickerOpen}
              onClose={() => setIsPickerOpen(false)}
              schemaId={targetSchema}
              schema={targetSchemaData || undefined}
              onSelect={handleSelectFromPicker}
              title={`Select ${targetSchemaData?.plural_name || targetSchemaData?.singular_name || targetSchema}`}
              description={`Choose existing ${targetSchemaData?.plural_name || targetSchemaData?.singular_name || 'items'} to link to this record`}
              excludeIds={shouldExcludeIds ? selectedIds : undefined}
              canViewList={true}
              viewListUrl={`/page/${targetSchema}`}
              allowMultiselect={true}
              confirmButtonText={addRelationText}
            />
          )}

          {isBulkAiOpen && targetSchemaData && onBulkAiItemsCreated && (
            <BulkAiGeneratorDialog
              isOpen={isBulkAiOpen}
              onClose={() => setIsBulkAiOpen(false)}
              targetSchema={targetSchemaData}
              parentFormData={values}
              parentSchemaId={schema.id}
              createAsIncomplete={!currentEntityId}
              // Above FormModal (elevatedStack=2 via stackAboveElevatedDrawer).
              elevatedStack={4}
              parentRelationLink={
                currentEntityId && relationTypeId && targetSchema
                  ? {
                      sourceSchema: sourceSchemaId,
                      sourceId: String(currentEntityId),
                      relationTypeId,
                    }
                  : null
              }
              maxRemaining={
                maxItems != null && maxItems > 0
                  ? Math.max(0, maxItems - itemsCount)
                  : undefined
              }
              onItemsCreated={(entities) => {
                // Parent already saved: edges were created in /api/graph — refresh, don't mark pending/incomplete.
                if (currentEntityId && relationTypeId) {
                  void fetchRelations();
                  setIsBulkAiOpen(false);
                  return;
                }
                onBulkAiItemsCreated(section.id, entities);
                setIsBulkAiOpen(false);
              }}
            />
          )}
          
          {/* N.A Confirmation Dialog */}
          <ConfirmationMessage
            isOpen={naConfirmDialog.open}
            onOpenChange={(open) => setNaConfirmDialog({ open, willEnable: naConfirmDialog.willEnable })}
            title="Mark Section as Not Applicable"
            message={
              isRelationBased
                ? `Are you sure you want to mark this section as Not Applicable? This will clear all field values and ${section.repeatingConfig?.deleteType === 'relationOnly' ? 'remove all relations' : 'delete all related items and their relations'}. This action cannot be undone.`
                : `Are you sure you want to mark this section as Not Applicable? This will clear all field values in this section. This action cannot be undone.`
            }
            variant="destructive"
            buttons={[
              {
                label: getT(TRANSLATION_KEYS.BUTTON_CANCEL, language, defaultLang),
                variant: 'outline',
                action: () => setNaConfirmDialog({ open: false, willEnable: false }),
              },
              {
                label: getT(TRANSLATION_KEYS.BUTTON_MARK_NA, language, defaultLang),
                variant: 'destructive',
                action: () => handleNAConfirm(true),
              },
            ]}
          />
        </>
      );
    }
    
    // For traditional inline fields repeating sections
    const maxItems = section.repeatingConfig?.maxItems;
    const currentItemsCount = (repeatingItems || []).length;
    const canAddMore = maxItems === undefined || maxItems === 0 || currentItemsCount < maxItems;
    
    return (
      <>
      <HiddenFormulaFields
        fields={fields}
        values={values as Record<string, unknown>}
        onChange={onChange}
        disabled={disabled}
      />
      <Card
        dir={isRtl ? 'rtl' : undefined}
        data-form-section={section.id}
        className={cn(
        FORM_SECTION_CARD_CONTAINER_CLASS,
        FORM_SECTION_SHELL,
        styling?.variant === 'minimal' && FORM_SECTION_SHELL_MINIMAL,
        styling?.variant === 'card' && FORM_SECTION_SHELL_CARD,
        'overflow-visible',
        sectionExplicitRuleClass,
      )}>
        <CardHeader 
          className={cn(
            'px-6 pb-4 pt-4',
            FORM_SECTION_HEADER,
            !isExpanded && FORM_SECTION_HEADER_COLLAPSED,
            FORM_SECTION_HEADER_INTERACTIVE,
          )}
          onClick={toggleExpanded}
        >
          <div className="flex items-center justify-between">
            <div className="flex-1 me-2">
              <div className="flex items-center gap-2">
                <div className="flex min-w-0 flex-1 items-center gap-1.5">
                  <CardTitle dir="auto" className={cn(
                    FORM_SECTION_TITLE,
                    isNotApplicable && 'opacity-50',
                  )}>{title}</CardTitle>
                  {contentTypeEditorChrome && contentTypeSectionHasExplicitRule && contentTypeSectionRulePreview ? (
                    <ContentTypeRulePreviewIcons
                      ruleType={contentTypeSectionRulePreview.ruleType}
                      showRuleRequiredAsterisk={contentTypeSectionRulePreview.ruleRequired}
                    />
                  ) : null}
                </div>
                <span className={FORM_SECTION_COUNT_CHIP}>
                  {(repeatingItems || []).length}
                </span>
                {displaySectionError && (
                  <span
                    className="inline-flex max-w-full items-center gap-1 rounded-2xl border border-red-200 bg-red-50 px-2.5 py-0.5 text-xs text-red-700 dark:border-red-800 dark:bg-red-950/40 dark:text-red-300"
                    role="alert"
                  >
                    <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                    <span className="min-w-0 wrap-break-word">{displaySectionError}</span>
                  </span>
                )}
              </div>
              {description && (
                <p dir="auto" className="w-full text-xs text-slate-600 dark:text-slate-400 mt-1">{description}</p>
              )}
            </div>
            <div className="flex max-w-full flex-wrap items-center justify-end gap-1.5">
              <SectionContentTypeSettingsButton
                chrome={contentTypeEditorChrome}
                sectionId={section.id}
                disabled={disabled}
              />
              <div onClick={(e) => e.stopPropagation()} className="shrink-0 self-center">
                <PopupViewSwitcher
                  value={sectionView === 'grid' || sectionView === 'list' ? sectionView : 'grid'}
                  onChange={(view) => setSectionView(view)}
                  className="shrink-0"
                  size="sm"
                />
              </div>
              {/* N.A Switch */}
              {showNotApplicableSwitch && (
                <div 
                  dir="auto"
                  className="flex items-center gap-1.5"
                  onClick={(e) => e.stopPropagation()}
                >
                  <Switch
                    checked={isNotApplicable}
                    onCheckedChange={handleNAToggle}
                    disabled={disabled}
                    id={`na-switch-${section.id}`}
                  />
                  <Label 
                    htmlFor={`na-switch-${section.id}`}
                    className="text-xs text-slate-600 dark:text-slate-400 cursor-pointer"
                  >
                    N.A
                  </Label>
                </div>
              )}
              {isCollapsible && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="p-1 h-6 w-6 hover:bg-slate-200"
                  onClick={(e) => { e.stopPropagation(); toggleExpanded(); }}
                >
                  {isExpanded ? (
                    <ChevronDown className="h-4 w-4" />
                  ) : isRtl ? (
                    <ChevronLeft className="h-4 w-4" />
                  ) : (
                    <ChevronRight className="h-4 w-4" />
                  )}
                </Button>
              )}
            </div>
          </div>
        </CardHeader>
        
        {isCollapsible ? (
        <AnimatePresence>
          {isExpanded && (
            <motion.div
              key="inline-repeating-section-content"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.12, ease: 'easeOut' }}
              className="overflow-hidden"
            >
                <CardContent className={cn(FORM_SECTION_CARD_CONTENT_PADDING_CLASS, 'pb-6 overflow-visible')}>
                <div className="space-y-4">
                  {(repeatingItems || []).length === 0 ? (
                    <div className={cn(FORM_SECTION_EMPTY_WELL, 'py-8 text-center')}>
                      <p className="text-sm">{noItemsAddedYet}</p>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      <div className="flex items-center justify-end">
                        <div className="h-9 rounded-xl bg-slate-50 px-1 shadow-sm dark:bg-slate-700">
                          <HierarchyExpandCollapseControls
                            onExpandAll={expandAllRepeatingItems}
                            onCollapseAll={collapseAllRepeatingItems}
                            expandDisabled={allRepeatingItemsExpanded || disabled}
                            collapseDisabled={allRepeatingItemsCollapsed || disabled}
                            variant="nobackground"
                            size="icon"
                          />
                        </div>
                      </div>
                    <div className={FORM_SECTION_CONTAINER_CLASS}>
                      <div className={repeatingItemsContainerClass}>
                        {(repeatingItems || []).map((item, index) => (
                          <div
                            key={item.id || `item-${index}`}
                              className="rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-600 shadow-sm"
                          >
                          <div className={cn('flex items-center justify-between pt-4', FORM_SECTION_ITEM_PADDING_X_CLASS)}>
                            <div className="flex items-center gap-2 min-w-0">
                              <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                className="h-7 w-7 p-0 text-slate-500 hover:text-slate-800 dark:hover:text-slate-100"
                                onClick={() => toggleRepeatingItemCollapsed(item, index)}
                                disabled={disabled}
                                aria-label={isRepeatingItemCollapsed(item, index) ? 'Expand item fields' : 'Collapse item fields'}
                                title={isRepeatingItemCollapsed(item, index) ? 'Expand item fields' : 'Collapse item fields'}
                              >
                                {isRepeatingItemCollapsed(item, index) ? (
                                  isRtl ? <ChevronLeft className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />
                                ) : (
                                  <ChevronDown className="h-4 w-4" />
                                )}
                              </Button>
                              <button
                                type="button"
                                className="min-w-0 flex-1 truncate text-start text-sm font-medium text-slate-900 dark:text-slate-100"
                                onClick={() => toggleRepeatingItemCollapsed(item, index)}
                                disabled={disabled}
                              >
                                {section.repeatingConfig?.itemTitle 
                                  ? section.repeatingConfig.itemTitle(index + 1)
                                  : `${title} ${index + 1}`
                                }
                              </button>
                            </div>
                            {onRemoveRepeatingItem && (
                              <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                onClick={() => setInlineDeleteDialog({ open: true, index })}
                                className="text-slate-400 hover:text-red-500 hover:bg-red-50 transition-colors duration-200 p-2"
                                disabled={disabled}
                              >
                                <X className="w-4 h-4" />
                              </Button>
                            )}
                          </div>
                          {!isRepeatingItemCollapsed(item, index) && (
                            <div className={cn(FORM_SECTION_ITEM_PADDING_X_CLASS, 'pb-4')}>
                              <div className={FORM_SECTION_CONTAINER_CLASS}>
                                <div className={gridClasses}>
                                  {renderFields(fields, index)}
                                </div>
                              </div>
                            </div>
                          )}
                        </div>
                      ))}
                      </div>
                    </div>
                    </div>
                  )}

                  {showRepeatingAddButton && canAddMore && (
                    <div className="space-y-2">
                      <div className="flex justify-center mb-4">
                        <AddButtonFull
                          label={`${addLabel} ${title}`}
                          onClick={handleRepeatingAddClick}
                          disabled={disabled || isNotApplicable || (Boolean(sectionAddQuickAction) && !currentEntityId)}
                          loading={isAddingItem || Boolean(triggeredRepeatingAddAction)}
                        />
                      </div>
                      {addItemError && (
                        <FormAlert
                          type="warning"
                          density="minimal"
                          message={addItemError}
                          dismissible={false}
                        />
                      )}
                    </div>
                  )}
                </div>
              </CardContent>
            </motion.div>
          )}
        </AnimatePresence>
      ) : (
        <CardContent className={cn(FORM_SECTION_CARD_CONTENT_PADDING_CLASS, 'pb-6 overflow-visible')}>
          <div className="space-y-4">
            {(repeatingItems || []).length === 0 ? (
              <div className={cn(FORM_SECTION_EMPTY_WELL, 'py-8 text-center')}>
                <p className="text-sm">{noItemsAddedYet}</p>
              </div>
            ) : (
              <div className="space-y-3">
                <div className="flex items-center justify-end">
                  <div className="h-9 rounded-xl bg-slate-50 px-1 shadow-sm dark:bg-slate-700">
                    <HierarchyExpandCollapseControls
                      onExpandAll={expandAllRepeatingItems}
                      onCollapseAll={collapseAllRepeatingItems}
                      expandDisabled={allRepeatingItemsExpanded || disabled}
                      collapseDisabled={allRepeatingItemsCollapsed || disabled}
                      variant="nobackground"
                      size="icon"
                    />
                  </div>
                </div>
              <div className={FORM_SECTION_CONTAINER_CLASS}>
                <div className={repeatingItemsContainerClass}>
                  {(repeatingItems || []).map((item, index) => (
                    <div
                      key={item.id || `item-${index}`}
                              className="rounded-xl bg-white dark:bg-slate-800/40 border border-slate-200 dark:border-slate-700 shadow-sm"
                    >
                    <div className={cn('flex items-center justify-between pt-4', FORM_SECTION_ITEM_PADDING_X_CLASS)}>
                      <div className="flex items-center gap-2 min-w-0">
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          className="h-7 w-7 p-0 text-slate-500 hover:text-slate-800 dark:hover:text-slate-100"
                          onClick={() => toggleRepeatingItemCollapsed(item, index)}
                          disabled={disabled}
                          aria-label={isRepeatingItemCollapsed(item, index) ? 'Expand item fields' : 'Collapse item fields'}
                          title={isRepeatingItemCollapsed(item, index) ? 'Expand item fields' : 'Collapse item fields'}
                        >
                          {isRepeatingItemCollapsed(item, index) ? (
                            isRtl ? <ChevronLeft className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />
                          ) : (
                            <ChevronDown className="h-4 w-4" />
                          )}
                        </Button>
                        <button
                          type="button"
                          className="min-w-0 flex-1 truncate text-start text-sm font-medium text-slate-900 dark:text-slate-100"
                          onClick={() => toggleRepeatingItemCollapsed(item, index)}
                          disabled={disabled}
                        >
                          {section.repeatingConfig?.itemTitle 
                            ? section.repeatingConfig.itemTitle(index + 1)
                            : `${title} ${index + 1}`
                          }
                        </button>
                      </div>
                      {onRemoveRepeatingItem && (
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => setInlineDeleteDialog({ open: true, index })}
                          className="text-slate-400 hover:text-red-500 hover:bg-red-50 transition-colors duration-200 p-2"
                          disabled={disabled}
                        >
                          <X className="w-4 h-4" />
                        </Button>
                      )}
                    </div>
                    {!isRepeatingItemCollapsed(item, index) && (
                      <div className={cn(FORM_SECTION_ITEM_PADDING_X_CLASS, 'pb-4')}>
                        <div className={FORM_SECTION_CONTAINER_CLASS}>
                          <div className={gridClasses}>
                            {renderFields(fields, index)}
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                ))}
                </div>
              </div>
              </div>
            )}

            {showRepeatingAddButton && canAddMore && (
              <div className="space-y-2">
                <div className="flex justify-center mb-4">
                  <AddButtonFull
                    label={`${addLabel} ${title}`}
                    onClick={handleRepeatingAddClick}
                    disabled={disabled || (Boolean(sectionAddQuickAction) && !currentEntityId)}
                    loading={isAddingItem || Boolean(triggeredRepeatingAddAction)}
                  />
                </div>
                {addItemError && (
                  <FormAlert
                    type="warning"
                    density="minimal"
                    message={addItemError}
                    dismissible={false}
                  />
                )}
              </div>
            )}
          </div>
        </CardContent>
      )}
      </Card>

      {sectionAddQuickAction && !isUrlQuickAction(sectionAddQuickAction) ? (
        <DynamicQuickActions
          actions={[sectionAddQuickAction]}
          schema={schema}
          data={values}
          hideActionButtons
          triggeredAction={triggeredRepeatingAddAction}
          onTriggeredActionHandled={clearTriggeredRepeatingAddAction}
        />
      ) : null}
      
      {/* Inline repeating item delete confirmation */}
      <ConfirmationMessage
        isOpen={inlineDeleteDialog.open}
        onOpenChange={(open) => setInlineDeleteDialog({ open, index: open ? inlineDeleteDialog.index : null })}
        title={[
          { en: 'Delete Item' },
          { fa: 'حذف آیتم' },
          { ar: 'حذف العنصر' },
          { es: 'Eliminar elemento' },
          { fr: 'Supprimer l\'élément' },
          { de: 'Element löschen' },
          { it: 'Elimina elemento' },
          { ru: 'Удалить элемент' },
        ]}
        message={[
          { en: 'Are you sure you want to delete this item? This action cannot be undone.' },
          { fa: 'آیا مطمئن هستید که می‌خواهید این آیتم را حذف کنید؟ این عمل قابل بازگشت نیست.' },
          { ar: 'هل أنت متأكد أنك تريد حذف هذا العنصر؟ لا يمكن التراجع عن هذا الإجراء.' },
          { es: '¿Está seguro de que desea eliminar este elemento? Esta acción no se puede deshacer.' },
          { fr: 'Voulez-vous vraiment supprimer cet élément ? Cette action est irréversible.' },
          { de: 'Möchten Sie dieses Element wirklich löschen? Diese Aktion kann nicht rückgängig gemacht werden.' },
          { it: 'Sei sicuro di voler eliminare questo elemento? Questa azione non può essere annullata.' },
          { ru: 'Вы уверены, что хотите удалить этот элемент? Это действие нельзя отменить.' },
        ]}
        variant="destructive"
        buttons={[
          {
            label: getT(TRANSLATION_KEYS.BUTTON_CANCEL, language, defaultLang),
            variant: 'outline',
            action: () => setInlineDeleteDialog({ open: false, index: null }),
          },
          {
            label: getT(TRANSLATION_KEYS.BUTTON_DELETE, language, defaultLang),
            variant: 'destructive',
            icon: 'Trash2',
            action: () => {
              if (inlineDeleteDialog.index != null && onRemoveRepeatingItem) {
                onRemoveRepeatingItem(inlineDeleteDialog.index);
              }
              setInlineDeleteDialog({ open: false, index: null });
            },
          },
        ]}
      />
      
      {/* N.A Confirmation Dialog */}
      <ConfirmationMessage
        isOpen={naConfirmDialog.open}
        onOpenChange={(open) => setNaConfirmDialog({ open, willEnable: naConfirmDialog.willEnable })}
        title={[{ en: 'Mark Section as Not Applicable' }, { fa: 'علامت‌گذاری بخش به عنوان نامربوط' }, { ar: 'تعليم القسم كغير قابل للتطبيق' }, { es: 'Marcar sección como no aplicable' }, { fr: 'Marquer la section comme non applicable' }, { de: 'Bereich als nicht zutreffend markieren' }, { it: 'Segna sezione come non applicabile' }, { ru: 'Отметить раздел как неприменимый' }]}
        message={[{ en: 'Are you sure you want to mark this section as Not Applicable? This will clear all field values in this section. This action cannot be undone.' }, { fa: 'آیا مطمئن هستید که می‌خواهید این بخش را نامربوط علامت بزنید؟ تمام مقادیر فیلدهای این بخش پاک خواهند شد. این عمل قابل بازگشت نیست.' }, { ar: 'هل أنت متأكد أنك تريد تعليم هذا القسم كغير قابل للتطبيق؟ سيؤدي ذلك إلى مسح جميع قيم الحقول في هذا القسم. لا يمكن التراجع عن هذا الإجراء.' }, { es: '¿Está seguro de que desea marcar esta sección como no aplicable? Se borrarán todos los valores de los campos de esta sección. Esta acción no se puede deshacer.' }, { fr: 'Voulez-vous vraiment marquer cette section comme non applicable ? Toutes les valeurs des champs de cette section seront effacées. Cette action est irréversible.' }, { de: 'Möchten Sie diesen Bereich wirklich als nicht zutreffend markieren? Alle Feldwerte in diesem Bereich werden gelöscht. Diese Aktion kann nicht rückgängig gemacht werden.' }, { it: 'Sei sicuro di voler segnare questa sezione come non applicabile? Verranno cancellati tutti i valori dei campi in questa sezione. Questa azione non può essere annullata.' }, { ru: 'Вы уверены, что хотите отметить этот раздел как неприменимый? Все значения полей в этом разделе будут очищены. Это действие нельзя отменить.' }]}
        variant="destructive"
        buttons={[
          {
            label: getT(TRANSLATION_KEYS.BUTTON_CANCEL, language, defaultLang),
            variant: 'outline',
            action: () => setNaConfirmDialog({ open: false, willEnable: false }),
          },
          {
            label: getT(TRANSLATION_KEYS.BUTTON_MARK_NA, language, defaultLang),
            variant: 'destructive',
            action: () => handleNAConfirm(true),
          },
        ]}
      />
      </>
    );
  }

  if (section.inactive === true) {
    return null;
  }

  return (
    <>
      <Card
        dir={isRtl ? 'rtl' : undefined}
        data-form-section={section.id}
        className={cn(
        FORM_SECTION_CARD_CONTAINER_CLASS,
        FORM_SECTION_SHELL,
        styling?.variant === 'minimal' && FORM_SECTION_SHELL_MINIMAL,
        styling?.variant === 'card' && FORM_SECTION_SHELL_CARD,
        'overflow-visible',
        sectionExplicitRuleClass,
      )}>
        <CardHeader 
          className={cn(
            'px-6 pb-4 pt-4',
            FORM_SECTION_HEADER,
            !isExpanded && FORM_SECTION_HEADER_COLLAPSED,
            isCollapsible && FORM_SECTION_HEADER_INTERACTIVE,
          )}
          onClick={isCollapsible ? toggleExpanded : undefined}
        >
          <div className="flex items-center justify-between">
            <div className="flex-1 me-2">
              <div className="flex items-center gap-2">
                <div className="flex min-w-0 flex-1 items-center gap-1.5">
                  <CardTitle dir="auto" className={cn(
                    FORM_SECTION_TITLE,
                    'leading-snug',
                    isNotApplicable && 'opacity-50',
                  )}>{title}</CardTitle>
                  {contentTypeEditorChrome && contentTypeSectionHasExplicitRule && contentTypeSectionRulePreview ? (
                    <ContentTypeRulePreviewIcons
                      ruleType={contentTypeSectionRulePreview.ruleType}
                      showRuleRequiredAsterisk={contentTypeSectionRulePreview.ruleRequired}
                    />
                  ) : null}
                </div>
                {displaySectionError && (
                  <span
                    className="inline-flex max-w-full items-center gap-1 rounded-2xl border border-red-200 bg-red-50 px-2.5 py-0.5 text-xs text-red-700 dark:border-red-800 dark:bg-red-950/40 dark:text-red-300"
                    role="alert"
                  >
                    <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                    <span className="min-w-0 wrap-break-word">{displaySectionError}</span>
                  </span>
                )}
              </div>
            {description && (
              <p dir="auto" className="w-full text-xs text-slate-600 dark:text-slate-400 mt-1">{description}</p>
            )}
          </div>
          <div className="flex items-center gap-2">
            <SectionContentTypeSettingsButton
              chrome={contentTypeEditorChrome}
              sectionId={section.id}
              disabled={disabled}
            />
            {/* N.A Switch */}
            {showNotApplicableSwitch && (
              <div 
                dir="auto"
                className="flex items-center gap-1.5"
                onClick={(e) => e.stopPropagation()}
              >
                <Switch
                  checked={isNotApplicable}
                  onCheckedChange={handleNAToggle}
                  disabled={disabled}
                  id={`na-switch-${section.id}`}
                />
                <Label 
                  htmlFor={`na-switch-${section.id}`}
                  className="text-xs text-slate-600 dark:text-slate-400 cursor-pointer"
                >
                  N.A
                </Label>
              </div>
            )}
            {isCollapsible && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="p-1 h-6 w-6 hover:bg-slate-200"
                onClick={(e) => { e.stopPropagation(); toggleExpanded(); }}
              >
                {isExpanded ? (
                  <ChevronDown className="h-4 w-4" />
                ) : isRtl ? (
                  <ChevronLeft className="h-4 w-4" />
                ) : (
                  <ChevronRight className="h-4 w-4" />
                )}
              </Button>
            )}
          </div>
        </div>
      </CardHeader>
      
      {isCollapsible ? (
        <AnimatePresence>
          {isExpanded && (
            <motion.div
              key="standard-section-content"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.12, ease: 'easeOut' }}
              className="overflow-hidden"
            >
              <CardContent className={cn(FORM_SECTION_CARD_CONTENT_PADDING_CLASS, 'pb-6 overflow-visible')}>
                <div className={sectionClasses}>
                  <div className={FORM_SECTION_CONTAINER_CLASS}>
                    <div className={gridClasses}>
                      {renderFields(fields)}
                    </div>
                  </div>
                </div>
              </CardContent>
            </motion.div>
          )}
        </AnimatePresence>
      ) : (
        <CardContent className={cn(FORM_SECTION_CARD_CONTENT_PADDING_CLASS, 'pb-6 overflow-visible')}>
          <div className={sectionClasses}>
            <div className={FORM_SECTION_CONTAINER_CLASS}>
              <div className={gridClasses}>
                {renderFields(fields)}
              </div>
            </div>
          </div>
        </CardContent>
      )}
      </Card>
      
      {/* N.A Confirmation Dialog */}
      <ConfirmationMessage
        isOpen={naConfirmDialog.open}
        onOpenChange={(open) => setNaConfirmDialog({ open, willEnable: naConfirmDialog.willEnable })}
        title={[{ en: 'Mark Section as Not Applicable' }, { fa: 'علامت‌گذاری بخش به عنوان نامربوط' }, { ar: 'تعليم القسم كغير قابل للتطبيق' }, { es: 'Marcar sección como no aplicable' }, { fr: 'Marquer la section comme non applicable' }, { de: 'Bereich als nicht zutreffend markieren' }, { it: 'Segna sezione come non applicabile' }, { ru: 'Отметить раздел как неприменимый' }]}
        message={[{ en: 'Are you sure you want to mark this section as Not Applicable? This will clear all field values in this section. This action cannot be undone.' }, { fa: 'آیا مطمئن هستید که می‌خواهید این بخش را نامربوط علامت بزنید؟ تمام مقادیر فیلدهای این بخش پاک خواهند شد. این عمل قابل بازگشت نیست.' }, { ar: 'هل أنت متأكد أنك تريد تعليم هذا القسم كغير قابل للتطبيق؟ سيؤدي ذلك إلى مسح جميع قيم الحقول في هذا القسم. لا يمكن التراجع عن هذا الإجراء.' }, { es: '¿Está seguro de que desea marcar esta sección como no aplicable? Se borrarán todos los valores de los campos de esta sección. Esta acción no se puede deshacer.' }, { fr: 'Voulez-vous vraiment marquer cette section comme non applicable ? Toutes les valeurs des champs de cette section seront effacées. Cette action est irréversible.' }, { de: 'Möchten Sie diesen Bereich wirklich als nicht zutreffend markieren? Alle Feldwerte in diesem Bereich werden gelöscht. Diese Aktion kann nicht rückgängig gemacht werden.' }, { it: 'Sei sicuro di voler segnare questa sezione come non applicabile? Verranno cancellati tutti i valori dei campi in questa sezione. Questa azione non può essere annullata.' }, { ru: 'Вы уверены, что хотите отметить этот раздел как неприменимый? Все значения полей в этом разделе будут очищены. Это действие нельзя отменить.' }]}
        variant="destructive"
        buttons={[
          {
            label: getT(TRANSLATION_KEYS.BUTTON_CANCEL, language, defaultLang),
            variant: 'outline',
            action: () => setNaConfirmDialog({ open: false, willEnable: false }),
          },
          {
            label: getT(TRANSLATION_KEYS.BUTTON_MARK_NA, language, defaultLang),
            variant: 'destructive',
            action: () => handleNAConfirm(true),
          },
        ]}
      />
    </>
  );
};

export const AccordionFormSection = React.memo(AccordionFormSectionComponent, areFormSectionPropsEqual);

AccordionFormSection.displayName = 'AccordionFormSection';
