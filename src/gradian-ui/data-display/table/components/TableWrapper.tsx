'use client';

import { Skeleton } from '@/components/ui/skeleton';
import { isAvatarDecorativeField, RoleBasedAvatar, schemaHasAvatarLikeDisplay } from '@/gradian-ui/data-display/utils';
import { BadgeViewer } from '@/gradian-ui/form-builder/form-elements/utils/badge-viewer';
import { normalizeOptionArray } from '@/gradian-ui/form-builder/form-elements/utils/option-normalizer';
import { LoadingSkeleton } from '@/gradian-ui/layout/components';
import { FormSchema } from '@/gradian-ui/schema-manager/types/form-schema';
import { TRANSLATION_KEYS } from '@/gradian-ui/shared/constants';
import { getT, getDefaultLanguage, isRTL } from '@/gradian-ui/shared/utils/translation-utils';
import { cn } from '@/gradian-ui/shared/utils';
import { useLanguageStore } from '@/stores/language.store';
import React, { Children, cloneElement, isValidElement, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  HierarchyActionsMenu,
  type HierarchyActionsMenuProps,
  ItemActionsMenu,
} from '@/gradian-ui/data-display/hierarchy/HierarchyActionsMenu';
import { HierarchyExpandButtons } from '@/gradian-ui/data-display/hierarchy/HierarchyExpandButtons';
import { HierarchyExpandCollapseControls } from '@/gradian-ui/data-display/components/HierarchyExpandCollapseControls';
import {
  buildHierarchyTree,
  collectExpandableHierarchyIds,
  collectHierarchyDescendantIds,
  flattenVisibleHierarchyRows,
  type HierarchyNode,
} from '@/gradian-ui/schema-manager/utils/hierarchy-utils';
import type { UseLazyHierarchyReturn } from '@/gradian-ui/data-display/hierarchy/useLazyHierarchy';
import { TableCardView } from '../../components/TableCardView';
import { TableColumn, TableConfig, TableInlineEditorConfig } from '../types';
import { COMPACT_BARCODE_DISPLAY_OPTIONS, formatFieldValue } from '../utils/field-formatters';
import { Table } from './Table';
import { ProcessFlowInstanceStepsLazy } from '@/gradian-ui/process-flow-admin/components/ProcessFlowInstanceStepsLazy';
import { EntityFlowMetadataDisplay } from '@/gradian-ui/process-flow-admin/components/EntityFlowMetadataDisplay';
import { resolveProcessFlowStepsContext } from '@/gradian-ui/data-display/utils/resolve-process-flow-steps-context.util';
import { useIsProcessFlowEligible } from '@/domains/process-flow/hooks/useProcessFlowEligibility';
import { resolveProcessFlowUxConfig } from '@/domains/process-flow/utils/process-flow-eligibility.util';
import { readEntityFlowMetadata } from '@/domains/process-flow/utils/resolve-entity-flow-metadata.util';
import { isEntityCodeTableField, resolveEntityRecordPageHref } from '@/gradian-ui/data-display/utils/entity-code-display.util';
import { resolveEntitySystemFieldLabel } from '@/gradian-ui/shared/utils/entity-system-field-label';
import { ENTITY_CODE_FIELD_NAME, ENTITY_CODE_FIELD_ROLE } from '@/gradian-ui/schema-manager/utils/builder-utils';
import { EntityRecordCodeLink } from '@/gradian-ui/data-display/components/EntityRecordCodeLink';
import { AggregationConfig, TableAggregations } from './TableAggregations';
import {
  entityShowsAllCompanies,
  entityShowsAllTenants,
} from '@/gradian-ui/shared/domain/utils/entity-scope-display.util';
import { schemaAllowsDueDateDisplay } from '@/gradian-ui/data-display/utils/due-date-visibility.util';
import {
  buildSystemGroupBadgeField,
  hasSystemGroupBadgeConfigured,
} from '@/gradian-ui/data-display/utils/resolve-system-group-badge.util';
import { useSystemGroupBadgeOptions } from '@/gradian-ui/data-display/hooks/useSystemGroupBadgeOptions';

const HIERARCHY_EXPAND_COLUMN_ID = '__hierarchy_expand';
/**
 * Per-depth indent. Must clear the sm level + deep-expand pair (`h-5 w-5` + gap + `h-5 w-5`)
 * so child toggles sit past the parent’s deep button and rails stay in the gutter.
 */
const HIERARCHY_INDENT_PX = 44;
/** Center of the sm level-toggle button within its indent slot. */
const HIERARCHY_LEVEL_BTN_CENTER_PX = 10;
/** Outer horizontal padding on the hierarchy cell (`px-1.5`). */
const HIERARCHY_CELL_PAD_PX = 6;
/** Half of sm toggle height — drop line starts under the button face, not through it. */
const HIERARCHY_SM_BTN_HALF_PX = 10;

const TABLE_ACTION_MENU_TYPES = new Set([HierarchyActionsMenu, ItemActionsMenu]);

type TableActionMenuElement = React.ReactElement<HierarchyActionsMenuProps>;

function isTableActionMenuElement(node: React.ReactElement): node is TableActionMenuElement {
  return TABLE_ACTION_MENU_TYPES.has(node.type as typeof HierarchyActionsMenu);
}

function normalizeTableActionMenuElement(node: React.ReactNode): React.ReactNode {
  if (!isValidElement(node)) return node;
  if (isTableActionMenuElement(node)) {
    return cloneElement(node, {
      minimalButtons: true,
      stopPropagation: node.props.stopPropagation ?? true,
      outOfEllipsis: node.props.outOfEllipsis ?? ['view', 'edit'],
    });
  }
  const children = (node.props as { children?: React.ReactNode }).children;
  if (children != null) {
    const normalizedChildren = Children.map(children, normalizeTableActionMenuElement);
    if (normalizedChildren !== children) {
      return cloneElement(node, undefined, normalizedChildren);
    }
  }
  return node;
}

function applyMinimalTableActionColumns<T>(cols: TableColumn<T>[]): TableColumn<T>[] {
  return cols.map((col) => {
    if (col.id !== 'actions' || !col.render) return col;
    const baseRender = col.render;
    return {
      ...col,
      // Leave room for the overhanging discussion count badge on the ellipsis trigger.
      width: col.width ?? 120,
      maxWidth: col.maxWidth ?? 160,
      allowWrap: false,
      render: (value: unknown, row: T, rowIndex?: number) => (
        <div
          className="flex items-start justify-center overflow-visible px-1 pt-1"
          onClick={(e) => e.stopPropagation()}
          onMouseDown={(e) => e.stopPropagation()}
        >
          {normalizeTableActionMenuElement(baseRender(value, row, rowIndex ?? 0))}
        </div>
      ),
    };
  });
}

