'use client';

import React from 'react';
import dynamic from 'next/dynamic';
import { Spinner } from '@/components/ui/spinner';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion';
import type { TableConfig, TableColumn } from '@/gradian-ui/data-display/table/types';
import type { SchemaGroupNode } from '@/gradian-ui/data-display/utils/grouping-display';
import {
  getSchemaGroupAccordionStyles,
  SCHEMA_GROUP_CARDS_STACK_CLASS,
  SCHEMA_GROUP_ICON_TILE_CLASS,
  SCHEMA_GROUP_TABLE_HOST_CLASS,
} from '@/gradian-ui/data-display/utils/nested-group-accordion-styles';
import type { FormSchema as FormSchemaType } from '@/gradian-ui/schema-manager/types/form-schema';
import { Skeleton } from '@/components/ui/skeleton';
import { Badge } from '@/components/ui/badge';
import { getValidBadgeVariant } from '@/gradian-ui/data-display/utils/badge-variant-mapper';
import { IconRenderer } from '@/gradian-ui/shared/utils/icon-renderer';
import { cn } from '@/lib/utils';
import { Layers } from 'lucide-react';

export type DisplayViewMode = 'grid' | 'list' | 'table' | 'hierarchy' | 'kanban' | 'quadrant';

const TableWrapper = dynamic(
  () =>
    import('@/gradian-ui/data-display/table/components/TableWrapper').then((m) => ({
      default: m.TableWrapper,
    })),
  {
    ssr: false,
    loading: () => (
      <div className="space-y-2 p-3">
        <Skeleton className="h-10 w-full" />
        <Skeleton className="h-10 w-full" />
      </div>
    ),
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

export interface SchemaGroupAccordionNodeProps {
  node: SchemaGroupNode;
  schema: FormSchemaType;
  asFormSchema: (s: FormSchemaType) => FormSchemaType;
  viewMode: DisplayViewMode;
  tableConfig: TableConfig;
  tableColumns: TableColumn[];
  isLoading: boolean;
  isEditLoading: Record<string, boolean>;
  onTableRowClick: (entity: any) => void;
  highlightQuery: string;
  onView: (entity: any) => void;
  onViewDetail: (entity: any) => void;
  onEdit: (entity: any) => void;
  onDelete: (entity: any) => void;
  onDiscussions: (data: any) => void;
  onAuditTrail?: (data: any) => void;
  onOpenGraphAnalysis?: (entity: any) => void;
  onOpenWhiteboards?: (entity: any) => void;
  showUserDetails: boolean;
  /** Controlled accordion value so expand/collapse all works for nested accordions */
  accordionValue?: string[];
  onAccordionValueChange?: (value: string[]) => void;
  labelItem?: string;
  labelItems?: string;
  inlineEditor?: any;
  mapRowsForInlineEditing?: (rows: any[]) => any[];
  relationTargetSchemasById?: Record<string, FormSchemaType | undefined>;
  level?: number;
}

export function countEntitiesInNode(n: SchemaGroupNode): number {
  const isEntityList = n.children.length > 0 && typeof (n.children[0] as any)?.id !== 'undefined';
  if (isEntityList) return n.children.length;
  return (n.children as SchemaGroupNode[]).reduce((acc, c) => acc + countEntitiesInNode(c), 0);
}

export function SchemaGroupAccordionNode({
  node,
  schema,
  asFormSchema,
  viewMode,
  tableConfig,
  tableColumns,
  isLoading,
  isEditLoading,
  onTableRowClick,
  highlightQuery,
  onView,
  onViewDetail,
  onEdit,
  onDelete,
  onDiscussions,
  onAuditTrail,
  onOpenGraphAnalysis,
  onOpenWhiteboards,
  showUserDetails,
  accordionValue,
  onAccordionValueChange,
  labelItem = 'item',
  labelItems = 'items',
  inlineEditor,
  mapRowsForInlineEditing,
  relationTargetSchemasById,
  level = 0,
}: SchemaGroupAccordionNodeProps) {
  const isNested =
    node.children.length > 0 &&
    typeof (node.children[0] as SchemaGroupNode).key === 'string' &&
    typeof (node.children[0] as SchemaGroupNode).fieldLabel === 'string';
  const entities = isNested ? [] : (node.children as any[]);
  const childNodes = isNested ? (node.children as SchemaGroupNode[]) : [];
  const count = isNested
    ? childNodes.reduce((acc, n) => acc + countEntitiesInNode(n), 0)
    : entities.length;
  const countLabel = count === 1 ? labelItem : labelItems;
  const { itemClassName, triggerClassName, contentClassName, contentPadClassName } =
    getSchemaGroupAccordionStyles(level);
  const badge = node.badge;

  return (
    <AccordionItem value={node.key} className={itemClassName}>
      <AccordionTrigger className={triggerClassName}>
        <div className="flex min-w-0 flex-1 items-center gap-3 pe-2 text-start">
          <span
            className={cn(
              SCHEMA_GROUP_ICON_TILE_CLASS,
              level > 0 && 'h-8 w-8 rounded-xl',
            )}
          >
            {badge?.icon ? (
              <IconRenderer
                iconName={badge.icon}
                className={cn(level > 0 ? 'h-3.5 w-3.5' : 'h-[1.125rem] w-[1.125rem]')}
              />
            ) : (
              <Layers className={cn(level > 0 ? 'h-3.5 w-3.5' : 'h-[1.125rem] w-[1.125rem]')} />
            )}
          </span>
          <div className="flex min-w-0 flex-1 items-center gap-2">
            <span className="shrink-0 text-xs font-medium text-slate-500 dark:text-slate-400">
              {node.fieldLabel}
            </span>
            <span className="h-3 w-px shrink-0 bg-slate-200 dark:bg-white/10" aria-hidden />
            {badge ? (
              <Badge
                variant={getValidBadgeVariant(badge.color)}
                className="h-5 max-w-[min(100%,14rem)] gap-0.5 px-1.5 py-0 text-[10px] leading-none"
              >
                <span className="truncate">{node.label}</span>
              </Badge>
            ) : (
              <span className="truncate font-pitch-display text-sm font-medium tracking-tight text-slate-900 dark:text-slate-100">
                {node.label}
              </span>
            )}
          </div>
          <span
            className={cn(
              'ms-auto shrink-0 rounded-full border-0 bg-white/90 px-2.5 py-0.5 text-[11px] font-semibold tabular-nums text-slate-600 shadow-sm',
              'dark:bg-white/10 dark:text-slate-200 dark:shadow-none',
            )}
          >
            {count} {countLabel}
          </span>
        </div>
      </AccordionTrigger>
      <AccordionContent className="pb-0 pt-0">
        <div className={contentPadClassName}>
          {isNested ? (
            <div className={cn(contentClassName, 'p-2 md:p-3')}>
              <Accordion
                type="multiple"
                value={accordionValue}
                onValueChange={onAccordionValueChange}
                className="w-full space-y-2"
              >
                {childNodes.map((child) => (
                  <SchemaGroupAccordionNode
                    key={child.key}
                    node={child}
                    schema={schema}
                    asFormSchema={asFormSchema}
                    viewMode={viewMode}
                    tableConfig={tableConfig}
                    tableColumns={tableColumns}
                    isLoading={isLoading}
                    isEditLoading={isEditLoading}
                    onTableRowClick={onTableRowClick}
                    highlightQuery={highlightQuery}
                    onView={onView}
                    onViewDetail={onViewDetail}
                    onEdit={onEdit}
                    onDelete={onDelete}
                    onDiscussions={onDiscussions}
                    onAuditTrail={onAuditTrail}
                    onOpenGraphAnalysis={onOpenGraphAnalysis}
                    onOpenWhiteboards={onOpenWhiteboards}
                    showUserDetails={showUserDetails}
                    accordionValue={accordionValue}
                    onAccordionValueChange={onAccordionValueChange}
                    labelItem={labelItem}
                    labelItems={labelItems}
                    inlineEditor={inlineEditor}
                    mapRowsForInlineEditing={mapRowsForInlineEditing}
                    relationTargetSchemasById={relationTargetSchemasById}
                    level={level + 1}
                  />
                ))}
              </Accordion>
            </div>
          ) : viewMode === 'table' ? (
            <div className={SCHEMA_GROUP_TABLE_HOST_CLASS}>
              <div className="min-w-0 w-full">
                <TableWrapper
                  tableConfig={{
                    ...tableConfig,
                    id: `${tableConfig.id}-${node.key}`,
                    data: mapRowsForInlineEditing ? mapRowsForInlineEditing(entities) : entities,
                  }}
                  columns={tableColumns}
                  data={mapRowsForInlineEditing ? mapRowsForInlineEditing(entities) : entities}
                  showCards={false}
                  disableAnimation={false}
                  index={0}
                  isLoading={isLoading}
                  onRowClick={onTableRowClick}
                  highlightQuery={highlightQuery}
                  schema={schema}
                  inlineEditor={inlineEditor}
                />
              </div>
            </div>
          ) : (
            <div
              className={cn(
                SCHEMA_GROUP_CARDS_STACK_CLASS,
                viewMode === 'grid'
                  ? 'grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4 md:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4'
                  : 'space-y-3 sm:space-y-4',
              )}
            >
              {entities.map((entity: any) => (
                <div key={entity.id} className="relative min-w-0">
                  {isEditLoading[entity.id] && (
                    <div className="absolute inset-0 z-10 flex items-center justify-center rounded-lg bg-white/70 dark:bg-slate-800/30">
                      <Spinner size="lg" variant="primary" />
                      <span className="text-sm font-medium text-violet-600">Loading...</span>
                    </div>
                  )}
                  <DynamicCardRenderer
                    schema={asFormSchema(schema)}
                    data={entity}
                    index={0}
                    viewMode={viewMode === 'grid' || viewMode === 'list' ? viewMode : 'list'}
                    maxBadges={3}
                    maxMetrics={5}
                    onView={onView}
                    onViewDetail={onViewDetail}
                    onEdit={(e: any) => {
                      if (!isEditLoading[e.id]) onEdit(e);
                    }}
                    onDelete={onDelete}
                    onDiscussions={onDiscussions}
                    onAuditTrail={onAuditTrail}
                    onOpenGraphAnalysis={onOpenGraphAnalysis}
                    onOpenWhiteboards={onOpenWhiteboards}
                    className={isEditLoading[entity.id] ? 'opacity-70' : ''}
                    highlightQuery={highlightQuery}
                    showUserDetails={showUserDetails}
                    relationTargetSchemasById={relationTargetSchemasById}
                  />
                </div>
              ))}
            </div>
          )}
        </div>
      </AccordionContent>
    </AccordionItem>
  );
}
