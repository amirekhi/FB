// Dynamic Repeating Table Viewer Component
// Displays repeating section data in a table format

import React, { useCallback, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { useRouter } from 'next/navigation';
import { FormSchema, RepeatingTableRendererConfig } from '@/gradian-ui/schema-manager/types/form-schema';
import {
  TableConfig,
  TableWrapper,
  useRepeatingTableColumns,
  useRepeatingTableData,
  useResponsiveCards,
  ColumnWidthMap,
} from '../table';
import { RelationActionCell } from '../table/components/RelationActionCell';
import { CardWrapper, CardHeader, CardTitle, CardContent } from '../card/components/CardWrapper';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { cn } from '../../shared/utils';
import { IconRenderer } from '@/gradian-ui/shared/utils/icon-renderer';
import { Badge } from '../../form-builder/form-elements/components/Badge';
import { getT, getDefaultLanguage, resolveDisplayLabel } from '../../shared/utils/translation-utils';
import { TRANSLATION_KEYS } from '../../shared/translations';
import { useLanguageStore } from '@/stores/language.store';
import { Skeleton } from '@/components/ui/skeleton';
import { Button } from '@/components/ui/button';
import { RefreshCw } from 'lucide-react';
import {
  getSchemaTranslatedPluralName,
  getSectionTranslatedTitle,
} from '@/gradian-ui/schema-manager/utils/schema-utils';
import {
  humanizeSchemaIdLabel,
  isLikelySchemaIdLabel,
  resolveEmptyStateEntityLabel,
} from '@/gradian-ui/data-display/utils/resolve-empty-state-label.util';
import { isExternalNodesSchema } from '../table/utils/external-nodes-table.util';
import type { RelationDeleteType } from '@/gradian-ui/ai/builder/utils/ai-response-delete.util';
import {
  DETAIL_PAGE_CARD_CLASS,
  DETAIL_PAGE_CARD_HEADER_CLASS,
} from './DetailPageHeroBanner';
import dynamic from 'next/dynamic';
import { apiRequest } from '@/gradian-ui/shared/utils/api';
import { loggingCustom } from '@/gradian-ui/shared/utils/logging-custom';
import { LogType } from '@/gradian-ui/shared/configs/log-config';
import { deleteRelationTableRow } from '@/gradian-ui/ai/builder/utils/ai-response-delete.util';
import { ConfirmationMessage } from '@/gradian-ui/form-builder/form-elements';
import { toast } from '@/components/ui/sonner';
import { isDetailAutoTableExcludedSchema } from '@/gradian-ui/data-display/constants/detail-auto-table-excluded-schemas';
import {
  executeRepeatingSectionEditUrl,
  findRepeatingSectionEditQuickAction,
} from '@/gradian-ui/data-display/utils/repeating-section-add-quick-action.util';

const HierarchyView = dynamic(
  () =>
    import('@/gradian-ui/data-display/hierarchy/HierarchyView').then((m) => ({
      default: m.HierarchyView,
    })),
  { ssr: false },
);

const FormModal = dynamic(
  () =>
    import('@/gradian-ui/form-builder/components/FormModal').then((m) => ({
      default: m.FormModal,
    })),
  { ssr: false },
);

/**
 * Column width configuration for different field types
 * Maps field types to min and max width constraints
 */
export interface DynamicRepeatingTableViewerProps {
  config: RepeatingTableRendererConfig;
  schema: FormSchema;
  data: any; // The main entity data that contains the repeating section array
  index?: number;
  disableAnimation?: boolean;
  className?: string;
  sourceSchemaId?: string; // Source schema ID for relation-based tables
  sourceId?: string; // Source entity ID for relation-based tables
  showRefreshButton?: boolean;
  initialTargetSchema?: FormSchema | null;
  /** Bumped by parent detail-page refresh to force related-table reload. */
  externalRefreshKey?: number;
  /**
   * When true (e.g. process-flow read-only / not assignee), hide mutating row
   * actions (edit, delete, set-current, hierarchy add) while keeping view.
   */
  readOnly?: boolean;
}

export const DynamicRepeatingTableViewer: React.FC<DynamicRepeatingTableViewerProps> = ({
  config,
  schema,
  data,
  index = 0,
  disableAnimation = false,
  className,
  sourceSchemaId,
  sourceId,
  showRefreshButton = false,
  initialTargetSchema = null,
  externalRefreshKey = 0,
  readOnly = false,
}) => {
  const router = useRouter();
  const language = useLanguageStore((s) => s.language) ?? 'en';
  const defaultLang = getDefaultLanguage();
  const isExcludedTarget = isDetailAutoTableExcludedSchema(config.targetSchema, {
    sourceSchemaId: sourceSchemaId ?? schema?.id,
  });
  const effectiveConfig = useMemo(
    () =>
      isExcludedTarget
        ? { ...config, targetSchema: undefined, relationTypeId: undefined }
        : config,
    [config, isExcludedTarget],
  );

  const tableDataState = useRepeatingTableData({
    config: effectiveConfig,
    schema,
    data,
    sourceSchemaId,
    sourceId,
    initialTargetSchema: isExcludedTarget ? null : initialTargetSchema,
    externalRefreshKey,
  });

  const {
    isRelationBased,
    section,
    sectionData,
    fieldsToDisplay,
    targetSchemaData,
    isLoadingRelations,
    isLoadingTargetSchema,
    relationInfo,
    refresh,
  } = tableDataState;

  const navigationSchemaId = isRelationBased && config.targetSchema ? config.targetSchema : schema.id;
  const schemaForColumns = isRelationBased ? targetSchemaData : schema;

  const tableProps = config.tableProperties || {};
  const cardColumns = tableProps.cardColumns ?? 2;
  const aggregations = tableProps.aggregations || [];
  const aggregationAlignment = tableProps.aggregationAlignment ?? 'end';
  const aggregationColumns = tableProps.aggregationColumns ?? 3;
  const columnWidths = tableProps.columnWidths as ColumnWidthMap | undefined;

  const relationDeleteType: RelationDeleteType = useMemo(() => {
    if (section?.repeatingConfig?.deleteType) {
      return section.repeatingConfig.deleteType;
    }
    return 'relationOnly';
  }, [section?.repeatingConfig?.deleteType]);

  const handleViewDetails = useCallback(
    (itemId: string | number) => {
      router.push(`/page/${navigationSchemaId}/${itemId}?showBack=true`);
    },
    [navigationSchemaId, router]
  );

  /** Set when the section's quick action sends row Edit to a URL instead of the edit form. */
  const sectionEditQuickAction = useMemo(
    () =>
      findRepeatingSectionEditQuickAction(
        schema?.id,
        config.sectionId,
        schema?.detailPageMetadata?.quickActions,
      ),
    [schema?.id, schema?.detailPageMetadata?.quickActions, config.sectionId],
  );

  const showParameterItemHierarchy =
    schemaForColumns?.id === 'parameter-items' &&
    schemaForColumns?.allowHierarchicalParent === true;
  const [editEntityId, setEditEntityId] = useState<string | null>(null);
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [createParent, setCreateParent] = useState<any | null>(null);
  const [pendingDelete, setPendingDelete] = useState<any | null>(null);
  const sourceEntityId = sourceId || data?.id;

  const handleEditDetails = useCallback(
    (itemId: string | number) => {
      if (readOnly) return;
      if (sectionEditQuickAction) {
        const parentId = sourceId || data?.id;
        if (!parentId) return;
        executeRepeatingSectionEditUrl(
          sectionEditQuickAction,
          schema,
          {
            ...(data && typeof data === 'object' ? data : {}),
            id: parentId,
          } as Record<string, unknown>,
          { id: itemId },
          { routerPush: (url) => router.push(url) },
        );
        return;
      }
      // Default: open the related entity in FormModal (risk assessments, etc.).
      if (config.targetSchema) {
        setEditEntityId(String(itemId));
      }
    },
    [readOnly, sectionEditQuickAction, schema, data, sourceId, router, config.targetSchema],
  );

  const handleRefreshClick = useCallback(
    async (event: React.MouseEvent<HTMLButtonElement>) => {
      event.preventDefault();
      event.stopPropagation();
      await refresh();
    },
    [refresh],
  );

  const handleHierarchyCreateSuccess = useCallback(
    async (createdEntity: any) => {
      setIsAddModalOpen(false);
      setCreateParent(null);
      const newEntityId = createdEntity?.id || createdEntity?.data?.id;
      const relationTypeId = section?.repeatingConfig?.relationTypeId;
      if (!sourceEntityId || !newEntityId || !relationTypeId || !config.targetSchema) {
        await refresh();
        return;
      }
      try {
        const relationResponse = await apiRequest('/api/relations', {
          method: 'POST',
          body: {
            sourceSchema: sourceSchemaId || schema.id,
            sourceId: sourceEntityId,
            targetSchema: config.targetSchema,
            targetId: newEntityId,
            relationTypeId,
          },
        });
        if (!relationResponse.success) {
          loggingCustom(
            LogType.CLIENT_LOG,
            'error',
            `Failed to link new parameter item: ${relationResponse.error}`,
          );
          toast.error('Item was created but could not be linked to this group.');
        }
      } catch (error) {
        loggingCustom(
          LogType.CLIENT_LOG,
          'error',
          `Error linking new parameter item: ${error instanceof Error ? error.message : String(error)}`,
        );
      }
      await refresh();
    },
    [config.targetSchema, refresh, schema.id, section?.repeatingConfig?.relationTypeId, sourceEntityId, sourceSchemaId],
  );

  const actionCellRenderer = useCallback(
    (_row: any, itemId: string | number | undefined, _index?: number) => {
      if (!itemId) return null;
      const promptHistoryId =
        typeof _row?.promptId === 'string'
          ? _row.promptId
          : typeof _row?.promptHistoryId === 'string'
            ? _row.promptHistoryId
            : undefined;
      return (
        <RelationActionCell
          itemId={itemId}
          relationId={_row?.__relationId}
          schemaId={navigationSchemaId}
          targetSchemaId={config.targetSchema ?? navigationSchemaId}
          deleteType={relationDeleteType}
          promptHistoryId={promptHistoryId}
          permissions={schemaForColumns?.permissions}
          onView={handleViewDetails}
          onEdit={
            !readOnly && (sectionEditQuickAction || config.targetSchema)
              ? handleEditDetails
              : undefined
          }
          onDeleted={readOnly ? undefined : refresh}
          allowSetIsCurrent={
            !readOnly && section?.repeatingConfig?.allowEdgeIsCurrent === true
          }
          isCurrent={_row?.__isCurrent === true}
          onSetIsCurrent={readOnly ? undefined : refresh}
        />
      );
    },
    [
      config.targetSchema,
      handleViewDetails,
      handleEditDetails,
      sectionEditQuickAction,
      navigationSchemaId,
      refresh,
      relationDeleteType,
      schemaForColumns?.permissions,
      section?.repeatingConfig?.allowEdgeIsCurrent,
      readOnly,
    ]
  );

  // Check if there are any actions to show by testing with actual data
  const hasAnyActions = useMemo(() => {
    if (!actionCellRenderer || sectionData.length === 0) {
      return false;
    }
    // Test with first row to see if any actions would be rendered
    const firstRow = sectionData[0];
    const firstRowId = firstRow?.id;
    if (!firstRowId) return false;
    const testResult = actionCellRenderer(firstRow, firstRowId, 0);
    return testResult !== null && testResult !== undefined;
  }, [actionCellRenderer, sectionData]);

  const columns = useRepeatingTableColumns({
    fields: fieldsToDisplay,
    schemaForColumns: schemaForColumns || null,
    columnWidths,
    renderActionCell: hasAnyActions ? actionCellRenderer : undefined,
    getRowId: (row, rowIndex) => {
      const id = row?.id != null ? String(row.id) : '';
      return id || `row-${rowIndex}`;
    },
    showForceColumn: !isExternalNodesSchema(schemaForColumns?.id ?? config.targetSchema),
  });

  const sortingEnabled = tableProps.sortingEnabled ?? true;
  const paginationEnabled = tableProps.paginationEnabled ?? (sectionData.length > 10);
  const paginationPageSize = tableProps.paginationPageSize || 25;
  const alwaysShowPagination = tableProps.alwaysShowPagination ?? false;
  const isLoading = isLoadingRelations || (isRelationBased && isLoadingTargetSchema);

  const isSmallScreen = useResponsiveCards();
  const shouldShowCards = isSmallScreen;

  const colSpan = config.colSpan || 1;

  // Localized title: prefer translated schema/section labels over raw ids
  const title: string = useMemo(() => {
    const targetSchemaId = config.targetSchema || targetSchemaData?.id;

    // Relation-based: prefer translated plural from target schema
    if (isRelationBased) {
      const s = (targetSchemaData as FormSchema | undefined) || schema;
      const fromSchema = getSchemaTranslatedPluralName(
        s,
        language ?? defaultLang,
        s.plural_name || s.singular_name || '',
      );

      if (config.title) {
        const resolved =
          typeof config.title === 'string'
            ? config.title
            : resolveDisplayLabel(config.title as any, language, defaultLang);
        if (resolved && !isLikelySchemaIdLabel(resolved, targetSchemaId || section?.id)) {
          return resolved;
        }
      }

      return resolveEmptyStateEntityLabel(
        fromSchema,
        targetSchemaId || section?.id || 'Related Items',
      );
    }

    // Explicit title from config (string or translation object/array)
    if (config.title) {
      if (typeof config.title === 'string') {
        if (!isLikelySchemaIdLabel(config.title, section?.id)) return config.title;
      } else {
        const resolved = resolveDisplayLabel(config.title as any, language, defaultLang);
        if (resolved && !isLikelySchemaIdLabel(resolved, section?.id)) return resolved;
      }
    }

    // Non-relation: section title with translation helper
    if (section) {
      const sectionTitle = getSectionTranslatedTitle(
        section,
        language ?? defaultLang,
        typeof section.title === 'string' ? section.title : section.id,
      );
      return resolveEmptyStateEntityLabel(sectionTitle, section.id);
    }

    return getT(TRANSLATION_KEYS.LABEL_ITEM, language, defaultLang);
  }, [
    config.title,
    config.targetSchema,
    isRelationBased,
    targetSchemaData,
    schema,
    section,
    language,
    defaultLang,
  ]);

  const tableConfig: TableConfig = useMemo(() => {
    const labelId = config.targetSchema || section?.id;
    // Prefer a real translated name; never splice raw/humanized schema ids into FA/etc. copy.
    const hasTranslatedLabel =
      Boolean(title?.trim()) &&
      !isLikelySchemaIdLabel(title, labelId) &&
      !(labelId && title === humanizeSchemaIdLabel(labelId));
    const emptyStateMessage = hasTranslatedLabel
      ? getT(TRANSLATION_KEYS.EMPTY_NO_X_FOUND, language, defaultLang).replace('{name}', title)
      : getT(TRANSLATION_KEYS.EMPTY_NO_ITEMS_ADDED_YET, language, defaultLang);
    return {
      id: `table-${config.sectionId}`,
      columns,
      data: sectionData,
      pagination: {
        enabled: paginationEnabled,
        pageSize: paginationPageSize,
        showPageSizeSelector: true,
        pageSizeOptions: [5, 10, 25, 50],
        alwaysShow: alwaysShowPagination,
      },
      sorting: {
        enabled: sortingEnabled,
      },
      filtering: {
        enabled: false,
      },
      selection: {
        enabled: false,
      },
      emptyState: {
        message: emptyStateMessage,
        variant: 'minimal',
      },
      loading: isLoading,
      striped: true,
      hoverable: true,
      bordered: true,
    };
  }, [
    alwaysShowPagination,
    columns,
    config.sectionId,
    config.targetSchema,
    isLoading,
    paginationEnabled,
    paginationPageSize,
    section?.id,
    sectionData,
    sortingEnabled,
    language,
    defaultLang,
    title,
  ]);

  const description = config.description || (isRelationBased ? undefined : section?.description);

  const relationDirections = relationInfo.directions;
  const relationTypeTexts = relationInfo.relationTypeTexts;

  const shouldRender =
    !isExcludedTarget && (isRelationBased || (section?.isRepeatingSection ?? false));

  // Skip schemas that are rendered elsewhere (key-value, parameter items, whiteboards).
  if (!shouldRender) {
    return null;
  }

  return (
    <>
    <motion.div
      initial={disableAnimation ? false : { opacity: 0, y: 20 }}
      animate={disableAnimation ? false : { opacity: 1, y: 0 }}
      transition={disableAnimation ? {} : { duration: 0.3, delay: index * 0.1 }}
      className={cn(colSpan === 2 && 'lg:col-span-2', 'w-full min-w-0', className)}
    >
      <CardWrapper
        config={{
          id: `table-card-${config.sectionId}`,
          name: title || 'Table',
          styling: {
            variant: 'default',
            size: 'md',
          },
        }}
        className={DETAIL_PAGE_CARD_CLASS}
      >
        <CardHeader className={DETAIL_PAGE_CARD_HEADER_CLASS}>
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-2 flex-wrap">
              <CardTitle className="text-sm font-semibold tracking-tight text-slate-900 dark:text-zinc-100">
                {title}
              </CardTitle>
              {showRefreshButton && (
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  onClick={handleRefreshClick}
                  disabled={isLoading}
                  className="text-slate-400 hover:text-violet-600 hover:bg-violet-50 transition-colors duration-200 p-1.5"
                  aria-label="Refresh table"
                >
                  <RefreshCw className={cn('h-4 w-4', isLoading && 'animate-spin text-violet-600')} />
                </Button>
              )}
              {isLoading ? (
                <Skeleton className="h-5 w-12 rounded-full" />
              ) : (
                <span className="inline-flex items-center justify-center px-2 py-0.5 text-xs font-medium rounded-full bg-violet-100 text-violet-700">
                  {sectionData.length}
                </span>
              )}
            </div>

            <div className="flex items-center gap-2">
              {isRelationBased && relationDirections.size > 0 && (
              <div className="flex flex-col items-end gap-1">
                <TooltipProvider>
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <div className="flex items-center gap-2">
                        {relationDirections.has('source') && (
                          <Badge color="orange" size="sm">
                            <IconRenderer iconName="ArrowDown" className="h-3 w-3 me-1" />
                            Source
                          </Badge>
                        )}
                        {relationDirections.has('target') && (
                          <Badge color="emerald" size="sm">
                            <IconRenderer iconName="ArrowUp" className="h-3 w-3 me-1" />
                            Target
                          </Badge>
                        )}
                      </div>
                    </TooltipTrigger>
                    <TooltipContent>
                      <div className="flex items-center gap-1 text-xs text-slate-900 dark:text-slate-200">
                        {relationDirections.has('target') ? (
                          <>
                            <span>{resolveDisplayLabel(targetSchemaData?.title || targetSchemaData?.plural_name || targetSchemaData?.name || config.targetSchema, language, defaultLang)}</span>
                            <IconRenderer iconName="ArrowRight" className="h-3 w-3" />
                            <span>{resolveDisplayLabel(schema.title || schema.plural_name || schema.name, language, defaultLang)}</span>
                          </>
                        ) : (
                          <>
                            <span>{resolveDisplayLabel(schema.title || schema.plural_name || schema.name, language, defaultLang)}</span>
                            <IconRenderer iconName="ArrowRight" className="h-3 w-3" />
                            <span>{resolveDisplayLabel(targetSchemaData?.title || targetSchemaData?.plural_name || targetSchemaData?.name || config.targetSchema, language, defaultLang)}</span>
                          </>
                        )}
                      </div>
                    </TooltipContent>
                  </Tooltip>
                </TooltipProvider>
                {relationTypeTexts.length > 0 && (
                  <div className="text-xs font-medium text-slate-500 dark:text-slate-400 text-end">
                    {relationTypeTexts.map((text, relationIndex) => (
                      <div key={`${text}-${relationIndex}`}>{text}</div>
                    ))}
                  </div>
                )}
              </div>
            )}
            </div>
          </div>
          {description && <p className="text-xs text-slate-500 dark:text-slate-400 mt-1.5">{description}</p>}
        </CardHeader>
        <CardContent className="p-0">
          {showParameterItemHierarchy && schemaForColumns ? (
            <div className="max-h-[70vh] overflow-y-auto p-2">
              <HierarchyView
                schema={schemaForColumns}
                items={sectionData}
                searchTerm=""
                isLoading={isLoading}
                onAddChild={
                  readOnly
                    ? undefined
                    : (entity) => {
                        setCreateParent(entity ?? null);
                        setIsAddModalOpen(true);
                      }
                }
                onEdit={
                  readOnly
                    ? undefined
                    : (entity) => {
                        if (entity?.id != null) setEditEntityId(String(entity.id));
                      }
                }
                onDelete={
                  readOnly
                    ? undefined
                    : (entity) => {
                        if (entity?.__relationId) setPendingDelete(entity);
                      }
                }
                onViewDetail={(entity) => {
                  if (entity?.id != null) handleViewDetails(entity.id);
                }}
              />
            </div>
          ) : (
          <TableWrapper
            tableConfig={tableConfig}
            columns={columns}
            data={sectionData}
            schema={schemaForColumns ?? undefined}
            showCards={shouldShowCards}
            cardColumns={cardColumns}
            disableAnimation={disableAnimation}
            index={index}
            aggregations={aggregations}
            aggregationAlignment={aggregationAlignment}
            aggregationColumns={aggregationColumns}
            isLoading={isLoading}
          />
          )}
        </CardContent>
      </CardWrapper>
    </motion.div>
    {config.targetSchema && schemaForColumns && (
      <>
        {editEntityId && !readOnly && (
          <FormModal
            schemaId={config.targetSchema}
            mode="edit"
            entityId={editEntityId}
            crudSourceParentSchemaId={sourceSchemaId || schema.id}
            crudSourceParentInstanceId={
              sourceEntityId != null ? String(sourceEntityId) : undefined
            }
            stampCrudSourceOnCreate={
              (section?.repeatingConfig?.addType || 'addOnly') === 'addOnly'
            }
            onSuccess={() => {
              setEditEntityId(null);
              void refresh();
            }}
            onClose={() => setEditEntityId(null)}
          />
        )}
        {isAddModalOpen && !readOnly && (
          <FormModal
            schemaId={config.targetSchema}
            mode="create"
            crudSourceParentSchemaId={sourceSchemaId || schema.id}
            crudSourceParentInstanceId={
              sourceEntityId != null ? String(sourceEntityId) : undefined
            }
            stampCrudSourceOnCreate={
              (section?.repeatingConfig?.addType || 'addOnly') === 'addOnly'
            }
            initialValues={
              createParent?.id != null ? { parent: String(createParent.id) } : undefined
            }
            onSuccess={(created) => {
              void handleHierarchyCreateSuccess(created);
            }}
            onClose={() => {
              setIsAddModalOpen(false);
              setCreateParent(null);
            }}
          />
        )}
        <ConfirmationMessage
          isOpen={pendingDelete != null}
          onOpenChange={(open) => {
            if (!open) setPendingDelete(null);
          }}
          title="Delete item"
          message="Remove this parameter item from the group?"
          variant={relationDeleteType === 'relationOnly' ? 'default' : 'destructive'}
          buttons={[
            {
              label: 'Cancel',
              variant: 'outline',
              action: () => setPendingDelete(null),
            },
            {
              label: 'Delete',
              variant: 'destructive',
              icon: 'Trash2',
              action: () => {
                const entity = pendingDelete;
                setPendingDelete(null);
                if (!entity?.__relationId) return;
                void deleteRelationTableRow({
                  relationId: String(entity.__relationId),
                  itemId: entity.id,
                  targetSchemaId: config.targetSchema,
                  deleteType: relationDeleteType,
                }).then((result) => {
                  if (!result.ok) {
                    toast.error(result.error || 'Failed to delete item');
                    return;
                  }
                  void refresh();
                });
              },
            },
          ]}
        />
      </>
    )}
    </>
  );
};

DynamicRepeatingTableViewer.displayName = 'DynamicRepeatingTableViewer';