function reorderColumnsForDisplay<T>(cols: TableColumn<T>[]): TableColumn<T>[] {
  // Keep quick actions always at the end (regardless of other ordering).
  const quickIdx = cols.findIndex((c) => c.id === 'row-quick-actions');
  const quick = quickIdx >= 0 ? cols[quickIdx] : undefined;
  const working = quick ? cols.filter((_, i) => i !== quickIdx) : [...cols];

  const titleIdx = working.findIndex(
    (c) =>
      c.field?.role === 'title' ||
      c.field?.name === 'title' ||
      c.id === 'title',
  );
  const titleCol = titleIdx >= 0 ? working[titleIdx] : undefined;

  const isPinned = (c: TableColumn<T>) =>
    c.id === 'actions' ||
    c.id === HIERARCHY_EXPAND_COLUMN_ID ||
    c.id === 'process-flow-steps' ||
    c.id === 'process-flow-metadata' ||
    c.id === 'force' ||
    c.id === 'avatar' ||
    c.id === ENTITY_CODE_FIELD_NAME ||
    (titleCol ? c === titleCol : false);

  const pinned: TableColumn<T>[] = [];
  const pushIf = (id: string) => {
    const hit = working.find((c) => c.id === id);
    if (hit) pinned.push(hit);
  };

  // Leading cluster: actions → hierarchy chevrons → icon/color badge → flow + status/force → code → title
  // (avatar must stay before title; it used to fall into `rest` after title).
  pushIf('actions');
  pushIf(HIERARCHY_EXPAND_COLUMN_ID);
  pushIf('avatar');
  pushIf('process-flow-steps');
  pushIf('process-flow-metadata');
  pushIf('force');
  pushIf(ENTITY_CODE_FIELD_NAME);
  if (titleCol && !pinned.includes(titleCol)) pinned.push(titleCol);

  const systemSection = working.filter(
    (c) => !isPinned(c) && (c.field as any)?.sectionId === 'system',
  );

  const rest = working.filter((c) => !isPinned(c) && !systemSection.includes(c));

  const ordered = [...pinned, ...systemSection, ...rest];
  return quick ? [...ordered, quick] : ordered;
}

function renderAllScopeBadge(
  field: { id: string; name: string; component: string; targetSchema: string },
  label: string,
) {
  return (
    <BadgeViewer
      field={field as any}
      value={[{ id: `all-${field.name}`, label, color: 'success' }]}
      maxBadges={0}
      badgeVariant="outline"
      enforceVariant={false}
      animate={false}
    />
  );
}

export interface TableWrapperProps<T = any> {
  tableConfig: TableConfig<T>;
  columns: TableColumn<T>[];
  data: T[];
  showCards: boolean;
  cardColumns?: 1 | 2 | 3;
  /** Outer card grid columns (cards per row). Defaults to 1. */
  cardsPerRow?: 1 | 2 | 3;
  disableAnimation?: boolean;
  index?: number;
  aggregations?: AggregationConfig[];
  aggregationAlignment?: 'start' | 'center' | 'end';
  aggregationColumns?: 1 | 2 | 3;
  isLoading?: boolean;
  skeletonRowCount?: number;
  skeletonCardCount?: number;
  onRowClick?: (row: T, index: number) => void;
  highlightQuery?: string;
  schema?: FormSchema;
  inlineEditor?: TableInlineEditorConfig<T>;
  getRowId?: (row: T, index: number) => string;
  isRowNewlyAdded?: (row: T, index: number) => boolean;
  /** When true (default), clicking a row keeps it highlighted until another row or outside click. */
  persistRowHighlightOnClick?: boolean;
  /**
   * Explicit writing direction for the table grid.
   * When set, overrides UI-language RTL (needed for markdown tables that follow document dir).
   */
  dir?: 'rtl' | 'ltr';
  /**
   * When set (hierarchical schemas in table view), use the same lazy roots/children
   * loading as HierarchyView — first level only until the user expands a row.
   */
  lazyHierarchy?: UseLazyHierarchyReturn | null;
}

