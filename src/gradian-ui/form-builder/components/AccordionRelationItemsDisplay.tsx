'use client';

import React, { useCallback, useMemo } from 'react';
import dynamic from 'next/dynamic';
import { DataRelation, FormSchema } from '@/gradian-ui/schema-manager/types/form-schema';
import { getDynamicCardSurfaceShellClassName } from '@/gradian-ui/data-display/utils/interactive-surface-hover';
import { getValueByRole } from '../form-elements/utils/field-resolver';
import { cn } from '@/gradian-ui/shared/utils';
import {
  TableConfig,
  TableWrapper,
  useRepeatingTableColumns,
} from '@/gradian-ui/data-display/table';
import { useFitHeightToDialog } from '@/gradian-ui/form-builder/hooks/use-fit-height-to-dialog';
import { FORM_SECTION_CONTAINER_CLASS } from '@/gradian-ui/form-builder/utils/form-section-layout';
import { isFieldHiddenInListOrRelatedTable } from '@/gradian-ui/schema-manager/utils/list-view-field-visibility.util';

/** Lazy: static import pulls DynamicCard into PopupPicker→FormModal→shell and breaks Turbopack chunks. */
const DynamicCardRenderer = dynamic(
  () =>
    import('@/gradian-ui/data-display/components/DynamicCardRenderer').then((m) => ({
      default: m.DynamicCardRenderer,
    })),
  { ssr: false },
);

const HierarchyView = dynamic(
  () =>
    import('@/gradian-ui/data-display/hierarchy/HierarchyView').then((m) => ({
      default: m.HierarchyView,
    })),
  { ssr: false },
);

export type AccordionRelationViewMode = 'hierarchy' | 'grid' | 'list' | 'table';

function enrichEntityWithTitle(
  entity: any,
  index: number,
  targetSchemaData: FormSchema | null,
  targetSchema?: string,
): any {
  if (!targetSchemaData) return entity;

  const singularName = targetSchemaData.singular_name || targetSchemaData.name || 'Item';
  const fallbackTitle = `${singularName} ${index + 1}`;
  const titleField = targetSchemaData.fields?.find((f) => f.role === 'title');
  const hasTitleRole = !!titleField;

  if (hasTitleRole) {
    const titleValue = getValueByRole(targetSchemaData, entity, 'title');
    if (!titleValue || titleValue === '' || titleValue === 'Unknown') {
      return { ...entity, [titleField!.name]: fallbackTitle };
    }
    return entity;
  }

  if (!entity.name || entity.name === '' || entity.name === 'Unknown') {
    return { ...entity, name: fallbackTitle };
  }
  return entity;
}

export interface AccordionRelationItemsDisplayProps {
  items: any[];
  relations: DataRelation[];
  targetSchemaData: FormSchema | null;
  targetSchema?: string;
  sectionId: string;
  sectionView: AccordionRelationViewMode;
  containerClass: string;
  pendingAddedIds?: string[];
  isLoading: boolean;
  isLoadingTargetSchema: boolean;
  onRemovePending?: (sectionId: string, entityId: string, isPendingAdded: boolean) => void;
  getRelationEntityCardHandlers: (
    relation: DataRelation | undefined,
    isPendingAdded: boolean,
  ) => {
    onViewDetail: (data: { id?: string }) => void;
    onEdit?: (data: { id?: string }) => void;
    onDelete?: (data: { id?: string }) => void;
  };
  renderRelationEntityActionsMenu: (
    relation: DataRelation | undefined,
    entityId: string | null | undefined,
    isPendingAdded: boolean,
  ) => React.ReactNode;
  navigateToRelatedEntityPage: (entityId: string | null | undefined) => void;
  handleEditEntity: (entityId: string, relationId: string) => void;
  handleDeleteClick: (relationId: string, e?: React.MouseEvent) => void;
  getRelatedEntityViewHref: (entityId: string | null | undefined) => string | null | undefined;
  /** Hierarchy: add a child under the given parent entity (or root when nullish). */
  onHierarchyAddChild?: (parentEntity: any | null) => void;
  /** When true, row actions can set edge isCurrent. */
  allowSetIsCurrent?: boolean;
  /** Refresh relations after Set as current. */
  onSetIsCurrent?: () => Promise<void> | void;
  /** When true (parent form read-only), hide hierarchy edit/delete/add. */
  mutationsDisabled?: boolean;
}

