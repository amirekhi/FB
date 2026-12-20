'use client';

import React, { useMemo, useCallback, useState, useEffect, useRef } from 'react';
import { useLatestRef } from '@/gradian-ui/shared/hooks/use-latest-ref';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';
import { TableWrapper } from '../table/components/TableWrapper';
import { TableConfig, TableColumn } from '../table/types';
import { useRepeatingTableColumns } from '../table/hooks/useRepeatingTableColumns';
import { useRepeatingTableData } from '../table/hooks/useRepeatingTableData';
import { RelationActionCell } from '../table/components/RelationActionCell';
import { FormSchema, QuickAction } from '@/gradian-ui/schema-manager/types/form-schema';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { RefreshCw, Plus, List } from 'lucide-react';
import { ConfirmationMessage } from '@/gradian-ui/form-builder/form-elements';
import { TRANSLATION_KEYS } from '@/gradian-ui/shared/translations';
import { getT, getDefaultLanguage, resolveDisplayLabel } from '@/gradian-ui/shared/utils/translation-utils';
import { useLanguageStore } from '@/stores/language.store';
import { loggingCustom } from '@/gradian-ui/shared/utils/logging-custom';
import { LogType } from '@/gradian-ui/shared/configs/log-config';
import { getValueByRole } from '@/gradian-ui/form-builder/form-elements/utils/field-resolver';
import { cn } from '@/gradian-ui/shared/utils';
import { FormModal } from '@/gradian-ui/form-builder/components/FormModal';
import { PopupPicker } from '@/gradian-ui/form-builder/form-elements/components/PopupPicker';
import { NormalizedOption } from '@/gradian-ui/form-builder/form-elements/utils/option-normalizer';
import { apiRequest } from '@/gradian-ui/shared/utils/api';
import { toast } from '@/components/ui/sonner';
import { DEFAULT_LIMIT } from '@/gradian-ui/shared/utils/pagination-utils';
import { getSchemaTranslatedSingularName, getSchemaTranslatedPluralName, getSectionTranslatedDescription, getSectionTranslatedTitle } from '@/gradian-ui/schema-manager/utils/schema-utils';
import { RepeatingSectionButton } from './RepeatingSectionButton';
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
import { useRouter } from 'next/navigation';
import dynamic from 'next/dynamic';

const HierarchyView = dynamic(
  () =>
    import('@/gradian-ui/data-display/hierarchy/HierarchyView').then((m) => ({
      default: m.HierarchyView,
    })),
  { ssr: false },
);

interface RepeatingSectionDialogProps {
  isOpen: boolean;
  onClose: () => void;
  sectionId: string;
  sectionTitle: string;
  schema: FormSchema;
  entityData: any;
  entityId?: string;
}