export function TableWrapper<T = any>({
  tableConfig,
  columns,
  data,
  showCards,
  cardColumns = 2,
  cardsPerRow = 1,
  disableAnimation = false,
  index = 0,
  aggregations = [],
  aggregationAlignment = 'end',
  aggregationColumns = 3,
  isLoading = false,
  skeletonRowCount,
  skeletonCardCount,
  onRowClick,
  highlightQuery,
  schema,
  inlineEditor,
  getRowId,
  isRowNewlyAdded,
  persistRowHighlightOnClick = true,
  dir,
  lazyHierarchy = null,
}: TableWrapperProps<T>) {
  const wrapperRef = useRef<HTMLDivElement>(null);
  const [activeRowIndex, setActiveRowIndex] = useState<number | null>(null);
  const language = useLanguageStore((s) => s.language) ?? 'en';
  const defaultLang = getDefaultLanguage();
  const isRtl = dir ? dir === 'rtl' : isRTL(language);
  const resolvedDir = dir ?? (isRtl ? 'rtl' : undefined);
  const { entityTypeOptions, entityCategoryOptions } = useSystemGroupBadgeOptions(schema);
  const processFlowTableEligible = useIsProcessFlowEligible(schema?.id, schema);
  const processFlowTableUx = resolveProcessFlowUxConfig(schema);

  const isHierarchicalTable =
    schema?.allowHierarchicalParent === true || Boolean(lazyHierarchy);
  const [localHierarchyExpandedIds, setLocalHierarchyExpandedIds] = useState<Set<string>>(
    () => new Set(),
  );
  const hierarchyExpandedIds = lazyHierarchy
    ? lazyHierarchy.expandedIds
    : localHierarchyExpandedIds;
  const setHierarchyExpandedIds =
    lazyHierarchy?.setExpandedIds ?? setLocalHierarchyExpandedIds;

  const resolveHasChildren = useCallback(
    (id: string, node: HierarchyNode) => {
      if (lazyHierarchy) return lazyHierarchy.nodeHasChildren(id, node);
      return node.children.length > 0;
    },
    [lazyHierarchy],
  );

  const hierarchyTree = useMemo(() => {
    if (!isHierarchicalTable) return null;
    if (lazyHierarchy) {
      return { roots: lazyHierarchy.roots, nodeMap: lazyHierarchy.nodeMap };
    }
    return buildHierarchyTree((data as any[]) || []);
  }, [isHierarchicalTable, data, lazyHierarchy]);

  const hierarchyMetaById = useMemo(() => {
    const map = new Map<
      string,
      {
        depth: number;
        hasChildren: boolean;
        node: HierarchyNode;
        ancestorContinues: boolean[];
        isLastSibling: boolean;
      }
    >();
    if (!hierarchyTree) return map;
    const walk = (
      nodes: HierarchyNode[],
      depth: number,
      ancestorContinues: boolean[],
    ) => {
      for (let i = 0; i < nodes.length; i++) {
        const node = nodes[i]!;
        const isLastSibling = i === nodes.length - 1;
        map.set(node.id, {
          depth,
          hasChildren: resolveHasChildren(node.id, node),
          node,
          ancestorContinues: [...ancestorContinues],
          isLastSibling,
        });
        if (node.children.length) {
          walk(node.children, depth + 1, [...ancestorContinues, !isLastSibling]);
        }
      }
    };
    walk(hierarchyTree.roots, 0, []);
    return map;
  }, [hierarchyTree, resolveHasChildren]);

  const nestedVisibleRows = useMemo(() => {
    if (!hierarchyTree) return [];
    return flattenVisibleHierarchyRows<T>(
      hierarchyTree.roots,
      hierarchyExpandedIds,
      resolveHasChildren,
    );
  }, [hierarchyTree, hierarchyExpandedIds, resolveHasChildren]);

  const nestedGuideById = useMemo(() => {
    const map = new Map<
      string,
      { ancestorContinues: boolean[]; isLastSibling: boolean; depth: number }
    >();
    for (const row of nestedVisibleRows) {
      map.set(row.id, {
        ancestorContinues: row.ancestorContinues,
        isLastSibling: row.isLastSibling,
        depth: row.depth,
      });
    }
    return map;
  }, [nestedVisibleRows]);

  const nestedTableData = useMemo(() => {
    if (!hierarchyTree) return data;
    return nestedVisibleRows.map((row) => row.entity);
  }, [hierarchyTree, nestedVisibleRows, data]);

  const expandableHierarchyIds = useMemo(
    () =>
      hierarchyTree
        ? collectExpandableHierarchyIds(hierarchyTree.roots, resolveHasChildren)
        : [],
    [hierarchyTree, resolveHasChildren],
  );

  useEffect(() => {
    if (!isHierarchicalTable || lazyHierarchy) return;
    setLocalHierarchyExpandedIds((prev) => {
      if (prev.size === 0) return prev;
      const valid = new Set(hierarchyMetaById.keys());
      let changed = false;
      const next = new Set<string>();
      for (const id of prev) {
        if (valid.has(id)) next.add(id);
        else changed = true;
      }
      return changed ? next : prev;
    });
  }, [isHierarchicalTable, hierarchyMetaById, lazyHierarchy]);

  const toggleHierarchyLevel = useCallback(
    (nodeId: string) => {
      if (lazyHierarchy) {
        void (async () => {
          if (lazyHierarchy.expandedIds.has(nodeId)) {
            lazyHierarchy.collapseSubtree(nodeId);
            return;
          }
          if (!lazyHierarchy.isParentLoaded(nodeId)) {
            await lazyHierarchy.loadChildren(nodeId);
          }
          lazyHierarchy.setExpandedIds((prev) => new Set(prev).add(nodeId));
        })();
        return;
      }
      setLocalHierarchyExpandedIds((prev) => {
        const next = new Set(prev);
        if (next.has(nodeId)) next.delete(nodeId);
        else next.add(nodeId);
        return next;
      });
    },
    [lazyHierarchy],
  );

  const toggleHierarchySubtree = useCallback(
    (nodeId: string) => {
      if (lazyHierarchy) {
        if (lazyHierarchy.isSubtreeDeepExpanded(nodeId)) {
          lazyHierarchy.collapseSubtree(nodeId);
        } else {
          void lazyHierarchy.expandSubtree(nodeId);
        }
        return;
      }
      const meta = hierarchyMetaById.get(nodeId);
      if (!meta?.hasChildren) return;
      setLocalHierarchyExpandedIds((prev) => {
        const next = new Set(prev);
        const descendantIds = collectHierarchyDescendantIds(meta.node);
        const expandableUnder = [nodeId, ...descendantIds].filter(
          (id) => hierarchyMetaById.get(id)?.hasChildren,
        );
        const fullyExpanded = expandableUnder.every((id) => next.has(id));
        if (fullyExpanded) {
          for (const id of expandableUnder) next.delete(id);
        } else {
          for (const id of expandableUnder) next.add(id);
        }
        return next;
      });
    },
    [hierarchyMetaById, lazyHierarchy],
  );

  const expandAllHierarchy = useCallback(() => {
    if (lazyHierarchy) {
      void lazyHierarchy.loadForest();
      return;
    }
    setLocalHierarchyExpandedIds(new Set(expandableHierarchyIds));
  }, [expandableHierarchyIds, lazyHierarchy]);

  const collapseAllHierarchy = useCallback(() => {
    if (lazyHierarchy) {
      lazyHierarchy.collapseAll();
      return;
    }
    setLocalHierarchyExpandedIds(new Set());
  }, [lazyHierarchy]);

  useEffect(() => {
    if (!persistRowHighlightOnClick) return;
    const handleOutsideClick = (event: MouseEvent) => {
      const target = event.target as Node | null;
      if (wrapperRef.current && target && !wrapperRef.current.contains(target)) {
        setActiveRowIndex(null);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, [persistRowHighlightOnClick]);

  const handleRowClick = useCallback(
    (row: T, index: number) => {
      if (persistRowHighlightOnClick) {
        setActiveRowIndex(index);
      }
      onRowClick?.(row, index);
    },
    [onRowClick, persistRowHighlightOnClick],
  );

  /** Wider min/max for textarea so long content (e.g. deviation/expected/actual) is readable */
  const TEXTAREA_MIN_WIDTH = 520;
  const TEXTAREA_MAX_WIDTH = 1800;
  /** Slightly wider text/long-content columns so table doesn’t feel tight */
  const TEXT_LONG_MIN_WIDTH = 240;
  const TEXT_LONG_MAX_WIDTH = 900;
  /** Wider list columns (bullets / checklist) so list content is not cramped */
  const LIST_MIN_WIDTH = 260;
  const LIST_MAX_WIDTH = 800;
  /** Due date + countdown odometer (days/h/m) need room; narrow cols stack digits */
  const DUE_DATE_MIN_WIDTH = 220;
  const DUE_DATE_MAX_WIDTH = 300;

  const applyCompactBarcodeDisplay = useCallback(
    (cols: TableColumn<T>[]): TableColumn<T>[] =>
      cols.map((col) => {
        const comp = (col.field?.component || '').toString().toLowerCase().replace(/_/g, '-');
        if (comp !== 'barcode-scanner' && comp !== 'barcodescanner') return col;
        const field = col.field;
        if (!field) return col;
        return {
          ...col,
          render: (value: any, row: T, rowIndex?: number) =>
            formatFieldValue(
              field,
              value,
              row,
              true,
              highlightQuery,
              schema,
              COMPACT_BARCODE_DISPLAY_OPTIONS,
            ),
        };
      }),
    [highlightQuery, schema],
  );

  const applyWiderColumnWidths = useCallback((cols: TableColumn<T>[]): TableColumn<T>[] => {
    return cols.map((col) => {
      const comp = String(col.field?.component ?? '').toLowerCase();
      const role = String(col.field?.role ?? '').toLowerCase();
      if (comp === 'textarea') {
        return {
          ...col,
          minWidth: col.minWidth ?? TEXTAREA_MIN_WIDTH,
          maxWidth: col.maxWidth ?? TEXTAREA_MAX_WIDTH,
          allowWrap: col.allowWrap !== false,
        };
      }
      // Title / long text must wrap inside the column — never spill into neighbors.
      if (role === 'title' || (comp === 'text' && (col.allowWrap !== false || col.maxWidth != null))) {
        return {
          ...col,
          minWidth: col.minWidth ?? TEXT_LONG_MIN_WIDTH,
          maxWidth: col.maxWidth ?? TEXT_LONG_MAX_WIDTH,
          allowWrap: true,
        };
      }
      if (role === 'code') {
        return {
          ...col,
          minWidth: col.minWidth ?? 140,
          maxWidth: col.maxWidth ?? 280,
          allowWrap: true,
        };
      }
      if (comp === 'list-input' || comp === 'listinput' || comp === 'checklist') {
        return {
          ...col,
          minWidth: col.minWidth ?? LIST_MIN_WIDTH,
          maxWidth: col.maxWidth ?? LIST_MAX_WIDTH,
          allowWrap: col.allowWrap !== false,
        };
      }
      // Long picker/select badges (e.g. material codes) need wrap + wider caps.
      if (
        comp === 'picker' ||
        comp === 'popup-picker' ||
        comp === 'popuppicker' ||
        comp === 'select' ||
        comp === 'checkbox-list' ||
        comp === 'checkboxlist' ||
        comp === 'multi-select' ||
        comp === 'multiselect' ||
        role === 'badge'
      ) {
        return {
          ...col,
          minWidth: col.minWidth ?? 180,
          maxWidth: col.maxWidth ?? 420,
          allowWrap: col.allowWrap !== false,
        };
      }
      return col;
    });
  }, []);

  // Add dynamic columns for relatedCompanies and status if schema supports them
  const enhancedColumns = useMemo(() => {
    const moveRowQuickActionsLast = (cols: TableColumn<T>[]) => {
      const i = cols.findIndex((c) => c.id === 'row-quick-actions');
      if (i === -1) return cols;
      const next = [...cols];
      const [q] = next.splice(i, 1);
      next.push(q);
      return next;
    };

    const additionalColumns: TableColumn<T>[] = [];

    // Resolve avatar/icon/color fields from schema for avatar column
    const avatarField = schema?.fields?.find((f: any) => f.role === 'avatar' || f.role === 'image');
    const iconField = schema?.fields?.find((f: any) => f.role === 'icon');
    const colorField = schema?.fields?.find((f: any) => f.role === 'color');
    const titleField = schema?.fields?.find((f: any) => f.role === 'title');

    const hasAvatarLikeConfig = schemaHasAvatarLikeDisplay(schema);

    // Add relatedCompanies column if schema has canSelectMultiCompanies
    if (schema?.canSelectMultiCompanies) {
      const relatedCompaniesField =
        schema.fields?.find((f: any) => f.name === 'relatedCompanies') ??
        ({
          id: 'relatedCompanies',
          name: 'relatedCompanies',
          component: 'picker',
          targetSchema: 'companies',
        } as any);
      additionalColumns.push({
        id: 'relatedCompanies',
        label: getT(TRANSLATION_KEYS.LABEL_RELATED_COMPANIES, language, defaultLang),
        accessor: (row: T) => (row as any)['relatedCompanies'],
        sortable: false,
        align: 'left',
        maxWidth: 300,
        allowWrap: true,
        field: relatedCompaniesField,
        render: (value: any, row: T) => {
          const rowData = row as any;
          const relatedCompaniesPickerField = {
            id: 'relatedCompanies',
            name: 'relatedCompanies',
            component: 'picker',
            targetSchema: 'companies',
          };
          if (entityShowsAllCompanies(rowData)) {
            return renderAllScopeBadge(
              relatedCompaniesPickerField,
              getT(TRANSLATION_KEYS.LABEL_ALL_COMPANIES, language, defaultLang),
            );
          }
          if (!value || (Array.isArray(value) && value.length === 0)) {
            return <span className="text-slate-400 dark:text-slate-500 text-sm">—</span>;
          }
          const normalized = normalizeOptionArray(value);
          return (
            <BadgeViewer
              field={relatedCompaniesPickerField as any}
              value={normalized}
              badgeVariant="outline"
              enforceVariant={false}
              animate={true}
              maxBadges={3}
            />
          );
        },
      });
    }

    // Add status column if schema has statusGroup
    if (schema?.statusGroup && Array.isArray(schema.statusGroup) && schema.statusGroup.length > 0) {
      // Find the status field in schema to pass to formatter
      const statusField = schema.fields?.find((f: any) => f.name === 'status' || f.role === 'status');
      
      // Create field object with options from statusGroup
      const statusFieldWithOptions = statusField 
        ? { ...statusField, options: statusField.options || schema.statusGroup }
        : { id: 'status', name: 'status', role: 'status', options: schema.statusGroup };
      
      additionalColumns.push({
        id: 'status',
        label: getT(TRANSLATION_KEYS.LABEL_STATUS, language, defaultLang),
        accessor: (row: T) => (row as any)['status'],
        sortable: false,
        align: 'left',
        maxWidth: 200,
        allowWrap: true,
        field: statusFieldWithOptions,
        render: (value: any) => {
          if (!value || (Array.isArray(value) && value.length === 0)) {
            return <span className="text-slate-400 dark:text-slate-500 text-sm">—</span>;
          }
          const normalized = normalizeOptionArray(value);
          return (
            <BadgeViewer
              field={statusFieldWithOptions as any}
              value={normalized}
              badgeVariant="outline"
              enforceVariant={false}
              animate={true}
              maxBadges={3}
            />
          );
        },
      });
    }

    // Add entity type column when group or target-schema picker is configured
    if (hasSystemGroupBadgeConfigured(schema, 'entityType')) {
      const entityTypeFieldBase = buildSystemGroupBadgeField(schema, 'entityType') ?? {
        id: 'entityType',
        name: 'entityType',
        role: 'entityType',
        component: 'picker',
      };
      const entityTypeFieldWithOptions = {
        ...entityTypeFieldBase,
        options:
          entityTypeOptions.length > 0
            ? entityTypeOptions
            : entityTypeFieldBase.options,
      };

      additionalColumns.push({
        id: 'entityType',
        label: resolveEntitySystemFieldLabel('type', schema, language, defaultLang),
        accessor: (row: T) => (row as any)['entityType'],
        sortable: false,
        align: 'left',
        maxWidth: 200,
        allowWrap: true,
        field: entityTypeFieldWithOptions,
        render: (value: any) => {
          if (!value || (Array.isArray(value) && value.length === 0)) {
            return <span className="text-slate-400 dark:text-slate-500 text-sm">—</span>;
          }
          const normalized = normalizeOptionArray(value);
          return (
            <BadgeViewer
              field={entityTypeFieldWithOptions as any}
              value={normalized}
              badgeVariant="outline"
              enforceVariant={false}
              animate={true}
              maxBadges={3}
            />
          );
        },
      });
    }

    // Add entity category column when group or target-schema picker is configured
    if (hasSystemGroupBadgeConfigured(schema, 'entityCategory')) {
      const entityCategoryFieldBase = buildSystemGroupBadgeField(schema, 'entityCategory') ?? {
        id: 'entityCategory',
        name: 'entityCategory',
        role: 'entityCategory',
        component: 'picker',
      };
      const entityCategoryFieldWithOptions = {
        ...entityCategoryFieldBase,
        options:
          entityCategoryOptions.length > 0
            ? entityCategoryOptions
            : entityCategoryFieldBase.options,
      };

      additionalColumns.push({
        id: 'entityCategory',
        label: resolveEntitySystemFieldLabel('category', schema, language, defaultLang),
        accessor: (row: T) => (row as any)['entityCategory'],
        sortable: false,
        align: 'left',
        maxWidth: 200,
        allowWrap: true,
        field: entityCategoryFieldWithOptions,
        render: (value: any) => {
          if (!value || (Array.isArray(value) && value.length === 0)) {
            return <span className="text-slate-400 dark:text-slate-500 text-sm">—</span>;
          }
          const normalized = normalizeOptionArray(value);
          return (
            <BadgeViewer
              field={entityCategoryFieldWithOptions as any}
              value={normalized}
              badgeVariant="outline"
              enforceVariant={false}
              animate={true}
              maxBadges={3}
            />
          );
        },
      });
    }

    // Add assigned to column if schema allows it
    if (schema?.allowDataAssignedTo) {
      // Find the assignedTo field in schema to pass to formatter
      const assignedToField = schema.fields?.find((f: any) => f.name === 'assignedTo' || (f.role === 'person' && f.name === 'assignedTo'));
      
      // Create field object with person role - ensure role is explicitly set
      const assignedToFieldWithRole = assignedToField
        ? { ...assignedToField, role: 'person', name: 'assignedTo' }
        : { id: 'assignedTo', name: 'assignedTo', role: 'person', component: 'picker', targetSchema: 'users', label: getT(TRANSLATION_KEYS.LABEL_ASSIGNED_TO, language, defaultLang) };
      
      additionalColumns.push({
        id: 'assignedTo',
        label: getT(TRANSLATION_KEYS.LABEL_ASSIGNED_TO, language, defaultLang),
        accessor: (row: T) => (row as any)['assignedTo'],
        sortable: false,
        align: 'left',
        maxWidth: 250,
        allowWrap: true,
        field: assignedToFieldWithRole,
        render: (value: any, row: T) => {
          if (!value || (Array.isArray(value) && value.length === 0)) {
            return <span className="text-slate-400 dark:text-slate-500 text-sm">—</span>;
          }
          // Use formatFieldValue to render assigned to with avatar and label
          return formatFieldValue(
            assignedToFieldWithRole,
            value,
            row,
            true,
            highlightQuery,
            schema,
          );
        },
      });
    }

    // Add related tenants column if schema allows it
    if (schema?.allowDataRelatedTenants) {
      const relatedTenantsField =
        schema.fields?.find((f: any) => f.name === 'relatedTenants') ??
        ({
          id: 'relatedTenants',
          name: 'relatedTenants',
          component: 'picker',
          targetSchema: 'tenants',
        } as any);
      additionalColumns.push({
        id: 'relatedTenants',
        label: getT(TRANSLATION_KEYS.LABEL_RELATED_TENANTS, language, defaultLang),
        accessor: (row: T) => (row as any)['relatedTenants'],
        sortable: false,
        align: 'left',
        maxWidth: 300,
        allowWrap: true,
        field: relatedTenantsField,
        render: (value: any, row: T) => {
          const rowData = row as any;
          const relatedTenantsPickerField = {
            id: 'relatedTenants',
            name: 'relatedTenants',
            component: 'picker',
            targetSchema: 'tenants',
          };
          if (entityShowsAllTenants(rowData)) {
            return renderAllScopeBadge(relatedTenantsPickerField, 'All Tenants');
          }
          if (!value || (Array.isArray(value) && value.length === 0)) {
            return <span className="text-slate-400 dark:text-slate-500 text-sm">—</span>;
          }
          const normalized = normalizeOptionArray(value);
          return (
            <BadgeViewer
              field={relatedTenantsPickerField as any}
              value={normalized}
              badgeVariant="outline"
              enforceVariant={false}
              animate={true}
              maxBadges={3}
            />
          );
        },
      });
    }

    // Build a working copy of base columns and optionally hide avatar/icon/color when avatar column is present
    let baseColumns = [...columns];

    // Prevent duplicate assignedTo column: we render the schema-enhanced version via additionalColumns.
    if (schema?.allowDataAssignedTo) {
      baseColumns = baseColumns.filter(
        (col) => col.id !== 'assignedTo' && col.field?.name !== 'assignedTo'
      );
    }

    if (schema?.canSelectMultiCompanies) {
      baseColumns = baseColumns.filter(
        (col) => col.id !== 'relatedCompanies' && col.field?.name !== 'relatedCompanies',
      );
    }

    if (schema?.allowDataRelatedTenants) {
      baseColumns = baseColumns.filter(
        (col) => col.id !== 'relatedTenants' && col.field?.name !== 'relatedTenants',
      );
    }

    const pinnedLeadingColumns: TableColumn<T>[] = [];

    if (schema?.allowDataEntityCode) {
      baseColumns = baseColumns.filter(
        (col) =>
          col.id !== ENTITY_CODE_FIELD_NAME &&
          col.field?.name !== ENTITY_CODE_FIELD_NAME &&
          !isEntityCodeTableField(col.field),
      );

      const hasSerializationStrategy =
        schema.serializationStrategy != null &&
        typeof schema.serializationStrategy === 'object';
      const entityCodeFieldBase =
        schema.fields?.find((f: any) => isEntityCodeTableField(f)) ??
        ({
          id: ENTITY_CODE_FIELD_NAME,
          name: ENTITY_CODE_FIELD_NAME,
          role: ENTITY_CODE_FIELD_ROLE,
          component: 'text',
          label: resolveEntitySystemFieldLabel('code', schema, language, defaultLang),
        } as any);
      // Auto-generated codes stay display-only in quick edit (match system-section form).
      const entityCodeField = hasSerializationStrategy
        ? { ...entityCodeFieldBase, readonly: true }
        : entityCodeFieldBase;

      pinnedLeadingColumns.push({
        id: ENTITY_CODE_FIELD_NAME,
        label: resolveEntitySystemFieldLabel('code', schema, language, defaultLang),
        accessor: (row: T) => (row as any)[ENTITY_CODE_FIELD_NAME],
        sortable: true,
        align: 'left',
        width: 148,
        minWidth: 128,
        maxWidth: 200,
        allowWrap: false,
        field: entityCodeField,
        render: (value: any, row: T) => {
          const code =
            value != null && String(value).trim() !== '' ? String(value).trim() : '';
          if (!code) {
            return <span className="text-slate-400 dark:text-slate-500 text-sm">—</span>;
          }
          const href = resolveEntityRecordPageHref(
            row as Record<string, unknown>,
            schema,
          );
          return (
            <EntityRecordCodeLink
              code={code}
              href={href}
              highlightQuery={highlightQuery}
              stopPropagation
              nowrap
              actionsPlacement="inline"
            />
          );
        },
      });
    }

    // Prevent duplicate entityType column: schema-enhanced version is added via additionalColumns.
    if (hasSystemGroupBadgeConfigured(schema, 'entityType')) {
      baseColumns = baseColumns.filter(
        (col) =>
          col.id !== 'entityType' &&
          col.field?.name !== 'entityType' &&
          col.field?.role !== 'entityType',
      );
    }

    // Prevent duplicate entityCategory column
    if (hasSystemGroupBadgeConfigured(schema, 'entityCategory')) {
      baseColumns = baseColumns.filter(
        (col) =>
          col.id !== 'entityCategory' &&
          col.field?.name !== 'entityCategory' &&
          col.field?.role !== 'entityCategory',
      );
    }

    // Strip every due-date-like column (virtual-dueDate-*, role duedate, name dueDate)
    // so allowDataDueDate / allowDataForce only injects a single canonical column.
    const isDueDateLikeColumn = (col: TableColumn<T>) => {
      const id = String(col.id ?? '').toLowerCase();
      const name = String(col.field?.name ?? '').toLowerCase();
      const role = String(col.field?.role ?? '').toLowerCase();
      return (
        id === 'duedate' ||
        id.includes('duedate') ||
        name === 'duedate' ||
        role === 'duedate'
      );
    };
    const dueDateColumn = baseColumns.find(isDueDateLikeColumn) ?? null;
    baseColumns = baseColumns.filter((col) => !isDueDateLikeColumn(col));

    if (hasAvatarLikeConfig) {
      const decorativeFields =
        schema?.fields?.filter((f: any) => isAvatarDecorativeField(f)) ?? [];
      const hiddenIds = new Set(decorativeFields.map((f: any) => f.id).filter(Boolean));
      const hiddenNames = new Set(decorativeFields.map((f: any) => f.name).filter(Boolean));

      baseColumns = baseColumns.filter(
        (col) =>
          !hiddenIds.has(col.id as string) &&
          !(col.field?.name && hiddenNames.has(col.field.name)) &&
          !isAvatarDecorativeField(col.field),
      );
    }

    // Add due date column when schema allows due date (or force, which can set due date)
    if (schema && schemaAllowsDueDateDisplay(schema)) {
      const dueDateField = schema.fields?.find((f: any) => f.name === 'dueDate' || (f.role === 'duedate' && f.name === 'dueDate'));
      
      // Create field object with duedate role - ensure role is explicitly set
      const dueDateFieldWithRole = dueDateField
        ? { ...dueDateField, role: 'duedate', name: 'dueDate' }
        : { 
            id: 'dueDate', 
            name: 'dueDate', 
            role: 'duedate', 
            component: 'date',
            label: getT(TRANSLATION_KEYS.LABEL_DUE_DATE, language, defaultLang)
          };
      
      // Use existing column if we extracted it, otherwise create a new one
      const dueDateLabel = getT(TRANSLATION_KEYS.LABEL_DUE_DATE, language, defaultLang);
      const dueDateCol: TableColumn<T> = {
        ...(dueDateColumn ?? {
          id: 'dueDate',
          accessor: (row: T) => (row as any)['dueDate'],
          sortable: false,
          align: 'left',
        }),
        id: 'dueDate',
        label: dueDateLabel,
        minWidth: DUE_DATE_MIN_WIDTH,
        maxWidth: DUE_DATE_MAX_WIDTH,
        allowWrap: false,
      };
      
      // Ensure the column has the correct field and render function
      additionalColumns.push({
        ...dueDateCol,
        field: dueDateFieldWithRole,
            render: (value: any, row: T) => {
              if (!value || value === '' || value === null || value === undefined) {
                return <span className="text-slate-400 dark:text-slate-500 text-sm">—</span>;
              }
          return formatFieldValue(dueDateFieldWithRole, value, row, true, highlightQuery, schema);
            },
      });
    } else if (dueDateColumn) {
      // If schema doesn't allow dueDate but we extracted a column, add it back to baseColumns
      baseColumns.push(dueDateColumn);
    }

    // Add start date column if schema allows it
    if (schema?.allowDataStartDate) {
      const startDateField = schema.fields?.find(
        (f: any) => f.name === 'startDate' || (f.role === 'startdate' && f.name === 'startDate'),
      );

      const startDateFieldWithRole = startDateField
        ? { ...startDateField, role: 'startdate', name: 'startDate' }
        : {
            id: 'startDate',
            name: 'startDate',
            role: 'startdate',
            component: 'date',
            label: getT(TRANSLATION_KEYS.LABEL_START_DATE, language, defaultLang),
          };

      const startDateCol: TableColumn<T> = {
        id: 'startDate',
        label: getT(TRANSLATION_KEYS.LABEL_START_DATE, language, defaultLang),
        accessor: (row: T) => (row as any)['startDate'],
        sortable: false,
        align: 'left',
        minWidth: DUE_DATE_MIN_WIDTH,
        maxWidth: DUE_DATE_MAX_WIDTH,
        allowWrap: false,
      };

      additionalColumns.push({
        ...startDateCol,
        field: startDateFieldWithRole,
        render: (value: any, row: T) => {
          if (!value || value === '' || value === null || value === undefined) {
            return <span className="text-slate-400 dark:text-slate-500 text-sm">—</span>;
          }
          return formatFieldValue(startDateFieldWithRole, value, row, true, highlightQuery, schema);
        },
      });
    }

    // Add avatar column if schema has avatar/icon/color configuration.
    // md avatar is 40px; body cells use p-3 by default, so use tighter px-2 via
    // cellClassName and keep width ≥ 40 + horizontal padding under border-box.
    if (hasAvatarLikeConfig) {
      const avatarColumn: TableColumn<T> = {
        id: 'avatar',
        label: '',
        accessor: (row: T) => row,
        sortable: false,
        align: 'center',
        minWidth: 72,
        width: 72,
        maxWidth: 80,
        allowWrap: false,
        cellClassName: 'overflow-visible px-2',
        render: (_value: any, row: any) => {
          return (
            <div className="flex shrink-0 items-center justify-center overflow-visible">
              <RoleBasedAvatar
                schema={schema || undefined}
                data={row}
                size="md"
                showBorder={true}
                showShadow={true}
              />
            </div>
          );
        },
      };

      additionalColumns.push(avatarColumn);
    }

    if (processFlowTableEligible && processFlowTableUx.showInstancesTab) {
      additionalColumns.push({
        id: 'process-flow-steps',
        label: 'Flow',
        accessor: (row: T) => (row as { id?: string }).id,
        sortable: false,
        align: 'center',
        width: 56,
        render: (_value: unknown, row: T) => {
          const ctx = resolveProcessFlowStepsContext(
            schema,
            row as Record<string, unknown>,
          );
          if (!ctx) return null;
          return (
            <div
              data-inhibit-dynamic-card-view
              className="inline-flex"
              onClick={(e) => e.stopPropagation()}
              onMouseDown={(e) => e.stopPropagation()}
            >
              <ProcessFlowInstanceStepsLazy
                schemaId={ctx.schemaId}
                instanceId={ctx.instanceId}
                triggerSize="sm"
              />
            </div>
          );
        },
      });
      additionalColumns.push({
        id: 'process-flow-metadata',
        label: getT(TRANSLATION_KEYS.LABEL_STATUS, language, defaultLang),
        accessor: (row: T) =>
          readEntityFlowMetadata(row as Record<string, unknown>)?.statusId ?? '',
        sortable: false,
        align: 'left',
        minWidth: 180,
        width: 210,
        allowWrap: true,
        render: (_value: unknown, row: T) => (
          <EntityFlowMetadataDisplay data={row as Record<string, unknown>} />
        ),
      });
    }

    // Find actions and force column indices to insert after them at the start
    const actionsColumnIndex = baseColumns.findIndex((col) => col.id === 'actions');
    const forceColumnIndex = baseColumns.findIndex((col) => col.id === 'force');
    
    const leadingInsertCount = pinnedLeadingColumns.length + additionalColumns.length;
    if (leadingInsertCount > 0) {
      const newColumns = [...baseColumns];

      // Determine insertion point: after force if it exists, otherwise after actions if it exists, otherwise at start
      let insertIndex = 0;

      if (forceColumnIndex !== -1) {
        insertIndex = forceColumnIndex + 1;
      } else if (actionsColumnIndex !== -1) {
        insertIndex = actionsColumnIndex + 1;
      }

      newColumns.splice(insertIndex, 0, ...pinnedLeadingColumns, ...additionalColumns);
      return applyCompactBarcodeDisplay(
        applyWiderColumnWidths(
          applyMinimalTableActionColumns(reorderColumnsForDisplay(moveRowQuickActionsLast(newColumns))),
        ),
      );
    }

    // If no additional columns, return as is (still apply wider widths)
    return applyCompactBarcodeDisplay(
      applyWiderColumnWidths(
        applyMinimalTableActionColumns(reorderColumnsForDisplay(moveRowQuickActionsLast(baseColumns))),
      ),
    );
  }, [
    columns,
    schema,
    highlightQuery,
    language,
    defaultLang,
    entityTypeOptions,
    entityCategoryOptions,
    processFlowTableEligible,
    processFlowTableUx.showInstancesTab,
    applyWiderColumnWidths,
    applyCompactBarcodeDisplay,
  ]);

  const hierarchicalColumns = useMemo(() => {
    if (!isHierarchicalTable) return enhancedColumns;
    if (enhancedColumns.some((c) => c.id === HIERARCHY_EXPAND_COLUMN_ID)) {
      return enhancedColumns;
    }

    const hierarchyColumn: TableColumn<T> = {
      id: HIERARCHY_EXPAND_COLUMN_ID,
      label: '',
      accessor: () => null,
      sortable: false,
      width: 140,
      minWidth: 110,
      maxWidth: 320,
      allowWrap: false,
      fillCellHeight: true,
      render: (_value, row) => {
        const id = String((row as any)?.id ?? '');
        const meta = hierarchyMetaById.get(id);
        const guide = nestedGuideById.get(id);
        const depth = guide?.depth ?? meta?.depth ?? 0;
        const hasChildren = meta?.hasChildren ?? false;
        const isExpanded = hierarchyExpandedIds.has(id);
        const isLastSibling = guide?.isLastSibling ?? meta?.isLastSibling ?? false;
        const ancestorContinues =
          guide?.ancestorContinues ?? meta?.ancestorContinues ?? [];
        const expandableUnder =
          hasChildren && meta
            ? [id, ...collectHierarchyDescendantIds(meta.node)].filter(
                (childId) => hierarchyMetaById.get(childId)?.hasChildren,
              )
            : [];
        const isSubtreeExpanded = lazyHierarchy
          ? lazyHierarchy.isSubtreeDeepExpanded(id)
          : expandableUnder.length > 0 &&
            expandableUnder.every((expandableId) => hierarchyExpandedIds.has(expandableId));
        const isLoadingLevel = Boolean(lazyHierarchy?.isParentLoading(id));
        const isLoadingSubtree = Boolean(lazyHierarchy?.isSubtreeLoading(id));
        // depth N → up to N ancestor rails, each under that ancestor’s level button.
        const clampedDepth = Math.min(Math.max(depth, 0), 8);
        const showDropFromButton = hasChildren && isExpanded;
        const railX = (level: number) =>
          HIERARCHY_CELL_PAD_PX + level * HIERARCHY_INDENT_PX + HIERARCHY_LEVEL_BTN_CENTER_PX;

        return (
          <div
            className="relative h-full min-h-[2.75rem] w-full overflow-hidden px-1.5"
            onClick={(e) => e.stopPropagation()}
            onMouseDown={(e) => e.stopPropagation()}
          >
            {/* Continuations from ancestor expand buttons (full / half cell height). */}
            {clampedDepth > 0 ? (
              <div className="pointer-events-none absolute inset-y-0 start-0 z-0" aria-hidden>
                {Array.from({ length: clampedDepth }).map((_, level) => {
                  const isParentStem = level === clampedDepth - 1;
                  // Parent stem always connects this row to its open parent; older
                  // ancestors only continue when that ancestor still has siblings below.
                  if (!isParentStem && !ancestorContinues[level]) return null;
                  const stopHalfway = isParentStem && isLastSibling;
                  return (
                    <span
                      key={`rail-${level}`}
                      className="absolute w-px bg-slate-300 dark:bg-slate-600"
                      style={{
                        insetInlineStart: railX(level),
                        top: 0,
                        bottom: stopHalfway ? '50%' : 0,
                      }}
                    />
                  );
                })}
              </div>
            ) : null}
            <div
              className="relative z-10 flex h-full items-center"
              style={{
                paddingInlineStart:
                  clampedDepth > 0 ? `${clampedDepth * HIERARCHY_INDENT_PX}px` : undefined,
              }}
            >
              <HierarchyExpandButtons
                isExpanded={isExpanded}
                hasChildren={hasChildren}
                rtl={isRtl}
                isLoadingLevel={isLoadingLevel}
                isLoadingSubtree={isLoadingSubtree}
                isSubtreeExpanded={isSubtreeExpanded}
                showDeepExpand={hasChildren}
                size="sm"
                onToggleLevel={() => toggleHierarchyLevel(id)}
                onToggleSubtree={() => toggleHierarchySubtree(id)}
              />
            </div>
            {/* Drop from this row’s level button into children — below the button face. */}
            {showDropFromButton ? (
              <span
                aria-hidden
                className="pointer-events-none absolute z-0 w-px bg-slate-300 dark:bg-slate-600"
                style={{
                  insetInlineStart: railX(clampedDepth),
                  top: `calc(50% + ${HIERARCHY_SM_BTN_HALF_PX}px)`,
                  bottom: 0,
                }}
              />
            ) : null}
          </div>
        );
      },
    };

    return reorderColumnsForDisplay([hierarchyColumn, ...enhancedColumns]);
  }, [
    isHierarchicalTable,
    enhancedColumns,
    hierarchyMetaById,
    nestedGuideById,
    hierarchyExpandedIds,
    isRtl,
    toggleHierarchyLevel,
    toggleHierarchySubtree,
    lazyHierarchy,
  ]);

  // Update tableConfig with enhanced columns + nested hierarchy row order.
  // Disable client sort in nested mode so parent/child adjacency stays intact.
  const enhancedTableConfig = useMemo(
    () => ({
      ...tableConfig,
      columns: hierarchicalColumns,
      // Prefer the live `data` prop over a possibly stale `tableConfig.data`
      // (markdown / dialog callers pass both; empty config data was flashing
      // TableEmptyState above a populated grid).
      data: isHierarchicalTable ? nestedTableData : data,
      sorting: isHierarchicalTable
        ? { ...(tableConfig.sorting ?? {}), enabled: false }
        : tableConfig.sorting,
    }),
    [tableConfig, hierarchicalColumns, isHierarchicalTable, nestedTableData, data],
  );

  const displayData = isHierarchicalTable ? nestedTableData : data;

  const effectiveColumnCount = Math.max(
    1,
    enhancedTableConfig.columns?.length || enhancedColumns.length || 4
  );

  const effectiveRowCount = skeletonRowCount || 5;
  const effectiveCardCount = skeletonCardCount || Math.min(6, Math.max(3, displayData.length || effectiveRowCount));

  if (isLoading) {
    return (
      <div className="w-full min-w-0" dir={resolvedDir} ref={wrapperRef}>
        {showCards ? (
          <TableCardSkeleton count={effectiveCardCount} columnCount={effectiveColumnCount} cardColumns={cardColumns} />
        ) : (
          <LoadingSkeleton variant="table" count={effectiveRowCount} />
        )}
        {aggregations.length > 0 && (
          <AggregationSkeleton count={aggregations.length} gridColumns={aggregationColumns} />
        )}
      </div>
    );
  }

  const scrollEnabled = Boolean(tableConfig.scroll?.enabled);
  const scrollMaxHeight = tableConfig.scroll?.maxHeight;
  const scrollFillsParent =
    scrollEnabled &&
    (scrollMaxHeight == null ||
      scrollMaxHeight === '' ||
      String(scrollMaxHeight).trim() === '100%');

  return (
    <div
      ref={wrapperRef}
      className={cn(
        'w-full min-w-0 flex flex-col',
        scrollFillsParent ? 'h-full min-h-0 flex-1 overflow-hidden' : '',
        scrollEnabled && !scrollFillsParent ? 'min-h-0' : '',
      )}
      dir={resolvedDir}
    >
      {isHierarchicalTable &&
      tableConfig.showHierarchyExpandCollapse !== false &&
      expandableHierarchyIds.length > 0 ? (
        <div className="mb-2 flex shrink-0 items-center justify-end">
          <HierarchyExpandCollapseControls
            onExpandAll={expandAllHierarchy}
            onCollapseAll={collapseAllHierarchy}
            expandDisabled={hierarchyExpandedIds.size >= expandableHierarchyIds.length}
            collapseDisabled={hierarchyExpandedIds.size === 0}
            variant="nobackground"
            size="icon"
          />
        </div>
      ) : null}
      {showCards ? (
        <>
          <TableCardView
            data={displayData}
            columns={hierarchicalColumns}
            cardColumns={cardColumns}
            cardsPerRow={cardsPerRow}
            emptyMessage={
              typeof tableConfig.emptyState?.message === 'string'
                ? tableConfig.emptyState.message
                : undefined
            }
            disableAnimation={disableAnimation}
            index={index}
            getRowId={getRowId}
            isRowNewlyAdded={isRowNewlyAdded}
          />
          {aggregations.length > 0 && (
            <TableAggregations
              data={displayData}
              columns={hierarchicalColumns}
              aggregations={aggregations}
              alignment={aggregationAlignment}
              gridColumns={aggregationColumns}
            />
          )}
        </>
      ) : (
        <>
          <div
            className={cn(
              'mx-0 min-w-0 min-h-0',
              scrollFillsParent ? 'flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden h-full' : '',
            )}
          >
            <Table
              config={enhancedTableConfig}
              onRowClick={handleRowClick}
              highlightQuery={highlightQuery}
              inlineEditor={inlineEditor}
              dir={resolvedDir}
              getRowId={getRowId}
              isRowNewlyAdded={isRowNewlyAdded}
              activeRowIndex={persistRowHighlightOnClick ? activeRowIndex : null}
            />
          </div>
          {aggregations.length > 0 && (
            <TableAggregations
              data={displayData}
              columns={hierarchicalColumns}
              aggregations={aggregations}
              alignment={aggregationAlignment}
              gridColumns={aggregationColumns}
            />
          )}
        </>
      )}
    </div>
  );
}

TableWrapper.displayName = 'TableWrapper';



interface TableCardSkeletonProps {
  count: number;
  columnCount: number;
  cardColumns: 1 | 2 | 3;
}

function TableCardSkeleton({ count, columnCount, cardColumns }: TableCardSkeletonProps) {
  // Limit skeleton columns to a maximum of 4 for cleaner appearance
  const skeletonColumnCount = Math.min(columnCount, 7);
  const columnsPerRow = Math.min(skeletonColumnCount, cardColumns * 2);
  return (
    <div className="grid grid-cols-1 gap-3 p-2 lg:p-4" role="status" aria-busy="true">
      {Array.from({ length: count }).map((_, index) => (
        <div
          key={`card-${index}`}
          className="space-y-4 rounded-[1.75rem] border border-slate-200/70 bg-white p-4 shadow-none dark:border-white/[0.08] dark:bg-[#1a1a1d]"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex min-w-0 items-center gap-3">
              <Skeleton className="h-10 w-10 shrink-0 rounded-full" />
              <div className="space-y-2">
                <Skeleton className="h-3.5 w-40 rounded-full" />
                <Skeleton className="h-2.5 w-24 rounded-full" />
              </div>
            </div>
            <Skeleton className="h-8 w-8 rounded-full" />
          </div>
          <div
            className="grid gap-3"
            style={{ gridTemplateColumns: `repeat(${Math.max(1, columnsPerRow)}, minmax(0, 1fr))` }}
          >
            {Array.from({ length: skeletonColumnCount }).map((_, colIndex) => (
              <div key={`card-cell-${index}-${colIndex}`} className="min-w-0 space-y-1.5">
                <Skeleton className="h-2.5 w-1/3 rounded-full" />
                <Skeleton className="h-3.5 w-full rounded-full" />
              </div>
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Skeleton className="h-8 w-24 rounded-full" />
            <Skeleton className="h-8 w-24 rounded-full" />
          </div>
        </div>
      ))}
    </div>
  );
}

interface AggregationSkeletonProps {
  count: number;
  gridColumns: 1 | 2 | 3;
}

function AggregationSkeleton({ count, gridColumns }: AggregationSkeletonProps) {
  const items = Array.from({ length: count });
  return (
    <div className="border-t border-slate-200/60 px-4 py-4 dark:border-white/[0.07]">
      <div
        className="grid gap-4"
        style={{ gridTemplateColumns: `repeat(${gridColumns}, minmax(0, 1fr))` }}
      >
        {items.map((_, index) => (
          <div
            key={`aggregation-${index}`}
            className="space-y-3 rounded-[1.75rem] border border-slate-200/70 bg-white p-4 shadow-none dark:border-white/[0.08] dark:bg-[#1a1a1d]"
          >
            <Skeleton className="h-3 w-1/3" />
            <Skeleton className="h-5 w-1/2" />
          </div>
        ))}
      </div>
    </div>
  );
}