export const AccordionRelationItemsDisplay: React.FC<AccordionRelationItemsDisplayProps> = ({
  items,
  relations,
  targetSchemaData,
  targetSchema,
  sectionId,
  sectionView,
  containerClass,
  pendingAddedIds,
  isLoading,
  isLoadingTargetSchema,
  onRemovePending,
  getRelationEntityCardHandlers,
  renderRelationEntityActionsMenu,
  navigateToRelatedEntityPage,
  handleEditEntity,
  handleDeleteClick,
  getRelatedEntityViewHref,
  onHierarchyAddChild,
  allowSetIsCurrent = false,
  onSetIsCurrent,
  mutationsDisabled = false,
}) => {
  const { ref: fitHeightRef, maxHeight: fitMaxHeight } = useFitHeightToDialog({
    // Pagination + section padding under the scroll body.
    bottomReserve: 56,
    minHeight: 160,
    fallbackMaxHeight: 'min(280px, 40vh)',
    observeKey: `${sectionView}:${items.length}`,
  });

  const relationTableFields = useMemo(() => {
    if (!targetSchemaData) return [];
    return (targetSchemaData.fields || []).filter(
      (field: any) =>
        !isFieldHiddenInListOrRelatedTable(field, targetSchemaData.id),
    );
  }, [targetSchemaData]);

  const renderActionCell = useCallback(
    (row: any, itemId: string | number | undefined) => {
      if (!itemId) return null;

      const relation = relations.find((r) => r.targetId === String(itemId));
      const isPendingAdded = !relation && (pendingAddedIds || []).includes(String(itemId));
      // Prefer the parent-provided menu so read-only / disabled parents can omit edit/delete.
      return renderRelationEntityActionsMenu(relation, String(itemId), isPendingAdded);
    },
    [relations, pendingAddedIds, renderRelationEntityActionsMenu],
  );

  const tableColumns = useRepeatingTableColumns({
    fields: relationTableFields,
    schemaForColumns: targetSchemaData,
    renderActionCell,
    getRowId: (row) => row?.id,
  });

  const displayItems = useMemo(() => {
    return items.map((entity) => {
      const entityId = (entity as { id?: string })?.id;
      const relation = relations.find((r) => r.targetId === entityId);
      if (!relation) {
        return { ...entity, incomplete: true };
      }
      return {
        ...entity,
        __relationId: (entity as { __relationId?: string }).__relationId ?? relation.id,
      };
    });
  }, [items, relations]);

  const tableConfig: TableConfig = useMemo(
    () => ({
      id: `accordion-relation-table-${sectionId}`,
      columns: tableColumns,
      data: displayItems,
      pagination: {
        enabled: items.length > 10,
        pageSize: 10,
        showPageSizeSelector: true,
        pageSizeOptions: [5, 10, 25, 50],
      },
      sorting: { enabled: true },
      filtering: { enabled: false },
      selection: { enabled: false },
      hideEmptyState: true,
      loading: isLoading || isLoadingTargetSchema,
      striped: true,
      hoverable: true,
      bordered: true,
      stickyHeader: true,
      compact: true,
      scroll: {
        enabled: true,
        maxHeight: fitMaxHeight,
      },
    }),
    [sectionId, tableColumns, displayItems, isLoading, isLoadingTargetSchema, items.length, fitMaxHeight],
  );

  const handleTableRowClick = useCallback(
    (entity: any) => {
      navigateToRelatedEntityPage(entity?.id);
    },
    [navigateToRelatedEntityPage],
  );

  if (sectionView === 'hierarchy' && targetSchemaData) {
    return (
      <div ref={fitHeightRef} className="w-full min-w-0 max-w-full overflow-hidden pt-2 md:pt-4">
        <div className="max-h-[70vh] overflow-y-auto pe-1">
          <HierarchyView
            schema={targetSchemaData}
            items={displayItems}
            searchTerm=""
            isLoading={isLoading || isLoadingTargetSchema}
            onAddChild={
              mutationsDisabled
                ? undefined
                : (entity) => {
                    onHierarchyAddChild?.(entity ?? null);
                  }
            }
            onEdit={
              mutationsDisabled
                ? undefined
                : (entity) => {
                    if (entity?.id == null) return;
                    const relation = relations.find((r) => r.targetId === String(entity.id));
                    handleEditEntity(String(entity.id), relation?.id ?? '');
                  }
            }
            onDelete={
              mutationsDisabled
                ? undefined
                : (entity) => {
                    const relationId =
                      entity?.__relationId != null
                        ? String(entity.__relationId)
                        : relations.find((r) => r.targetId === String(entity?.id))?.id;
                    if (!relationId) {
                      if (onRemovePending && entity?.id != null) {
                        onRemovePending(sectionId, String(entity.id), true);
                      }
                      return;
                    }
                    handleDeleteClick(relationId, {} as React.MouseEvent);
                  }
            }
            onViewDetail={(entity) => {
              navigateToRelatedEntityPage(entity?.id);
            }}
            resolveViewHref={(entity) => getRelatedEntityViewHref(entity?.id) ?? undefined}
          />
        </div>
      </div>
    );
  }

  if (sectionView === 'table') {
    return (
      <div ref={fitHeightRef} className="w-full min-w-0 max-w-full overflow-hidden pt-2 md:pt-4">
        <TableWrapper
          tableConfig={tableConfig}
          columns={tableColumns}
          data={displayItems}
          showCards={false}
          disableAnimation={false}
          index={0}
          isLoading={isLoading || isLoadingTargetSchema || !targetSchemaData}
          onRowClick={handleTableRowClick}
          schema={targetSchemaData || undefined}
        />
      </div>
    );
  }

  return (
    <div className={FORM_SECTION_CONTAINER_CLASS}>
      <div className={containerClass}>
      {displayItems.map((entity, index) => {
        const entityId = (entity as any).id;
        const relation = relations.find((r) => r.targetId === entityId);
        const isPendingAdded = !relation && (pendingAddedIds || []).includes(String(entityId));
        const entityWithTitle = enrichEntityWithTitle(entity, index, targetSchemaData, targetSchema);
        const entityForDisplay = relation
          ? entityWithTitle
          : { ...entityWithTitle, incomplete: true };
        const cardViewMode = sectionView === 'grid' || sectionView === 'list' ? sectionView : 'list';

        return (
          <div key={(entity as any).id || `entity-${index}`} className="rounded-xl">
            {targetSchemaData ? (
              <DynamicCardRenderer
                schema={targetSchemaData}
                data={entityForDisplay}
                index={0}
                viewMode={cardViewMode}
                {...getRelationEntityCardHandlers(relation, isPendingAdded)}
                disableAnimation={true}
                enableInteractiveHover
                isInDialog={false}
                showUserDetails={false}
              />
            ) : (
              <div
                className={cn(
                  getDynamicCardSurfaceShellClassName(),
                  'px-3 sm:px-4 py-3',
                )}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="text-sm text-slate-900 dark:text-slate-100">
                    {entity.name ||
                      entity.title ||
                      entity.id ||
                      (targetSchema ? `${targetSchema} ${index + 1}` : `Item ${index + 1}`)}
                  </div>
                  {renderRelationEntityActionsMenu(relation, entityId, isPendingAdded)}
                </div>
              </div>
            )}
          </div>
        );
      })}
      </div>
    </div>
  );
};

AccordionRelationItemsDisplay.displayName = 'AccordionRelationItemsDisplay';