export const RepeatingSectionDialog: React.FC<RepeatingSectionDialogProps> = ({
  isOpen,
  onClose,
  sectionId,
  sectionTitle,
  schema,
  entityData,
  entityId,
}) => {
  const section = useMemo(
    () => schema.sections?.find((s) => s.id === sectionId),
    [schema.sections, sectionId]
  );

  const router = useRouter();
  const language = useLanguageStore((s) => s.language) ?? getDefaultLanguage();
  const defaultLang = getDefaultLanguage();
  const sectionTitleStr = typeof sectionTitle === 'string' ? sectionTitle : (resolveDisplayLabel(sectionTitle, language, defaultLang) || sectionId);
  const tableDataState = useRepeatingTableData({
    config: {
      id: sectionId,
      schemaId: schema.id,
      sectionId,
      title: sectionTitleStr,
      description: section ? getSectionTranslatedDescription(section, language, section.description ?? '') : undefined,
      targetSchema: section?.repeatingConfig?.targetSchema,
      relationTypeId: section?.repeatingConfig?.relationTypeId,
    },
    schema,
    data: entityData,
    sourceSchemaId: schema.id,
    sourceId: entityId,
    initialTargetSchema: null,
  });

  const {
    isRelationBased,
    section: resolvedSection,
    sectionData,
    fieldsToDisplay,
    targetSchemaData,
    isLoadingRelations,
    isLoadingTargetSchema,
    refresh,
  } = tableDataState;

  const effectiveSection = resolvedSection || section;

  const schemaForColumns = isRelationBased ? targetSchemaData : schema;
  const isLoading = isLoadingRelations || (isRelationBased && isLoadingTargetSchema);

  // Repeating sections on the schema shown in this dialog's table (for nested popup-over-popup)
  const nestedRepeatingSections = useMemo(() => {
    return Array.isArray(schemaForColumns?.sections)
      ? schemaForColumns.sections.filter((s) => s.isRepeatingSection)
      : [];
  }, [schemaForColumns?.sections]);

  const nestedRepeatingSectionFieldIds = useMemo(() => {
    const fieldIds = new Set<string>();
    const fields = Array.isArray(schemaForColumns?.fields) ? schemaForColumns.fields : [];
    nestedRepeatingSections.forEach((nestedSection) => {
      fields
        .filter((field: any) => field.sectionId === nestedSection.id)
        .forEach((field: any) => fieldIds.add(field.id));
    });
    return fieldIds;
  }, [nestedRepeatingSections, schemaForColumns?.fields]);

  const showParameterItemHierarchy =
    schemaForColumns?.id === 'parameter-items' &&
    schemaForColumns?.allowHierarchicalParent === true;

  const fieldsForTable = useMemo(
    () => fieldsToDisplay.filter((field: any) => !nestedRepeatingSectionFieldIds.has(field.id)),
    [fieldsToDisplay, nestedRepeatingSectionFieldIds],
  );
  
  // State for edit modal
  const [editEntityId, setEditEntityId] = useState<string | null>(null);
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [createParent, setCreateParent] = useState<any | null>(null);
  const [triggeredRepeatingAddAction, setTriggeredRepeatingAddAction] =
    useState<QuickAction | null>(null);
  const clearTriggeredRepeatingAddAction = useCallback(() => {
    setTriggeredRepeatingAddAction(null);
  }, []);
  const [isPickerOpen, setIsPickerOpen] = useState(false);
  const [deleteConfirmDialog, setDeleteConfirmDialog] = useState<{ open: boolean; relationId: string | null; targetId: string | null }>({
    open: false,
    relationId: null,
    targetId: null,
  });
  const [nestedRepeatingSectionDialog, setNestedRepeatingSectionDialog] = useState<{
    isOpen: boolean;
    sectionId: string;
    sectionTitle: string;
    entityData: any;
    entityId?: string;
  } | null>(null);
  const nestedRepeatingSectionDialogRef = useLatestRef(nestedRepeatingSectionDialog);

  // Localized schema names
  const schemaSingularName = useMemo(
    () =>
      getSchemaTranslatedSingularName(
        schema,
        language,
        schema.singular_name || getT(TRANSLATION_KEYS.LABEL_ITEM, language, defaultLang),
      ),
    [schema, language, defaultLang],
  );

  // Get parent entity title using getValueByRole (safe for translation arrays)
  const parentTitle = useMemo(() => {
    if (!entityData) return '';
    const raw =
      getValueByRole(schema, entityData, 'title') ||
      (entityData && (entityData.name || entityData.title)) ||
      '';
    return resolveDisplayLabel(raw, language, defaultLang);
  }, [schema, entityData, language, defaultLang]);

  // Get repeating config and addType
  const repeatingConfig = effectiveSection?.repeatingConfig;
  const addType = repeatingConfig?.addType || 'addOnly';
  const isConnectToSchema =
    repeatingConfig?.fieldRelationType === 'connectToSchema';
  const maxItems = repeatingConfig?.maxItems;
  const currentItemsCount = sectionData?.length || 0;
  const canAddMore = maxItems === undefined || maxItems === 0 || currentItemsCount < maxItems;

  const currentEntityId = entityId || entityData?.id;
  const targetSchemaId =
    isRelationBased && repeatingConfig?.targetSchema ? repeatingConfig.targetSchema : schema.id;

  const sectionAddQuickAction = useMemo(
    () =>
      findRepeatingSectionAddQuickAction(
        schema?.id,
        sectionId,
        schema?.detailPageMetadata?.quickActions,
      ),
    [schema?.id, schema?.detailPageMetadata?.quickActions, sectionId],
  );

  /** Set when the section's quick action sends row Edit to a URL instead of the edit form. */
  const sectionEditQuickAction = useMemo(
    () =>
      findRepeatingSectionEditQuickAction(
        schema?.id,
        sectionId,
        schema?.detailPageMetadata?.quickActions,
      ),
    [schema?.id, schema?.detailPageMetadata?.quickActions, sectionId],
  );

  const handleSectionAddClick = useCallback(() => {
    if (!currentEntityId) return;

    if (sectionAddQuickAction) {
      if (isUrlQuickAction(sectionAddQuickAction)) {
        const rowData = {
          ...(entityData && typeof entityData === 'object' ? entityData : {}),
          id: currentEntityId,
        } as Record<string, unknown>;
        executeUrlQuickAction(sectionAddQuickAction, schema, rowData, {
          routerPush: (url) => router.push(url),
          forceNewTab: sectionAddQuickAction.openInNewTab === true,
        });
        return;
      }
      setTriggeredRepeatingAddAction(sectionAddQuickAction);
      return;
    }

    setCreateParent(null);
    setIsAddModalOpen(true);
  }, [currentEntityId, sectionAddQuickAction, entityData, schema, router]);

  // Localized target schema names (for relation-based sections)
  const targetSchemaSingularName = useMemo(() => {
    if (!targetSchemaId) return '';
    const s = (targetSchemaData as FormSchema | undefined) || schema;
    return getSchemaTranslatedSingularName(
      s,
      language,
      s.singular_name || s.plural_name || targetSchemaId,
    );
  }, [targetSchemaData, schema, targetSchemaId, language, defaultLang]);

  const targetSchemaPluralName = useMemo(() => {
    if (!targetSchemaId) return '';
    const s = (targetSchemaData as FormSchema | undefined) || schema;
    return getSchemaTranslatedPluralName(
      s,
      language,
      s.plural_name || s.singular_name || targetSchemaId,
    );
  }, [targetSchemaData, schema, targetSchemaId, language, defaultLang]);

  // For unique selection, exclude already-related IDs from picker
  const selectedIds: string[] = useMemo(
    () =>
      isRelationBased
        ? (sectionData || [])
            .map((item: any) => (item?.id != null ? String(item.id) : null))
            .filter((id: string | null): id is string => Boolean(id))
        : [],
    [isRelationBased, sectionData]
  );

  const shouldExcludeIds = isRelationBased && repeatingConfig?.isUnique === true;

  const handleDeleteClick = useCallback((relationId: string, targetId?: string, e?: React.MouseEvent) => {
    if (e && typeof e.preventDefault === 'function') {
      e.preventDefault();
    }
    if (e && typeof e.stopPropagation === 'function') {
      e.stopPropagation();
    }
    setDeleteConfirmDialog({ open: true, relationId, targetId: targetId ?? null });
  }, []);

  const handleRefreshClick = useCallback(
    async (event: React.MouseEvent<HTMLButtonElement>) => {
      event.preventDefault();
      event.stopPropagation();
      await refresh();
    },
    [refresh]
  );

  const handleViewDetails = useCallback(
    (itemId: string | number) => {
      const navigationSchemaId = isRelationBased && section?.repeatingConfig?.targetSchema
        ? section.repeatingConfig.targetSchema
        : schema.id;
      window.open(`/page/${navigationSchemaId}/${itemId}`, '_blank');
    },
    [isRelationBased, section, schema.id]
  );

  const handleEditDetails = useCallback(
    (itemId: string | number) => {
      if (
        sectionEditQuickAction &&
        currentEntityId &&
        executeRepeatingSectionEditUrl(
          sectionEditQuickAction,
          schema,
          {
            ...(entityData && typeof entityData === 'object' ? entityData : {}),
            id: currentEntityId,
          } as Record<string, unknown>,
          { id: itemId },
          { routerPush: (url) => router.push(url) },
        )
      ) {
        return;
      }
      setEditEntityId(String(itemId));
    },
    [sectionEditQuickAction, currentEntityId, schema, entityData, router]
  );

  const actionCellRenderer = useCallback(
    (_row: any, itemId: string | number | undefined) => {
      if (!itemId) return null;
      const relationId = _row?.__relationId;
      return (
        <RelationActionCell
          itemId={itemId}
          relationId={relationId}
          onView={handleViewDetails}
          onEdit={handleEditDetails}
          onDeleteClick={
            relationId
              ? (relId) => handleDeleteClick(String(relId), itemId ? String(itemId) : undefined)
              : undefined
          }
          allowSetIsCurrent={repeatingConfig?.allowEdgeIsCurrent === true}
          isCurrent={_row?.__isCurrent === true}
          onSetIsCurrent={refresh}
        />
      );
    },
    [handleEditDetails, handleViewDetails, handleDeleteClick, refresh, repeatingConfig?.allowEdgeIsCurrent]
  );

  const baseColumns = useRepeatingTableColumns({
    fields: fieldsForTable,
    schemaForColumns: schemaForColumns || null,
    // Only show actions column for connectToSchema type (relation-based), not for addFields type
    renderActionCell: isConnectToSchema ? actionCellRenderer : undefined,
    getRowId: (row) => row?.id,
    showForceColumn: false, // Don't show force column in dialog
  });

  const nestedRepeatingSectionColumns: TableColumn[] = useMemo(() => {
    if (!schemaForColumns || nestedRepeatingSections.length === 0) return [];

    return nestedRepeatingSections.map((nestedSection) => {
      const isNestedRelationBased = !!(
        nestedSection.repeatingConfig?.targetSchema && nestedSection.repeatingConfig?.relationTypeId
      );
      const nestedSectionTitle = getSectionTranslatedTitle(
        nestedSection,
        language,
        nestedSection.title || nestedSection.id,
      );

      return {
        id: `repeating-section-${nestedSection.id}`,
        label: nestedSectionTitle,
        accessor: (row: any) => {
          if (isNestedRelationBased) return null;
          const nestedData = row[nestedSection.id];
          return Array.isArray(nestedData) ? nestedData.length : 0;
        },
        sortable: !isNestedRelationBased,
        align: 'center',
        width: 150,
        allowWrap: false,
        cellClassName: 'overflow-visible',
        render: (_value: any, row: any) => {
          if (row?.id == null) return null;

          let itemCount: number | null = null;
          if (!isNestedRelationBased) {
            const nestedData = row[nestedSection.id];
            itemCount = Array.isArray(nestedData) ? nestedData.length : 0;
          }

          return (
            <div
              className="flex items-center justify-center gap-2 overflow-visible"
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
              }}
            >
              <RepeatingSectionButton
                sectionId={nestedSection.id}
                sectionTitle={nestedSectionTitle}
                entityData={row}
                entityId={String(row.id)}
                itemCount={itemCount}
                isActive={(() => {
                  const dialog = nestedRepeatingSectionDialogRef.current;
                  return (
                    Boolean(dialog?.isOpen) &&
                    dialog?.sectionId === nestedSection.id &&
                    String(dialog?.entityId ?? '') === String(row.id ?? '')
                  );
                })()}
                onOpen={({ sectionId: nestedSectionId, sectionTitle, entityData, entityId }) => {
                  setNestedRepeatingSectionDialog({
                    isOpen: true,
                    sectionId: nestedSectionId,
                    sectionTitle: sectionTitle || nestedSectionId,
                    entityData,
                    entityId,
                  });
                }}
              />
            </div>
          );
        },
      } as TableColumn;
    });
  }, [
    nestedRepeatingSections,
    schemaForColumns,
    language,
    defaultLang,
    // Re-render nested launcher cells so `isActive` / spinner tracks dialog open state.
    nestedRepeatingSectionDialog?.isOpen,
    nestedRepeatingSectionDialog?.sectionId,
    nestedRepeatingSectionDialog?.entityId,
  ]);

  const columns = useMemo(
    () => [...baseColumns, ...nestedRepeatingSectionColumns],
    [baseColumns, nestedRepeatingSectionColumns],
  );

  const tableConfig: TableConfig = useMemo(
    () => ({
      id: `dialog-table-${sectionId}`,
      columns,
      data: sectionData,
      pagination: {
        enabled: sectionData.length > 10,
        pageSize: DEFAULT_LIMIT,
        showPageSizeSelector: true,
        pageSizeOptions: [5, 10, 25, 50],
        alwaysShow: false,
      },
      sorting: {
        enabled: true,
      },
      filtering: {
        enabled: false,
      },
      selection: {
        enabled: false,
      },
      emptyState: {
        message: getT(TRANSLATION_KEYS.MESSAGE_NO_ITEMS_AVAILABLE, language, defaultLang),
      },
      loading: isLoading,
      striped: true,
      hoverable: true,
      bordered: true,
      stickyHeader: true,
      scroll: {
        enabled: true,
        maxHeight: '100%',
      },
    }),
    [columns, sectionData, sectionId, isLoading, language, defaultLang]
  );

  const handleSelectFromPicker = useCallback(
    async (selectedItems: NormalizedOption[], rawItems: any[]) => {
      // Validate required parameters
      if (!currentEntityId) {
        toast.error('Cannot create relation', {
          description: 'Source entity ID is missing. Please save the form first.',
        });
        setIsPickerOpen(false);
        return;
      }

      if (!repeatingConfig?.relationTypeId) {
        toast.error('Cannot create relation', {
          description: 'Relation type is not configured for this section.',
        });
        setIsPickerOpen(false);
        return;
      }

      if (!targetSchemaId) {
        toast.error('Cannot create relation', {
          description: 'Target schema is not configured for this section.',
        });
        setIsPickerOpen(false);
        return;
      }

      try {
        const normalizedSelections = Array.isArray(selectedItems) ? selectedItems : [];
        const existingIds = new Set(selectedIds.map((id) => String(id)));
        
        // Extract IDs from normalized selections
        const selectionIds = normalizedSelections
          .map((selection) => selection?.id)
          .filter((id): id is string => Boolean(id));
        
        // Also check rawItems for fallback
        const rawItemIds = Array.isArray(rawItems)
          ? rawItems.map((item) => item?.id).filter((id): id is string => Boolean(id))
          : [];
        
        // Combine and deduplicate IDs
        const allCandidateIds = Array.from(new Set([...selectionIds, ...rawItemIds]));
        
        // Filter out already existing relations
        const toCreateIds = allCandidateIds.filter((id) => !existingIds.has(String(id)));

        if (toCreateIds.length === 0) {
          toast.info('Item already linked', {
            description: 'This item is already linked to the current record.',
          });
          setIsPickerOpen(false);
          return;
        }

        // Create relation operations
        const operations = toCreateIds.map((targetId) =>
          apiRequest('/api/relations', {
            method: 'POST',
            body: {
              sourceSchema: schema.id,
              sourceId: currentEntityId,
              targetSchema: targetSchemaId,
              targetId,
              relationTypeId: repeatingConfig.relationTypeId,
            },
            callerName: 'RepeatingSectionDialog.createRelationsFromPicker',
          })
        );

        // Execute all operations
        const results = await Promise.all(operations);
        
        // Check for failures
        const failedResults = results.filter((response) => !response?.success);
        const successCount = results.length - failedResults.length;

        if (failedResults.length > 0) {
          loggingCustom(LogType.CLIENT_LOG, 'error', `Failed to create one or more relations from picker: ${JSON.stringify(failedResults)}`);
          const errorMessages = failedResults
            .map((r) => r.error || 'Unknown error')
            .join(', ');
          
          if (successCount > 0) {
            toast.warning('Partial success', {
              description: `Created ${successCount} relation(s), but ${failedResults.length} failed: ${errorMessages}`,
            });
          } else {
            toast.error('Failed to create relation', {
              description: errorMessages || 'An error occurred while creating the relation.',
            });
          }
        } else {
          toast.success('Relation created', {
            description: `Successfully linked ${successCount} item(s).`,
          });
        }

        // Refresh the table data
        await refresh();
      } catch (error) {
        loggingCustom(LogType.CLIENT_LOG, 'error', `Error creating relation from picker: ${error instanceof Error ? error.message : String(error)}`);
        toast.error('Error creating relation', {
          description: error instanceof Error ? error.message : 'An unexpected error occurred.',
        });
      } finally {
        setIsPickerOpen(false);
      }
    },
    [currentEntityId, repeatingConfig?.relationTypeId, schema.id, targetSchemaId, selectedIds, refresh]
  );

  useEffect(() => {
    if (!isOpen) {
      setNestedRepeatingSectionDialog(null);
    }
  }, [isOpen]);

  // Prevent clicks inside dialog from propagating to parent elements
  const stopPropagation = useCallback((e: React.MouseEvent | React.PointerEvent) => {
    e.stopPropagation();
  }, []);

  // Prevent row clicks from propagating - just consume the event
  const handleTableRowClick = useCallback((row: any, index: number) => {
    // Do nothing - just prevent event from propagating to parent
  }, []);

  const handleRemoveRelation = useCallback(
    async (relationId: string, targetId?: string | null) => {
      try {
        const deleteType = repeatingConfig?.deleteType || 'itemAndRelation';
        // Delete relation first
        const relationResponse = await apiRequest(`/api/relations/${relationId}`, {
          method: 'DELETE',
          callerName: 'RepeatingSectionDialog.removeRelation',
        });

        if (!relationResponse.success) {
          loggingCustom(LogType.CLIENT_LOG, 'error', `Failed to delete relation: ${relationResponse.error}`);
        } else if (
          deleteType === 'itemAndRelation' &&
          targetId &&
          targetSchemaId &&
          targetSchemaId !== 'schemas' // Never attempt to delete schema definitions
        ) {
          // If configured, also delete the target item (skip for schemas catalog)
          const itemResponse = await apiRequest(`/api/data/${targetSchemaId}/${targetId}`, {
            method: 'DELETE',
            callerName: 'RepeatingSectionDialog.removeRelation.deleteTarget',
          });
          if (!itemResponse.success) {
            loggingCustom(LogType.CLIENT_LOG, 'error', `Failed to delete target item: ${itemResponse.error}`);
          }
        }

        await refresh();
      } catch (error) {
        loggingCustom(LogType.CLIENT_LOG, 'error', `Error removing relation: ${error instanceof Error ? error.message : String(error)}`);
      } finally {
        setDeleteConfirmDialog({ open: false, relationId: null, targetId: null });
      }
    },
    [refresh, repeatingConfig?.deleteType, targetSchemaId]
  );

  return (
    <>
      <Dialog open={isOpen} onOpenChange={onClose}>
        <DialogContent
          // Inherit elevated host (e.g. FormModal) so this sits above the parent modal.
          elevated
          elevatedStack={4}
          className="!flex h-[85vh] max-h-[85vh] w-[95vw] min-h-0 flex-col overflow-hidden p-3 sm:w-full sm:max-w-5xl sm:p-4 lg:max-w-6xl lg:p-6 xl:max-w-7xl"
          onClick={stopPropagation}
          onMouseDown={stopPropagation}
          onPointerDown={stopPropagation}
        >
            <DialogHeader className="shrink-0">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
              <div className="flex min-w-0 flex-1 flex-col pe-8 sm:pe-2">
                  <DialogTitle className="min-w-0 truncate text-base font-semibold leading-normal py-0.5 sm:text-xl">
                    {resolveDisplayLabel(sectionTitle, language, defaultLang)}
                  </DialogTitle>
                  {parentTitle && (
                    // truncate + overflow:hidden clips Persian/Arabic descenders without leading/padding
                    <p className="mt-1 min-w-0 truncate text-sm font-semibold leading-normal py-0.5 text-violet-700 dark:text-violet-300">
                      {schemaSingularName}: {parentTitle}
                    </p>
                  )}
              </div>
              <div className="flex flex-wrap items-center gap-2 shrink-0 pe-12">
                {/* Select from existing data */}
                {isRelationBased &&
                  repeatingConfig?.fieldRelationType === 'connectToSchema' &&
                  (addType === 'canSelectFromData' || addType === 'mustSelectFromData') &&
                  targetSchemaId &&
                  canAddMore && (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        setIsPickerOpen(true);
                      }}
                      disabled={isLoading || !currentEntityId}
                      className="text-xs inline-flex items-center gap-1.5"
                    >
                      <List className="h-3.5 w-3.5" />
                      {/* "Select" is kept as simple English verb; schema name is localized */}
                      Select {targetSchemaPluralName || targetSchemaId}
                    </Button>
                  )}

                {/* Add new related item (or section quick action, e.g. Change Assessment) */}
                {isRelationBased &&
                  repeatingConfig?.fieldRelationType === 'connectToSchema' &&
                  addType !== 'mustSelectFromData' &&
                  targetSchemaId &&
                  canAddMore && (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        handleSectionAddClick();
                      }}
                      disabled={isLoading || !currentEntityId}
                      className="text-xs inline-flex items-center gap-1.5"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      {sectionAddQuickAction
                        ? resolveDisplayLabel(sectionAddQuickAction.label, language, defaultLang)
                        : `${getT(TRANSLATION_KEYS.BUTTON_ADD, language, defaultLang)} ${
                            targetSchemaSingularName || targetSchemaId
                          }`.trim()}
                    </Button>
                  )}

                <Button
                  type="button"
                  variant="square"
                  size="icon"
                  onClick={handleRefreshClick}
                  disabled={isLoading}
                  className={cn(
                    'text-slate-500 dark:text-slate-300 hover:squircle-violet-50 hover:squircle-border-violet-200',
                    'dark:hover:squircle-violet-500/15 dark:hover:squircle-border-violet-500/40',
                    'hover:text-violet-700! dark:hover:text-violet-200!'
                  )}
                  aria-label="Refresh table"
                >
                  <RefreshCw
                    className={cn(
                      'h-4 w-4',
                      isLoading && 'animate-spin text-violet-600! dark:text-violet-400!'
                    )}
                  />
                </Button>
              </div>
            </div>
          </DialogHeader>
          <div
            className="mt-2 flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden"
            onClick={stopPropagation}
            onMouseDown={stopPropagation}
          >
            <div className="mb-1 flex shrink-0 items-center justify-end pe-1">
              {isLoading ? (
                <Badge variant="secondary" className="animate-pulse shrink-0">
                  {getT(TRANSLATION_KEYS.MESSAGE_LOADING_ITEMS, language, defaultLang)}
                </Badge>
              ) : (
                <Badge variant="secondary" className="shrink-0">
                  {sectionData.length}{' '}
                  {getT(TRANSLATION_KEYS.LABEL_ITEM, language, defaultLang)}
                </Badge>
              )}
            </div>
            <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
              {showParameterItemHierarchy && schemaForColumns ? (
                <div className="min-h-0 flex-1 overflow-y-auto pe-1">
                  <HierarchyView
                    schema={schemaForColumns}
                    items={sectionData}
                    searchTerm=""
                    isLoading={isLoading}
                    onAddChild={(entity) => {
                      if (sectionAddQuickAction) {
                        handleSectionAddClick();
                        return;
                      }
                      setCreateParent(entity ?? null);
                      setIsAddModalOpen(true);
                    }}
                    onEdit={(entity) => {
                      if (entity?.id != null) setEditEntityId(String(entity.id));
                    }}
                    onDelete={(entity) => {
                      const relationId = entity?.__relationId;
                      if (!relationId) return;
                      setDeleteConfirmDialog({
                        open: true,
                        relationId: String(relationId),
                        targetId: entity?.id != null ? String(entity.id) : null,
                      });
                    }}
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
                showCards={false}
                disableAnimation={false}
                index={0}
                isLoading={isLoading}
                onRowClick={handleTableRowClick}
                schema={schemaForColumns || undefined}
              />
              )}
            </div>
          </div>
        </DialogContent>
      </Dialog>
      
      {/* Edit Modal - rendered outside to avoid nested dialogs */}
      {editEntityId && targetSchemaId && (
        <FormModal
          schemaId={targetSchemaId}
          mode="edit"
          entityId={editEntityId}
          crudSourceParentSchemaId={schema.id}
          crudSourceParentInstanceId={
            currentEntityId != null ? String(currentEntityId) : undefined
          }
          stampCrudSourceOnCreate={addType === 'addOnly'}
          onSuccess={() => {
            setEditEntityId(null);
            // Refresh the table data
            refresh();
          }}
          onClose={() => {
            setEditEntityId(null);
          }}
        />
      )}

      {/* Add related item modal — skipped when section Add is bound to a quick action */}
      {isRelationBased &&
        repeatingConfig?.fieldRelationType === 'connectToSchema' &&
        !sectionAddQuickAction &&
        isAddModalOpen &&
        targetSchemaId && (
          <FormModal
            schemaId={targetSchemaId}
            mode="create"
            crudSourceParentSchemaId={schema.id}
            crudSourceParentInstanceId={
              currentEntityId != null ? String(currentEntityId) : undefined
            }
            stampCrudSourceOnCreate={addType === 'addOnly'}
            initialValues={
              createParent?.id != null ? { parent: String(createParent.id) } : undefined
            }
            onSuccess={async (createdEntity) => {
              setIsAddModalOpen(false);
              setCreateParent(null);
              const newEntityId =
                createdEntity?.id || (createdEntity as any)?.data?.id;

              if (currentEntityId && newEntityId && repeatingConfig?.relationTypeId) {
                try {
                  const relationResponse = await apiRequest('/api/relations', {
                    method: 'POST',
                    body: {
                      sourceSchema: schema.id,
                      sourceId: currentEntityId,
                      targetSchema: targetSchemaId,
                      targetId: newEntityId,
                      relationTypeId: repeatingConfig.relationTypeId,
                    },
                  });

                  if (!relationResponse.success) {
                    loggingCustom(LogType.CLIENT_LOG, 'error', `Failed to create relation for new item: ${relationResponse.error}`);
                  } else {
                    await refresh();
                  }
                } catch (error) {
                  loggingCustom(LogType.CLIENT_LOG, 'error', `Error creating relation for new item: ${error instanceof Error ? error.message : String(error)}`);
                }
              }
            }}
            onClose={() => {
              setIsAddModalOpen(false);
              setCreateParent(null);
            }}
          />
        )}

      {sectionAddQuickAction && !isUrlQuickAction(sectionAddQuickAction) ? (
        <DynamicQuickActions
          actions={[sectionAddQuickAction]}
          schema={schema}
          data={entityData}
          hideActionButtons
          triggeredAction={triggeredRepeatingAddAction}
          onTriggeredActionHandled={clearTriggeredRepeatingAddAction}
        />
      ) : null}

      {/* Popup picker for selecting existing related items */}
      {isRelationBased &&
        repeatingConfig?.fieldRelationType === 'connectToSchema' &&
        isPickerOpen &&
        targetSchemaId && (
          <PopupPicker
            isOpen={isPickerOpen}
            onClose={() => setIsPickerOpen(false)}
            schemaId={targetSchemaId}
            schema={targetSchemaData || undefined}
            onSelect={handleSelectFromPicker}
            title={`Select ${targetSchemaPluralName || targetSchemaId}`}
            description={`Choose existing ${
              targetSchemaSingularName ||
              getT(TRANSLATION_KEYS.LABEL_ITEM, language, defaultLang)
            } to link to this record`}
            excludeIds={shouldExcludeIds ? selectedIds : undefined}
            selectedIds={selectedIds}
            canViewList={true}
            viewListUrl={`/page/${targetSchemaId}`}
            allowMultiselect={false}
          />
        )}

      {/* Nested repeating section dialog (popup over popup) */}
      {nestedRepeatingSectionDialog?.isOpen && schemaForColumns && (
        <RepeatingSectionDialog
          isOpen={nestedRepeatingSectionDialog.isOpen}
          onClose={() => setNestedRepeatingSectionDialog(null)}
          sectionId={nestedRepeatingSectionDialog.sectionId}
          sectionTitle={nestedRepeatingSectionDialog.sectionTitle}
          schema={schemaForColumns}
          entityData={nestedRepeatingSectionDialog.entityData}
          entityId={nestedRepeatingSectionDialog.entityId}
        />
      )}

      {/* Delete Confirmation Dialog for relation-based sections */}
      <ConfirmationMessage
        isOpen={deleteConfirmDialog.open}
        onOpenChange={(open) =>
          setDeleteConfirmDialog((prev) => ({ ...prev, open }))
        }
        title={repeatingConfig?.deleteType === 'relationOnly' ? [{ en: 'Remove Relation' }, { fa: 'حذف ارتباط' }, { ar: 'إزالة العلاقة' }, { es: 'Quitar relación' }, { fr: 'Supprimer la relation' }, { de: 'Beziehung entfernen' }, { it: 'Rimuovi relazione' }, { ru: 'Удалить связь' }] : [{ en: 'Delete Item' }, { fa: 'حذف آیتم' }, { ar: 'حذف العنصر' }, { es: 'Eliminar elemento' }, { fr: 'Supprimer l\'élément' }, { de: 'Element löschen' }, { it: 'Elimina elemento' }, { ru: 'Удалить элемент' }]}
        message={repeatingConfig?.deleteType === 'relationOnly' ? [{ en: 'Are you sure you want to remove this relation? The related item will remain but will no longer be linked to this record.' }, { fa: 'آیا مطمئن هستید که می‌خواهید این ارتباط را حذف کنید؟ آیتم مرتبط باقی می‌ماند اما دیگر به این رکورد متصل نخواهد بود.' }, { ar: 'هل أنت متأكد أنك تريد إزالة هذه العلاقة؟ سيبقى العنصر المرتبط لكنه لن يكون مرتبطًا بهذا السجل.' }, { es: '¿Está seguro de que desea quitar esta relación? El elemento relacionado permanecerá pero ya no estará vinculado a este registro.' }, { fr: 'Voulez-vous vraiment supprimer cette relation ? L\'élément associé restera mais ne sera plus lié à cet enregistrement.' }, { de: 'Möchten Sie diese Beziehung wirklich entfernen? Das zugehörige Element bleibt erhalten, ist aber nicht mehr mit diesem Datensatz verknüpft.' }, { it: 'Sei sicuro di voler rimuovere questa relazione? L\'elemento correlato rimarrà ma non sarà più collegato a questo record.' }, { ru: 'Вы уверены, что хотите удалить эту связь? Связанный элемент останется, но больше не будет связан с этой записью.' }] : [{ en: 'Are you sure you want to delete this item and its relation? This action cannot be undone.' }, { fa: 'آیا مطمئن هستید که می‌خواهید این آیتم و ارتباط آن را حذف کنید؟ این عمل قابل بازگشت نیست.' }, { ar: 'هل أنت متأكد أنك تريد حذف هذا العنصر وعلاقته؟ لا يمكن التراجع عن هذا الإجراء.' }, { es: '¿Está seguro de que desea eliminar este elemento y su relación? Esta acción no se puede deshacer.' }, { fr: 'Voulez-vous vraiment supprimer cet élément et sa relation ? Cette action est irréversible.' }, { de: 'Möchten Sie dieses Element und seine Beziehung wirklich löschen? Diese Aktion kann nicht rückgängig gemacht werden.' }, { it: 'Sei sicuro di voler eliminare questo elemento e la sua relazione? Questa azione non può essere annullata.' }, { ru: 'Вы уверены, что хотите удалить этот элемент и его связь? Это действие нельзя отменить.' }]}
        variant={repeatingConfig?.deleteType === 'relationOnly' ? 'default' : 'destructive'}
        buttons={[
          {
            label: getT(TRANSLATION_KEYS.BUTTON_CANCEL, language, defaultLang),
            variant: 'outline',
            action: () => setDeleteConfirmDialog({ open: false, relationId: null, targetId: null }),
          },
          {
            label: repeatingConfig?.deleteType === 'relationOnly' ? getT(TRANSLATION_KEYS.BUTTON_REMOVE, language, defaultLang) : getT(TRANSLATION_KEYS.BUTTON_DELETE, language, defaultLang),
            variant: repeatingConfig?.deleteType === 'relationOnly' ? 'default' : 'destructive',
            icon: 'Trash2',
            action: () => {
              if (deleteConfirmDialog.relationId) {
                handleRemoveRelation(deleteConfirmDialog.relationId, deleteConfirmDialog.targetId);
              }
            },
          },
        ]}
      />
    </>
  );
};

RepeatingSectionDialog.displayName = 'RepeatingSectionDialog';

