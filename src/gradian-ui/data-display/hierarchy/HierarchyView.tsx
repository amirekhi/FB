'use client';

import React, { useMemo, useState, useCallback, useRef } from 'react';
import { useVirtualizer } from '@tanstack/react-virtual';
import { EntityRowActionsCell } from '@/gradian-ui/data-display/components/EntityRowActionsCell';
import { motion } from 'framer-motion';
import { useLanguageStore } from '@/stores/language.store';
import { isRTL, getT, getDefaultLanguage, resolveDisplayLabel } from '@/gradian-ui/shared/utils/translation-utils';
import { TRANSLATION_KEYS } from '@/gradian-ui/shared/translations';
import { Card, CardContent } from '@/components/ui/card';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/ui/tooltip';
import {
  getDiscussionCount,
  RoleBasedAvatar,
  UrlRoleButtons,
} from '@/gradian-ui/data-display/utils';
import { FormSchema } from '@/gradian-ui/schema-manager/types/form-schema';
import { getSingleValueByRole, getValueByRole, getArrayValuesByRole, getConcatenatedValueByRole } from '@/gradian-ui/form-builder/form-elements/utils/field-resolver';
import {
  schemaHasCodeDisplay,
  resolveEntityCodeDisplayValue,
  resolveEntityRecordPageHref,
} from '@/gradian-ui/data-display/utils/entity-code-display.util';
import { resolvePickerItemRawTitleChain } from '@/gradian-ui/form-builder/form-elements/utils/picker-item-title';
import { renderHighlightedText } from '@/gradian-ui/shared/utils/highlighter';
import { cn } from '@/gradian-ui/shared/utils';
import { getPrimaryDisplayString } from '../utils/value-display';
import { getValidBadgeVariant } from '@/gradian-ui/data-display/utils/badge-variant-mapper';
import { Badge } from '@/components/ui/badge';
import { HierarchyNode, buildHierarchyTree, getAncestorIds, getParentIdFromEntity, filterHierarchyTree } from '@/gradian-ui/schema-manager/utils/hierarchy-utils';
import { resolveSystemGroupBadgeMetadata } from '@/gradian-ui/data-display/utils/resolve-system-group-badge.util';
import { useSystemGroupBadgeOptions } from '@/gradian-ui/data-display/hooks/useSystemGroupBadgeOptions';
import type { BadgeOption } from '@/gradian-ui/form-builder/form-elements/utils/badge-utils';
import { IconRenderer } from '@/gradian-ui/shared/utils/icon-renderer';
import { Skeleton } from '@/components/ui/skeleton';
import { formatFieldValue } from '../table/utils/field-formatters';
import { EntityMetadata } from '../components/CreateUpdateDetail';
import { Avatar } from '@/gradian-ui/form-builder/form-elements/components/Avatar';
import { normalizeOptionArray } from '@/gradian-ui/form-builder/form-elements/utils/option-normalizer';
import { AvatarUser } from '../components/AvatarUser';
import {
  EntityRecordCodeLink,
  ENTITY_RECORD_ACTION_BUTTON_CLASS,
  ENTITY_RECORD_ACTION_ICON_CLASS,
} from '@/gradian-ui/data-display/components/EntityRecordCodeLink';
import { CopyContent } from '@/gradian-ui/form-builder/form-elements/components/CopyContent';
import { getEntityPrintUrl } from '@/gradian-ui/printout/printout-schema/utils/get-schema-print-url';
import {
  shouldShowTranslationView,
  TranslationViewInline,
} from '@/gradian-ui/form-builder/form-elements/components/TranslationViewInline';
import { RelationCalculationsSummary } from '@/gradian-ui/data-display/components/RelationCalculationsSummary';
import { RELATION_CALCULATION_SUMMARIES_KEY } from '@/gradian-ui/shared/types/relation-calculation-spec';
import { useFeatureEnabled } from '@/domains/auth/hooks/useFeatureAccess';
import { useFeatureAccessStore } from '@/stores/feature-access.store';
import { EntityRelationsGraphDialog, getEntityGraphAnalysisMenuProps } from '@/gradian-ui/data-display/graph-navigator';
import { TimesheetAnalysisDialog } from '@/gradian-ui/time-tracking/components/TimesheetAnalysisDialog';
import { WhiteboardsListDialog } from '@/domains/whiteboard/components/WhiteboardsListDialog';
import { HierarchyExpandButtons } from '@/gradian-ui/data-display/hierarchy/HierarchyExpandButtons';
import { HierarchyExpandCollapseControls } from '@/gradian-ui/data-display/components/HierarchyExpandCollapseControls';
import { useSharedSchemaRecordMutationAccess } from '@/gradian-ui/shared/hooks/use-shared-schema-record-mutation-access';
import { canMutateSharedSchemaRecord } from '@/gradian-ui/shared/utils/record-ownership.util';
import { schemaUiCapabilities } from '@/gradian-ui/shared/utils/schema-access-mappings.util';
import type { UseLazyHierarchyReturn } from '@/gradian-ui/data-display/hierarchy/useLazyHierarchy';
import { getSchemaTranslatedPluralName } from '@/gradian-ui/schema-manager/utils/schema-utils';
import { normalizeBookmarkFullUrl } from '@/domains/bookmarks/utils/normalize-bookmark-full-url.util';
import { ForceIcon } from '@/gradian-ui/form-builder/form-elements/components/ForceIcon';
import { TestDataIcon } from '@/gradian-ui/form-builder/form-elements/components/TestDataIcon';
import { getForceIconRowProps } from '@/gradian-ui/form-builder/form-elements/utils/force-group-badge.util';
import {
  schemaAllowsDueDateDisplay,
  resolveRecordDueDateValue,
} from '@/gradian-ui/data-display/utils/due-date-visibility.util';
import {
  getDynamicCardSurfaceShellClassName,
  getInteractiveSurfaceAccentClassName,
} from '@/gradian-ui/data-display/utils/interactive-surface-hover';
import {
  cardSurfaceClickExceededMoveThreshold,
  cardSurfacePointerOriginFromEvent,
  shouldIgnoreCardSurfaceClick,
  type CardSurfacePointerOrigin,
} from '@/gradian-ui/data-display/utils/card-surface-click.util';
import { INHIBIT_DYNAMIC_CARD_VIEW_SELECTOR } from '@/gradian-ui/form-builder/form-elements/components/ImageViewerDialog';
import { hasMeaningfulTextSelection } from '@/gradian-ui/shared/utils/dom-utils';
import {
  createProcessFlowDueDateLabelFormatter,
  isDueDateOnlyInput,
  normalizeDueDateForDisplay,
  renderDueDateTableCell,
} from '@/gradian-ui/data-display/table/utils/due-date-table-display';
import { Countdown } from '@/gradian-ui/form-builder/form-elements/components/Countdown';
import { ProcessFlowInstanceStepsLazy } from '@/gradian-ui/process-flow-admin/components/ProcessFlowInstanceStepsLazy';
import { EntityFlowMetadataDisplay } from '@/gradian-ui/process-flow-admin/components/EntityFlowMetadataDisplay';
import { useIsProcessFlowEligible } from '@/domains/process-flow/hooks/useProcessFlowEligibility';
import { resolveProcessFlowStepsContext } from '@/gradian-ui/data-display/utils/resolve-process-flow-steps-context.util';
import { readEntityFlowMetadata } from '@/domains/process-flow/utils/resolve-entity-flow-metadata.util';

/** Parent node ids under `node` (inclusive) that have children and can expand. */
function collectExpandableDescendantIds(node: HierarchyNode): string[] {
  const ids: string[] = [];
  const walk = (n: HierarchyNode) => {
    if (n.children.length > 0) {
      ids.push(n.id);
      n.children.forEach(walk);
    }
  };
  walk(node);
  return ids;
}

const HIERARCHY_VIRTUALIZE_THRESHOLD = 30;
/** Matches typical card height; measureElement corrects after paint. Over-estimating left large gaps. */
const HIERARCHY_ESTIMATED_ROW_PX = 68;
const HIERARCHY_ROW_GAP_PX = 8;
/** Gutter per depth — Docket-style tree indent. */
const HIERARCHY_INDENT_PX = 22;
/** Inline offset of the tree spine within each indent column. */
const HIERARCHY_RAIL_X_PX = 10;
/** Soft elbow radius (Docket-style curved L). */
const HIERARCHY_ELBOW_RADIUS_PX = 10;
/** Hover hit width centered on the rail (clamped so level-0 never starts < 0). */
const HIERARCHY_RAIL_HIT_PX = Math.min(14, HIERARCHY_RAIL_X_PX * 2);
/** Horizontal branch length toward the card (kept inside the indent gutter). */
const HIERARCHY_STUB_WIDTH_PX = Math.min(
  12,
  HIERARCHY_INDENT_PX - HIERARCHY_RAIL_X_PX - 2,
);

function hierarchyRailX(level: number): number {
  return level * HIERARCHY_INDENT_PX + HIERARCHY_RAIL_X_PX;
}

type FlatHierarchyRow = {
  node: HierarchyNode;
  depth: number;
  isLastSibling: boolean;
  /** Length `depth - 1` for depth >= 1: whether column `i` continues through this row. */
  ancestorContinues: boolean[];
  /** Labels parallel to ancestorContinues (parent of that sibling group). */
  ancestorLabels: string[];
  /** Immediate parent label for the elbow connector. */
  parentLabel: string | null;
};

function resolveHierarchyNodeLabel(
  schema: FormSchema,
  node: HierarchyNode,
  language?: string | null,
  defaultLang?: string,
): string {
  const entity = node.entity;
  const lang = language ?? defaultLang ?? getDefaultLanguage();
  const fallbackLang = defaultLang ?? getDefaultLanguage();
  const titleRaw = resolvePickerItemRawTitleChain(schema, entity, String(entity?.id ?? node.id));
  const titleResolved = resolveDisplayLabel(titleRaw, lang, fallbackLang).trim();
  const titleFromPrimary = getPrimaryDisplayString(titleRaw)?.trim() || '';
  return (
    (titleResolved && titleResolved !== '[object Object]' ? titleResolved : '') ||
    (titleFromPrimary && titleFromPrimary !== '[object Object]' ? titleFromPrimary : '') ||
    String(entity?.id ?? node.id)
  );
}

/** Flatten expanded-visible nodes for windowed rendering. */
function flattenVisibleHierarchy(
  roots: HierarchyNode[],
  expandedIds: Set<string>,
  getLabel: (node: HierarchyNode) => string,
): FlatHierarchyRow[] {
  const rows: FlatHierarchyRow[] = [];
  const walk = (
    nodes: HierarchyNode[],
    depth: number,
    ancestorContinues: boolean[],
    ancestorLabels: string[],
    parentLabel: string | null,
  ) => {
    nodes.forEach((node, index) => {
      const isLastSibling = index === nodes.length - 1;
      rows.push({
        node,
        depth,
        isLastSibling,
        ancestorContinues,
        ancestorLabels,
        parentLabel,
      });
      if (expandedIds.has(node.id) && node.children.length > 0) {
        const nodeLabel = getLabel(node);
        // Always record whether this sibling group continues — including under roots
        // (depth 0). Skipping that left first-level spines as gapped stubs in nested rows.
        const nextContinues = [...ancestorContinues, !isLastSibling];
        const nextLabels = [...ancestorLabels, parentLabel ?? nodeLabel];
        walk(node.children, depth + 1, nextContinues, nextLabels, nodeLabel);
      }
    });
  };
  walk(roots, 0, [], [], null);
  return rows;
}

function HierarchyRailTooltip({
  label,
  children,
}: {
  label?: string | null;
  children: React.ReactElement;
}) {
  if (!label) return children;
  return (
    <Tooltip delayDuration={120}>
      <TooltipTrigger asChild>{children}</TooltipTrigger>
      <TooltipContent
        side="top"
        className="max-w-[14rem] truncate border-slate-200/80 bg-white/95 px-2.5 py-1 text-[11px] font-medium text-slate-800 shadow-none backdrop-blur-sm dark:border-white/[0.08] dark:!bg-[#14101c]/95 dark:text-slate-100"
      >
        {label}
      </TooltipContent>
    </Tooltip>
  );
}

const hierarchyLineBorder =
  'border-slate-300 dark:border-slate-600 group-hover/rail:border-slate-400 dark:group-hover/rail:border-white/25';
const hierarchyLineFill =
  'bg-slate-300 dark:bg-slate-600 group-hover/rail:bg-slate-400 dark:group-hover/rail:bg-white/30';

/**
 * Full-subtree verticals on the outer node wrapper so a rail stays continuous
 * through every nested child (not stitched per row).
 */
function HierarchySubtreeSpines({
  depth,
  ancestorContinues,
  ancestorLabels,
  parentLabel,
  /** Elbow column runs through this node + all expanded descendants. */
  continueElbowThroughSubtree,
  /** Last sibling: end elbow before trailing gap (ancestor rails still fill the gap). */
  endElbowBeforeTrailingGap,
}: {
  depth: number;
  ancestorContinues: boolean[];
  ancestorLabels: string[];
  parentLabel?: string | null;
  continueElbowThroughSubtree: boolean;
  endElbowBeforeTrailingGap: boolean;
}) {
  if (depth <= 0) return null;

  const width = depth * HIERARCHY_INDENT_PX;
  const elbowX = hierarchyRailX(depth - 1);
  const gapInset = HIERARCHY_ROW_GAP_PX;
  const hitBase = 'group/rail absolute z-[1] cursor-help outline-none';
  const spineCount = Math.max(0, depth - 1);
  const elbowHitStart = Math.max(0, elbowX - HIERARCHY_RAIL_HIT_PX / 2);

  return (
    <div
      className="pointer-events-none absolute inset-y-0 start-0 z-[1] overflow-hidden"
      style={{ width }}
      aria-hidden
    >
      {Array.from({ length: spineCount }, (_, level) => {
        if (ancestorContinues[level] !== true) return null;
        const x = hierarchyRailX(level);
        const label = ancestorLabels[level] ?? parentLabel;
        const hitStart = Math.max(0, x - HIERARCHY_RAIL_HIT_PX / 2);
        return (
          <HierarchyRailTooltip key={`spine-${level}`} label={label}>
            <div
              className={cn(hitBase, 'pointer-events-auto')}
              style={{
                insetInlineStart: hitStart,
                width: HIERARCHY_RAIL_HIT_PX,
                top: 0,
                bottom: 0,
              }}
              aria-label={label ? `Parent: ${label}` : undefined}
            >
              <span
                className={cn(
                  'pointer-events-none absolute inset-y-0 w-px transition-colors duration-150',
                  hierarchyLineFill,
                )}
                style={{ insetInlineStart: x - hitStart }}
              />
            </div>
          </HierarchyRailTooltip>
        );
      })}

      {continueElbowThroughSubtree ? (
        <HierarchyRailTooltip label={parentLabel}>
          <div
            className={cn(hitBase, 'pointer-events-auto')}
            style={{
              insetInlineStart: elbowHitStart,
              width: HIERARCHY_RAIL_HIT_PX,
              top: 0,
              bottom: endElbowBeforeTrailingGap ? gapInset : 0,
            }}
            aria-label={parentLabel ? `Parent: ${parentLabel}` : undefined}
          >
            <span
              className={cn(
                'pointer-events-none absolute inset-y-0 w-px transition-colors duration-150',
                hierarchyLineFill,
              )}
              style={{ insetInlineStart: elbowX - elbowHitStart }}
            />
          </div>
        </HierarchyRailTooltip>
      ) : null}
    </div>
  );
}

/**
 * Row elbow (curved L or T stub). In nested mode verticals through children come
 * from HierarchySubtreeSpines; in flat/virtualized mode this also paints the rail.
 */
function HierarchyTreeGuides({
  depth,
  isLastSibling,
  parentLabel,
  hasExpandedChildren = false,
  /** Flat rows don't wrap children — keep a per-row vertical. */
  paintRowVertical = false,
}: {
  depth: number;
  isLastSibling: boolean;
  parentLabel?: string | null;
  hasExpandedChildren?: boolean;
  paintRowVertical?: boolean;
}) {
  if (depth <= 0) return null;

  const width = depth * HIERARCHY_INDENT_PX;
  const elbowX = hierarchyRailX(depth - 1);
  const isLeafEnd = isLastSibling && !hasExpandedChildren;
  const gapInset = HIERARCHY_ROW_GAP_PX;
  const hitBase = 'group/rail absolute z-[1] cursor-help outline-none';
  const railInset = elbowX - Math.max(0, elbowX - HIERARCHY_RAIL_HIT_PX / 2);
  // Card row includes gap padding — keep the stub on the card mid-line.
  const cardMid = isLeafEnd ? '50%' : `calc((100% - ${gapInset}px) / 2)`;
  const continueBelow = !isLeafEnd;

  return (
    <div
      className="pointer-events-none absolute inset-y-0 start-0 z-[2] overflow-hidden"
      style={{ width }}
      aria-hidden
    >
      <HierarchyRailTooltip label={parentLabel}>
        <div
          className={cn(hitBase, 'pointer-events-auto')}
          style={{
            insetInlineStart: Math.max(0, elbowX - HIERARCHY_RAIL_HIT_PX / 2),
            width: Math.min(
              width - Math.max(0, elbowX - HIERARCHY_RAIL_HIT_PX / 2),
              HIERARCHY_RAIL_HIT_PX / 2 + HIERARCHY_STUB_WIDTH_PX,
            ),
            top: 0,
            bottom: continueBelow && paintRowVertical ? 0 : gapInset,
          }}
          aria-label={parentLabel ? `Parent: ${parentLabel}` : undefined}
        >
          {isLeafEnd ? (
            <span
              className={cn(
                'pointer-events-none absolute top-0 border-s border-b transition-colors duration-150',
                hierarchyLineBorder,
              )}
              style={{
                insetInlineStart: railInset,
                width: HIERARCHY_STUB_WIDTH_PX,
                height: cardMid,
                borderEndStartRadius: HIERARCHY_ELBOW_RADIUS_PX,
              }}
            />
          ) : (
            <>
              {paintRowVertical ? (
                <span
                  className={cn(
                    'pointer-events-none absolute top-0 bottom-0 w-px transition-colors duration-150',
                    hierarchyLineFill,
                  )}
                  style={{ insetInlineStart: railInset }}
                />
              ) : null}
              <span
                className={cn(
                  'pointer-events-none absolute h-px -translate-y-1/2 transition-colors duration-150',
                  hierarchyLineFill,
                )}
                style={{
                  insetInlineStart: railInset,
                  top: cardMid,
                  width: HIERARCHY_STUB_WIDTH_PX,
                }}
              />
            </>
          )}
        </div>
      </HierarchyRailTooltip>
    </div>
  );
}

export interface HierarchyViewProps {
  schema: FormSchema;
  items: any[];
  searchTerm: string;
  /** Omit when parent is read-only — hides add-child actions. */
  onAddChild?: (entity: any) => void;
  /** When set, shows “Add subset with AI” and opens Bulk AI under this node. */
  onAddChildWithAi?: (entity: any) => void;
  /** Omit when parent is read-only — hides edit actions. */
  onEdit?: (entity: any) => void;
  /** Omit when parent is read-only — hides delete actions. */
  onDelete?: (entity: any) => void;
  onChangeParent?: (entity: any) => void;
  onView?: (entity: any) => void; // Callback for viewing entity details (opens card dialog)
  onViewDetail?: (entity: any) => void; // Callback for navigating to detail page (view button)
  /** When set, View uses HierarchyActionsMenu link navigation (Ctrl/middle-click opens new tab). */
  resolveViewHref?: (entity: any) => string | undefined;
  /** Called when user opens discussions; parent should open DiscussionsDialog for this instance */
  onDiscussions?: (entity: any) => void;
  /** Called when user opens audit trail; parent should open AuditTrailDialog for this instance */
  onAuditTrail?: (entity: any) => void;
  /** Per-entity edit loading — locks/spins the inline edit button until FormModal closes. */
  isEditLoading?: Record<string, boolean>;
  expandAllTrigger?: number;
  collapseAllTrigger?: number;
  isLoading?: boolean; // Loading state for skeleton display
  showUserDetails?: boolean; // When true, shows user details (created/updated metadata)
  relationTargetSchemasById?: Record<string, FormSchema | undefined>;
  /** Highlights the anchor/current entity card in detail-page hierarchy sections */
  highlightEntityId?: string;
  /**
   * Expand only ancestors of this node (path from root). The focus node itself
   * stays collapsed so its children are hidden until the user expands it.
   */
  focusEntityId?: string;
  /**
   * When the loaded tree has no children for a node (e.g. truncated by API limit)
   * but the entity still has reports, return true so the expand control is shown.
   */
  resolveHasChildren?: (entity: any) => boolean;
  /**
   * Expected direct-child count when the payload may be truncated (e.g. API row limit).
   * When loaded children are fewer than this, expand triggers `onExpandMissingChildren`.
   */
  resolveExpectedChildCount?: (entity: any) => number | null | undefined;
  /**
   * Called when the user expands a node with missing/incomplete children
   * (typical response: fetch that subtree and merge into the current chart).
   */
  onExpandMissingChildren?: (entity: any) => void;
  /** Show the level-chevron spinner while a missing-children fetch is in flight. */
  isExpandingChildren?: (entityId: string) => boolean;
  /** When set, enables lazy loading (roots first, drill one level, deep expand per node) */
  lazyHierarchy?: UseLazyHierarchyReturn;
  onExpandAllForest?: () => void | Promise<void>;
  /**
   * Bulk AI review drafts: show add/edit/delete without schema permission /
   * ownership gates (items are not persisted records yet).
   */
  draftModeActions?: boolean;
}

const cardVariants = {
  hidden: { opacity: 0.96 },
  visible: (index: number) => ({
    opacity: 1,
    transition: {
      duration: 0.28,
      ease: [0.25, 0.1, 0.25, 1] as const,
      delay: Math.min(index * 0.012, 0.06),
    },
  }),
};

interface HierarchyNodeProps {
  node: HierarchyNode;
  depth: number;
  isExpanded: boolean;
  onToggle: (id: string) => void;
  onAddChild?: (entity: any) => void;
  /** When set, shows “Add subset with AI” and opens Bulk AI under this node. */
  onAddChildWithAi?: (entity: any) => void;
  onEdit?: (entity: any) => void;
  onDelete?: (entity: any) => void;
  onChangeParent?: (entity: any) => void;
  onView?: (entity: any) => void; // Callback for viewing entity details (opens card dialog)
  onViewDetail?: (entity: any) => void; // Callback for navigating to detail page (view button)
  resolveViewHref?: (entity: any) => string | undefined;
  onDiscussions?: (entity: any) => void;
  onAuditTrail?: (entity: any) => void;
  onOpenGraphAnalysis?: (entity: any, title: string) => void;
  onOpenTimesheetAnalysis?: (entity: any, title: string) => void;
  onOpenWhiteboards?: (entity: any, title: string) => void;
  highlightQuery: string;
  index: number;
  schema: FormSchema;
  expandedIds: Set<string>;
  showUserDetails?: boolean; // When true, shows user details (created/updated metadata)
  relationTargetSchemasById?: Record<string, FormSchema | undefined>;
  highlightEntityId?: string;
  lazyHierarchy?: UseLazyHierarchyReturn;
  isEditLoading?: Record<string, boolean>;
  onToggleSubtree?: (node: HierarchyNode) => void;
  isSubtreeDeepExpanded?: (node: HierarchyNode) => boolean;
  draftModeActions?: boolean;
  entityTypeOptions?: BadgeOption[];
  entityCategoryOptions?: BadgeOption[];
  resolveHasChildren?: (entity: any) => boolean;
  resolveExpectedChildCount?: (entity: any) => number | null | undefined;
  onExpandMissingChildren?: (entity: any) => void;
  isExpandingChildren?: (entityId: string) => boolean;
  /** Skip layout/entrance motion for large forests. */
  reduceMotion?: boolean;
  /** Parent flattens children — do not recurse. */
  flatLeaf?: boolean;
  /** True when this node is the last sibling under its parent. */
  isLastSibling?: boolean;
  /** Per ancestor column: whether a vertical rail continues past this row. */
  ancestorContinues?: boolean[];
  /** Labels parallel to ancestorContinues (shown on rail hover). */
  ancestorLabels?: string[];
  /** Immediate parent label for the elbow connector tooltip. */
  parentLabel?: string | null;
  /** Capture scroll before expand/collapse mutates the tree (optional node id anchors viewport). */
  onBeforeExpandCollapse?: (nodeId?: string) => void;
}

const HierarchyNodeCard: React.FC<HierarchyNodeProps> = ({
  node,
  depth,
  isExpanded,
  onToggle,
  onAddChild,
  onAddChildWithAi,
  onEdit,
  onDelete,
  onChangeParent,
  onView,
  onViewDetail,
  resolveViewHref,
  onDiscussions,
  onAuditTrail,
  onOpenGraphAnalysis,
  onOpenTimesheetAnalysis,
  onOpenWhiteboards,
  highlightQuery,
  index,
  schema,
  expandedIds,
  showUserDetails = false,
  relationTargetSchemasById,
  highlightEntityId,
  lazyHierarchy,
  isEditLoading,
  onToggleSubtree,
  isSubtreeDeepExpanded: isSubtreeDeepExpandedFn,
  draftModeActions = false,
  entityTypeOptions,
  entityCategoryOptions,
  resolveHasChildren,
  resolveExpectedChildCount,
  onExpandMissingChildren,
  isExpandingChildren,
  reduceMotion = false,
  flatLeaf = false,
  isLastSibling = true,
  ancestorContinues = [],
  ancestorLabels = [],
  parentLabel = null,
  onBeforeExpandCollapse,
}) => {
  const entity = node.entity;
  const isHighlighted =
    highlightEntityId != null && String(node.id) === String(highlightEntityId);
  const language = useLanguageStore((s) => s.language);
  const defaultLang = getDefaultLanguage();
  const graphDesignerEnabled = useFeatureEnabled('GRAPH_DESIGNER');
  const featureAccessLoaded = useFeatureAccessStore((s) => s.loaded);
  const {
    currentUserId: sharedSchemaCurrentUserId,
    bypassCreatorOwnership: sharedSchemaBypassCreatorOwnership,
  } = useSharedSchemaRecordMutationAccess();
  const schemaCaps = schemaUiCapabilities(schema);
  const canMutateRecord =
    draftModeActions ||
    canMutateSharedSchemaRecord({
      schema,
      record: entity,
      userId: sharedSchemaCurrentUserId,
      bypassCreatorOwnership: sharedSchemaBypassCreatorOwnership,
    });
  const canCreate = draftModeActions || schemaCaps.canCreate;
  const canUpdate = draftModeActions || schemaCaps.canUpdate;
  const canDelete = draftModeActions || schemaCaps.canDelete;
  const titleRaw = resolvePickerItemRawTitleChain(schema, entity, String(entity?.id ?? ''));
  const titleResolved = resolveDisplayLabel(titleRaw, language ?? defaultLang, defaultLang).trim();
  const titleFromPrimary = getPrimaryDisplayString(titleRaw)?.trim() || '';
  const title =
    (titleResolved && titleResolved !== '[object Object]' ? titleResolved : '') ||
    (titleFromPrimary && titleFromPrimary !== '[object Object]' ? titleFromPrimary : '') ||
    String(entity?.id ?? '');
  const titleField = schema?.fields?.find((f) => f.role === 'title');
  const titleTranslationRaw =
    titleField?.name != null ? (entity as any)?.[titleField.name] : undefined;
  const showTitleTranslation = shouldShowTranslationView(titleTranslationRaw, titleField);
  const graphAnalysisMenuProps = getEntityGraphAnalysisMenuProps({
    graphDesignerEnabled,
    featureAccessLoaded,
    schemaId: schema?.id,
    instanceId: entity?.id,
    onOpen: onOpenGraphAnalysis
      ? () => onOpenGraphAnalysis(entity, title)
      : undefined,
  });
  const whiteboardsMenuProps = {
    onWhiteboards:
      schema?.id && entity?.id && onOpenWhiteboards
        ? () => onOpenWhiteboards(entity, title)
        : undefined,
  };
  const subtitleRaw =
    getSingleValueByRole(schema, entity, 'subtitle', '') ||
    entity.email ||
    '';
  const subtitle =
    resolveDisplayLabel(subtitleRaw, language ?? defaultLang, defaultLang).trim() ||
    getPrimaryDisplayString(subtitleRaw) ||
    (typeof subtitleRaw === 'string' ? subtitleRaw : '');
  const descriptionRaw =
    getSingleValueByRole(schema, entity, 'description', '') ||
    entity.description ||
    '';
  const description =
    resolveDisplayLabel(descriptionRaw, language ?? defaultLang, defaultLang).trim() ||
    getPrimaryDisplayString(descriptionRaw) ||
    (typeof descriptionRaw === 'string' ? descriptionRaw : '');

  const processFlowEligibleForSteps = useIsProcessFlowEligible(schema?.id, schema);
  const processFlowStepsContext = useMemo(
    () => resolveProcessFlowStepsContext(schema, entity as Record<string, unknown>),
    [schema, entity, processFlowEligibleForSteps],
  );
  const processFlowStepsButton =
    processFlowStepsContext != null ? (
      <div data-stop-card-click="true" onClick={(e) => e.stopPropagation()} onMouseDown={(e) => e.stopPropagation()}>
        <ProcessFlowInstanceStepsLazy
          schemaId={processFlowStepsContext.schemaId}
          instanceId={processFlowStepsContext.instanceId}
          triggerSize="sm"
        />
      </div>
    ) : null;
  const flowMetadataDisplay =
    readEntityFlowMetadata(entity as Record<string, unknown>) != null ? (
      <div data-stop-card-click="true" onClick={(e) => e.stopPropagation()} onMouseDown={(e) => e.stopPropagation()}>
        <EntityFlowMetadataDisplay data={entity as Record<string, unknown>} compact />
      </div>
    ) : null;

  const lazyHasChildren = lazyHierarchy
    ? lazyHierarchy.nodeHasChildren(node.id, node)
    : undefined;
  const hintedHasChildren = Boolean(resolveHasChildren?.(entity));
  const hasLoadedChildren = node.children.length > 0;
  const expectedChildCount = resolveExpectedChildCount?.(entity);
  const childrenIncomplete =
    typeof expectedChildCount === 'number' &&
    expectedChildCount > 0 &&
    node.children.length < expectedChildCount;
  const needsChildrenFetch =
    hintedHasChildren && (!hasLoadedChildren || childrenIncomplete);
  const hasChildren = lazyHasChildren ?? (hasLoadedChildren || hintedHasChildren);
  const hasParent = Boolean(getParentIdFromEntity(entity));
  const rtl = isRTL(language || 'en');
  const isLazy = Boolean(lazyHierarchy);
  const isLevelLoading =
    (isLazy && lazyHierarchy!.isParentLoading(node.id)) ||
    Boolean(isExpandingChildren?.(node.id));
  const isSubtreeLoading = isLazy && lazyHierarchy!.isSubtreeLoading(node.id);
  const isSubtreeDeepExpanded = isLazy
    ? lazyHierarchy!.isSubtreeDeepExpanded(node.id)
    : Boolean(isSubtreeDeepExpandedFn?.(node));
  /** Open children below this row — keep elbow rail full-height into the branch. */
  const hasExpandedChildren =
    isExpanded &&
    !isLevelLoading &&
    (node.children.length > 0 || Boolean(lazyHasChildren));

  // After a missing-children fetch finishes, open the branch (children stayed hidden while spinning).
  const pendingRevealAfterFetchRef = React.useRef(false);
  React.useEffect(() => {
    if (isLazy) return;
    if (isLevelLoading) {
      pendingRevealAfterFetchRef.current = true;
      return;
    }
    if (!pendingRevealAfterFetchRef.current) return;
    pendingRevealAfterFetchRef.current = false;
    if (!isExpanded) {
      onBeforeExpandCollapse?.(node.id);
      onToggle(node.id);
    }
  }, [isLevelLoading, isLazy, isExpanded, onToggle, node.id, onBeforeExpandCollapse]);

  const handleLazyToggle = useCallback(async () => {
    if (!lazyHierarchy) return;
    onBeforeExpandCollapse?.(node.id);
    if (isExpanded) {
      lazyHierarchy.collapseSubtree(node.id);
      return;
    }
    if (!lazyHierarchy.isParentLoaded(node.id)) {
      await lazyHierarchy.loadChildren(node.id);
    }
    lazyHierarchy.setExpandedIds((prev) => new Set(prev).add(node.id));
  }, [lazyHierarchy, isExpanded, node.id, onBeforeExpandCollapse]);

  const handleLazySubtreeToggle = useCallback(() => {
    if (!lazyHierarchy) return;
    onBeforeExpandCollapse?.(node.id);
    if (lazyHierarchy.isSubtreeDeepExpanded(node.id)) {
      lazyHierarchy.collapseSubtree(node.id);
      return;
    }
    void lazyHierarchy.expandSubtree(node.id);
  }, [lazyHierarchy, node.id, onBeforeExpandCollapse]);

  const handleToggleLevel = useCallback(() => {
    if (isLazy) {
      void handleLazyToggle();
      return;
    }
    // Truncated / incomplete payload: fetch first (keep children hidden), reveal after load.
    if (!isExpanded && needsChildrenFetch) {
      onBeforeExpandCollapse?.(node.id);
      if (onExpandMissingChildren) {
        pendingRevealAfterFetchRef.current = true;
        onExpandMissingChildren(entity);
      } else if (!hasLoadedChildren && onView) {
        onView(entity);
      } else {
        onToggle(node.id);
      }
      return;
    }
    onBeforeExpandCollapse?.(node.id);
    onToggle(node.id);
  }, [
    isLazy,
    handleLazyToggle,
    isExpanded,
    needsChildrenFetch,
    hasLoadedChildren,
    onExpandMissingChildren,
    onView,
    entity,
    onToggle,
    node.id,
    onBeforeExpandCollapse,
  ]);

  const handleToggleSubtree = useCallback(() => {
    if (isLazy) {
      handleLazySubtreeToggle();
      return;
    }
    if (!isExpanded && needsChildrenFetch) {
      onBeforeExpandCollapse?.(node.id);
      if (onExpandMissingChildren) {
        pendingRevealAfterFetchRef.current = true;
        onExpandMissingChildren(entity);
      } else if (!hasLoadedChildren && onView) {
        onView(entity);
      } else {
        onToggleSubtree?.(node);
      }
      return;
    }
    onBeforeExpandCollapse?.(node.id);
    onToggleSubtree?.(node);
  }, [
    isLazy,
    handleLazySubtreeToggle,
    isExpanded,
    needsChildrenFetch,
    hasLoadedChildren,
    onExpandMissingChildren,
    onView,
    entity,
    onToggleSubtree,
    node,
    node.id,
    onBeforeExpandCollapse,
  ]);
  
  // Get status field definition and value
  const statusFieldDef = schema?.fields?.find(field => field.role === 'status');
  const hasStatusField = Boolean(statusFieldDef);
  const statusValue = statusFieldDef ? entity?.[statusFieldDef.name] : entity?.status;
  
  // Ensure status field has options from statusGroup if available
  const hasStatusGroup = Array.isArray(schema?.statusGroup) && schema.statusGroup.length > 0;
  const statusFieldWithOptions = statusFieldDef 
    ? { 
        ...statusFieldDef, 
        options: statusFieldDef.options || (hasStatusGroup ? schema.statusGroup : undefined)
      }
    : hasStatusGroup
      ? { id: 'status', name: 'status', role: 'status', options: schema.statusGroup }
      : null;
  
  // Get entity type / category badge metadata
  const entityTypeBadge = resolveSystemGroupBadgeMetadata(
    schema,
    entity,
    'entityType',
    language,
    getDefaultLanguage(),
    entityTypeOptions,
  );
  const entityCategoryBadge = resolveSystemGroupBadgeMetadata(
    schema,
    entity,
    'entityCategory',
    language,
    getDefaultLanguage(),
    entityCategoryOptions,
  );
  const hasEntityTypeField = Boolean(entityTypeBadge);
  const hasEntityCategoryField = Boolean(entityCategoryBadge);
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
  
  // Get code field
  const hasCodeField = schemaHasCodeDisplay(schema);
  const codeFieldValue = resolveEntityCodeDisplayValue(schema, entity);
  
  // Check for avatar, icon, or color fields
  const hasAvatarField = schema?.fields?.some(field => field.role === 'avatar') || false;
  const hasIconField = schema?.fields?.some(field => field.role === 'icon') || false;
  const hasColorField = schema?.fields?.some(field => field.role === 'color') || false;
  
  // Check if entity is incomplete
  const isIncomplete = entity?.incomplete === true;
  const isForce = entity?.isForce === true;
  const isTestData = entity?.isTestData === true;
  const hasDuedateField = schemaAllowsDueDateDisplay(schema);
  const duedateField = resolveRecordDueDateValue(entity as Record<string, unknown>, schema);
  const duedateFieldLabel =
    resolveDisplayLabel(
      schema?.fields?.find(
        (field) => field.role === 'duedate' || field.name === 'dueDate' || field.name === 'duedate',
      )?.label,
    ) || getT(TRANSLATION_KEYS.LABEL_DUE_DATE, language, defaultLang);
  const taskDueDateCompletedAt =
    typeof entity?.taskDueDateCompletedAt === 'string' ? entity.taskDueDateCompletedAt : null;
  
  // Get person field (assignedTo) — match DynamicCardRenderer: role person OR allowDataAssignedTo
  const hasPersonField =
    schema?.fields?.some((field) => field.role === 'person') ||
    schema?.allowDataAssignedTo ||
    false;
  const personFieldDef = schema?.fields?.find(
    (field) => field.role === 'person' || field.name === 'assignedTo',
  );
  const personValue = personFieldDef
    ? entity[personFieldDef.name] || entity.assignedTo
    : schema?.allowDataAssignedTo
      ? entity.assignedTo || null
      : null;
  let personField: any = null;
  if (personValue) {
    const normalizedPerson = normalizeOptionArray(personValue)[0];
    if (normalizedPerson) {
      personField = {
        ...normalizedPerson,
        ...normalizedPerson.normalized,
        ...personValue,
        label: normalizedPerson.label || normalizedPerson.normalized?.label || personValue?.label || personValue?.name || personValue?.email || 'Unknown',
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

  const viewHref = resolveViewHref?.(entity);
  const normalizedViewHref = viewHref ? normalizeBookmarkFullUrl(viewHref) : undefined;

  // Bookmark props (same logic as buildEntityRowMenuProps)
  const entityId = entity?.id;
  const hasEntityId = entityId != null && String(entityId) !== '';
  const bookmarkHref = normalizedViewHref && hasEntityId ? normalizedViewHref : undefined;
  const bookmarkKey = bookmarkHref ? ('record' as const) : undefined;
  const schemaLabel = getSchemaTranslatedPluralName(schema, language, defaultLang);
  const entityLabel = title || String(entityId);
  const bookmarkLabel =
    bookmarkHref
      ? (schemaLabel && entityLabel ? `${schemaLabel} / ${entityLabel}` : entityLabel || schemaLabel || '')
      : undefined;
  const bookmarkMetadata = bookmarkHref
    ? { schemaId: schema?.id ? String(schema.id) : undefined, instanceId: hasEntityId ? String(entityId) : undefined, icon: schema?.icon }
    : undefined;

  const safeInvoke = useCallback(
    (handler: ((entity: any) => void) | undefined) => {
      if (!handler) return;
      // Pass a plain payload to match card/list behavior and avoid accidental
      // coupling with hierarchy node references.
      try {
        handler(structuredClone(entity));
      } catch {
        handler({ ...entity });
      }
    },
    [entity]
  );

  const cardPointerOriginRef = useRef<CardSurfacePointerOrigin | null>(null);

  const handleCardPointerDown = useCallback((event: React.PointerEvent) => {
    if (event.button !== 0) {
      cardPointerOriginRef.current = null;
      return;
    }
    cardPointerOriginRef.current = cardSurfacePointerOriginFromEvent(event);
  }, []);

  const handleCardClick = useCallback(
    (event: React.MouseEvent) => {
      if (!onView) return;
      const origin = cardPointerOriginRef.current;
      cardPointerOriginRef.current = null;
      // Keep card click behavior aligned with other views:
      // ignore interactive controls inside the card.
      if (shouldIgnoreCardSurfaceClick(event.target)) return;
      if (
        event.target instanceof Element &&
        event.target.closest(INHIBIT_DYNAMIC_CARD_VIEW_SELECTOR)
      ) {
        return;
      }
      if (hasMeaningfulTextSelection()) return;
      if (cardSurfaceClickExceededMoveThreshold(origin, event)) return;
      safeInvoke(onView);
    },
    [onView, safeInvoke]
  );

  const hasStatusOrType =
    (hasStatusField && statusFieldWithOptions && statusValue) ||
    (hasEntityTypeField && normalizedEntityTypeMetadata.label) ||
    (hasEntityCategoryField && normalizedEntityCategoryMetadata.label);

  const CardMotionRoot = reduceMotion ? 'div' : motion.div;
  // No `layout` — Framer layout animations reflow siblings and jump page/list scroll.
  const cardMotionProps = reduceMotion
    ? {}
    : {
        variants: cardVariants,
        custom: index,
        initial: 'hidden' as const,
        animate: 'visible' as const,
      };

  // Nested DOM can paint one continuous rail through all children. Flat/virtual
  // rows cannot, so they keep a per-row vertical instead.
  const continueElbowThroughSubtree =
    depth > 0 && !flatLeaf && (!isLastSibling || hasExpandedChildren);

  return (
    <div className="relative w-full min-w-0">
      <HierarchySubtreeSpines
        depth={depth}
        ancestorContinues={ancestorContinues}
        ancestorLabels={ancestorLabels}
        parentLabel={parentLabel}
        continueElbowThroughSubtree={continueElbowThroughSubtree}
        endElbowBeforeTrailingGap={isLastSibling}
      />
      <div
        className="relative w-full min-w-0"
        style={{ paddingBottom: HIERARCHY_ROW_GAP_PX }}
      >
        <HierarchyTreeGuides
          depth={depth}
          isLastSibling={isLastSibling}
          parentLabel={parentLabel}
          hasExpandedChildren={hasExpandedChildren}
          paintRowVertical={flatLeaf || !continueElbowThroughSubtree}
        />
        <CardMotionRoot
          {...cardMotionProps}
          className="min-w-0 w-full"
          style={
            depth > 0
              ? { paddingInlineStart: depth * HIERARCHY_INDENT_PX }
              : undefined
          }
        >
          <Card
            data-hierarchy-node-card=""
            data-hierarchy-node-id={node.id}
            style={{ height: 'auto' }}
            className={cn(
              'group/hierarchy-card w-full min-w-0',
              getDynamicCardSurfaceShellClassName({
                isIncomplete,
                className: cn('h-auto', onView && 'cursor-pointer'),
              }),
              isHighlighted &&
                'border-violet-300/70 ring-1 ring-inset ring-violet-400/40 dark:border-violet-400/40 dark:ring-violet-400/25',
            )}
            onPointerDown={handleCardPointerDown}
            onClick={handleCardClick}
          >
          <div aria-hidden className={getInteractiveSurfaceAccentClassName('edge')} />
          <div className="relative z-[1] flex w-full min-w-0 flex-col gap-1 px-2.5 py-2.5 sm:gap-1.5 sm:px-3 sm:py-3">
            {/* Primary row: [chevrons][icon][title][code]……[actions] */}
            <div className="flex w-full min-w-0 flex-wrap items-center gap-x-2 gap-y-1.5">
              <div className="flex min-w-0 flex-1 flex-wrap items-center gap-1.5">
                <div
                  className="flex shrink-0 items-center gap-1 self-center"
                  data-stop-card-click="true"
                  onClick={(e) => e.stopPropagation()}
                  onMouseDown={(e) => e.stopPropagation()}
                >
                  <HierarchyExpandButtons
                    size="sm"
                    isExpanded={isExpanded}
                    hasChildren={hasChildren}
                    rtl={rtl}
                    isLoadingLevel={isLevelLoading}
                    isLoadingSubtree={isSubtreeLoading}
                    isSubtreeExpanded={isSubtreeDeepExpanded}
                    showDeepExpand={hasLoadedChildren || isLazy}
                    onToggleLevel={handleToggleLevel}
                    onToggleSubtree={handleToggleSubtree}
                  />
                  {processFlowStepsButton}
                  {flowMetadataDisplay}
                </div>
                {(hasAvatarField || hasIconField || hasColorField) && (
                  <RoleBasedAvatar
                    schema={schema}
                    data={entity}
                    size="sm"
                    showBorder={true}
                    showShadow={false}
                    defaultColor="violet"
                    className="shrink-0"
                  />
                )}
                <div className="flex min-h-7 min-w-0 max-w-full items-center gap-1">
                  <span
                    dir="auto"
                    className="min-w-0 line-clamp-2 text-start text-sm font-medium leading-5 text-slate-900 dark:text-slate-100"
                  >
                    {renderHighlightedText(String(title), highlightQuery)}
                  </span>
                  <span data-stop-card-click="true" onClick={(e) => e.stopPropagation()} onMouseDown={(e) => e.stopPropagation()}>
                    <CopyContent
                      content={String(title)}
                      iconClassName={ENTITY_RECORD_ACTION_ICON_CLASS}
                      className={ENTITY_RECORD_ACTION_BUTTON_CLASS}
                    />
                  </span>
                  {isForce ? (
                    <span className="shrink-0" data-stop-card-click="true">
                      <ForceIcon
                        isForce
                        size="sm"
                        {...getForceIconRowProps(entity as Record<string, unknown>)}
                      />
                    </span>
                  ) : null}
                  {isTestData ? (
                    <span className="shrink-0" data-stop-card-click="true">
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
                {hasCodeField && codeFieldValue ? (
                  <EntityRecordCodeLink
                    code={codeFieldValue}
                    href={resolveEntityRecordPageHref(
                      entity as Record<string, unknown>,
                      schema,
                    )}
                    highlightQuery={highlightQuery}
                    stopPropagation
                  />
                ) : null}
              </div>
              <div className="ms-auto flex min-w-0 shrink-0 flex-wrap items-center justify-end gap-1.5">
                {showUserDetails ? (
                  <div
                    className="min-w-0"
                    data-stop-card-click="true"
                    onClick={(e) => e.stopPropagation()}
                    onMouseDown={(e) => e.stopPropagation()}
                  >
                    <EntityMetadata
                      createdAt={entity.createdAt}
                      createdBy={entity.createdBy}
                      updatedAt={entity.updatedAt}
                      updatedBy={entity.updatedBy}
                      variant="minimal"
                      avatarType="user"
                      className="min-w-0"
                    />
                  </div>
                ) : null}
                <div
                  className="flex shrink-0 items-center gap-1.5"
                  onClick={(e) => e.stopPropagation()}
                  onMouseDown={(e) => e.stopPropagation()}
                >
                  <UrlRoleButtons
                    schema={schema}
                    data={entity as Record<string, unknown>}
                    language={language}
                    defaultLang={defaultLang}
                    size="xs"
                    variant="outline"
                  />
                  <EntityRowActionsCell
                    schema={schema}
                    data={entity}
                    menuProps={{
                      stopPropagation: true,
                      minimalButtons: true,
                      outOfEllipsis: ['view', 'edit'],
                      permissions: schema?.permissions,
                      viewHref,
                      printHref:
                        schema?.id && hasEntityId
                          ? getEntityPrintUrl(schema, String(entityId))
                          : undefined,
                      bookmarkHref,
                      bookmarkKey,
                      bookmarkLabel,
                      bookmarkMetadata,
                      ...graphAnalysisMenuProps,
                      onTimesheetAnalysis:
                        schema?.allowDataTimesheet === true && onOpenTimesheetAnalysis
                          ? () => onOpenTimesheetAnalysis(entity, title)
                          : undefined,
                      ...whiteboardsMenuProps,
                      actionLoading: {
                        edit:
                          Boolean(isEditLoading?.[String(entity?.id)]) ||
                          Boolean(entity?.id != null && isEditLoading?.[entity.id]),
                      },
                      // Eye: prefer onViewDetail; else viewHref SPA/native link; never fall back
                      // to onView when a href exists (onView is reserved for card click / drill).
                      onView: onViewDetail
                        ? () => safeInvoke(onViewDetail)
                        : viewHref
                          ? undefined
                          : onView
                            ? () => safeInvoke(onView)
                            : undefined,
                      onAddChild:
                        canCreate && onAddChild
                          ? () => onAddChild(entity)
                          : undefined,
                      onAddChildWithAi:
                        canCreate &&
                        onAddChildWithAi &&
                        schema?.allowHierarchicalParent &&
                        schema?.allowFillWithAi === true
                          ? () => onAddChildWithAi(entity)
                          : undefined,
                      onEdit:
                        canMutateRecord && canUpdate && onEdit
                          ? () => {
                              if (
                                isEditLoading?.[String(entity?.id)] ||
                                (entity?.id != null && isEditLoading?.[entity.id])
                              ) {
                                return;
                              }
                              safeInvoke(onEdit);
                            }
                          : undefined,
                      onDelete:
                        canMutateRecord && canDelete && onDelete
                          ? () => safeInvoke(onDelete)
                          : undefined,
                      onChangeParent:
                        canUpdate && onChangeParent
                          ? () => safeInvoke(onChangeParent)
                          : undefined,
                      hasParent,
                      onDiscussions:
                        onDiscussions && schema?.id && entity?.id
                          ? () => safeInvoke(onDiscussions)
                          : undefined,
                      onAuditTrail:
                        onAuditTrail && schema?.id && entity?.id
                          ? () => safeInvoke(onAuditTrail)
                          : undefined,
                      discussionCount:
                        entity?.engagementCounts
                          ? getDiscussionCount(entity.engagementCounts)
                          : undefined,
                    }}
                  />
                </div>
              </div>
            </div>

            {/* Meta row: [badges][subtitle]……[due date][assigned to] */}
            {(isIncomplete ||
              hasStatusOrType ||
              Boolean(subtitle) ||
              (hasDuedateField && duedateField) ||
              (hasPersonField && personField)) ? (
              <div className="flex w-full min-w-0 flex-wrap items-center justify-between gap-x-2 gap-y-1">
                <div
                  className="flex min-w-0 flex-1 flex-wrap items-center gap-1.5"
                  data-stop-card-click="true"
                  onClick={(e) => e.stopPropagation()}
                  onMouseDown={(e) => e.stopPropagation()}
                >
                  {isIncomplete ? (
                    <Badge variant="warning" className="flex h-5 items-center gap-0.5 px-1.5 py-0 text-[10px]">
                      <IconRenderer iconName="AlertTriangle" className="h-2.5 w-2.5" />
                      <span>Incomplete</span>
                    </Badge>
                  ) : null}
                  {hasStatusOrType ? (
                    <>
                      {hasStatusField && statusFieldWithOptions && statusValue ? (
                        <div className="shrink-0 scale-90 origin-start">
                          {formatFieldValue(
                            statusFieldWithOptions,
                            statusValue,
                            entity,
                            true,
                            highlightQuery,
                            schema,
                          )}
                        </div>
                      ) : null}
                      {hasEntityCategoryField && normalizedEntityCategoryMetadata.label ? (
                        <Badge
                          variant={getValidBadgeVariant(normalizedEntityCategoryMetadata.color)}
                          className="h-5 gap-0.5 px-1.5 py-0 text-[10px] leading-none"
                        >
                          {normalizedEntityCategoryMetadata.icon ? (
                            <IconRenderer
                              iconName={normalizedEntityCategoryMetadata.icon}
                              className="h-2.5 w-2.5"
                            />
                          ) : null}
                          <span>{normalizedEntityCategoryMetadata.label}</span>
                        </Badge>
                      ) : null}
                      {hasEntityTypeField && normalizedEntityTypeMetadata.label ? (
                        <Badge
                          variant={getValidBadgeVariant(normalizedEntityTypeMetadata.color)}
                          className="h-5 gap-0.5 px-1.5 py-0 text-[10px] leading-none"
                        >
                          {normalizedEntityTypeMetadata.icon ? (
                            <IconRenderer
                              iconName={normalizedEntityTypeMetadata.icon}
                              className="h-2.5 w-2.5"
                            />
                          ) : null}
                          <span>{normalizedEntityTypeMetadata.label}</span>
                        </Badge>
                      ) : null}
                    </>
                  ) : null}
                  {subtitle ? (
                    <span
                      dir="auto"
                      className="min-w-0 max-w-full truncate text-start text-[11px] leading-4 text-slate-500 dark:text-slate-400"
                    >
                      {renderHighlightedText(String(subtitle), highlightQuery)}
                    </span>
                  ) : null}
                </div>
                <div
                  className="ms-auto flex shrink-0 flex-wrap items-center justify-end gap-1.5"
                  data-stop-card-click="true"
                  onClick={(e) => e.stopPropagation()}
                  onMouseDown={(e) => e.stopPropagation()}
                >
                  {hasDuedateField && duedateField ? (
                    <div className="shrink-0">
                      {schema?.id === 'task-inbox'
                        ? renderDueDateTableCell(
                            typeof duedateField === 'string'
                              ? normalizeDueDateForDisplay(duedateField)
                              : duedateField,
                            {
                              lang: language,
                              includeTime: false,
                              completedAt: taskDueDateCompletedAt,
                              labelFormatter: createProcessFlowDueDateLabelFormatter((key) =>
                                getT(key, language, defaultLang),
                              ),
                            },
                          )
                        : (
                          <Countdown
                            expireDate={
                              typeof duedateField === 'string'
                                ? normalizeDueDateForDisplay(duedateField)
                                : duedateField
                            }
                            includeTime={!isDueDateOnlyInput(duedateField)}
                            size="sm"
                            showIcon={true}
                            density="minimal"
                            fieldLabel={duedateFieldLabel}
                          />
                        )}
                    </div>
                  ) : null}
                  {hasPersonField && personField ? (
                    <div className="flex min-w-0 max-w-[10rem] items-center gap-1.5 sm:max-w-44">
                      <AvatarUser
                        user={personField}
                        avatarType="user"
                        size="sm"
                        showDialog={true}
                        className="shrink-0"
                      />
                      <span className="min-w-0 truncate text-[11px] text-slate-600 dark:text-slate-400">
                        {personField.label}
                      </span>
                    </div>
                  ) : null}
                </div>
              </div>
            ) : null}

            {/* Description on its own line */}
            {description ? (
              <div
                dir="auto"
                className="w-full min-w-0 text-start text-[11px] leading-4 text-slate-600 dark:text-slate-300 line-clamp-2"
                title={String(description)}
              >
                {renderHighlightedText(String(description), highlightQuery)}
              </div>
            ) : null}

            {Array.isArray(entity?.[RELATION_CALCULATION_SUMMARIES_KEY]) &&
              (entity[RELATION_CALCULATION_SUMMARIES_KEY] as unknown[]).length > 0 && (
                <div className="w-full min-w-0" data-stop-card-click="true">
                  <RelationCalculationsSummary
                    summaries={entity[RELATION_CALCULATION_SUMMARIES_KEY]}
                    language={language ?? 'en'}
                    defaultLang={getDefaultLanguage()}
                    targetSchemasById={relationTargetSchemasById}
                    compact
                    wrapDirection="row"
                    aggregationInTitle
                  />
                </div>
              )}

          </div>
        </Card>
        </CardMotionRoot>
      </div>

      {/* Instant branch mount/unmount — height/layout motion jumps page scroll on toggle.
          Hide children while a level fetch is in flight so partial/stale rows are not shown. */}
      {!flatLeaf && isExpanded && !isLevelLoading && node.children.length > 0 ? (
        <div data-hierarchy-branch="" className="min-w-0">
          {node.children.map((child, idx) => {
            const childIsLast = idx === node.children.length - 1;
            // Include root-level continuation so first-level spines stay continuous
            // through expanded nested rows.
            const childAncestorContinues = [
              ...ancestorContinues,
              !isLastSibling,
            ];
            const childAncestorLabels = [
              ...ancestorLabels,
              parentLabel ?? title,
            ];
            return (
              <HierarchyNodeCard
                key={child.id}
                node={child}
                depth={depth + 1}
                isExpanded={expandedIds.has(child.id)}
                onToggle={onToggle}
                onAddChild={onAddChild}
                onAddChildWithAi={onAddChildWithAi}
                onEdit={onEdit}
                onDelete={onDelete}
                onChangeParent={onChangeParent}
                onView={onView}
                onViewDetail={onViewDetail}
                resolveViewHref={resolveViewHref}
                onDiscussions={onDiscussions}
                onAuditTrail={onAuditTrail}
                onOpenGraphAnalysis={onOpenGraphAnalysis}
                onOpenTimesheetAnalysis={onOpenTimesheetAnalysis}
                onOpenWhiteboards={onOpenWhiteboards}
                highlightQuery={highlightQuery}
                index={index + idx + 1}
                schema={schema}
                expandedIds={expandedIds}
                showUserDetails={showUserDetails}
                relationTargetSchemasById={relationTargetSchemasById}
                highlightEntityId={highlightEntityId}
                lazyHierarchy={lazyHierarchy}
                isEditLoading={isEditLoading}
                onToggleSubtree={onToggleSubtree}
                isSubtreeDeepExpanded={isSubtreeDeepExpandedFn}
                draftModeActions={draftModeActions}
                entityTypeOptions={entityTypeOptions}
                entityCategoryOptions={entityCategoryOptions}
                resolveHasChildren={resolveHasChildren}
                resolveExpectedChildCount={resolveExpectedChildCount}
                onExpandMissingChildren={onExpandMissingChildren}
                isExpandingChildren={isExpandingChildren}
                reduceMotion={reduceMotion}
                isLastSibling={childIsLast}
                ancestorContinues={childAncestorContinues}
                ancestorLabels={childAncestorLabels}
                parentLabel={title}
                onBeforeExpandCollapse={onBeforeExpandCollapse}
              />
            );
          })}
        </div>
      ) : null}
    </div>
  );
};

const HIERARCHY_SKELETON_DEPTHS = [0, 1, 1, 2, 0, 1, 0] as const;
const HIERARCHY_SKELETON_TITLE_WIDTHS = [
  'w-[11rem]',
  'w-[9rem]',
  'w-[13rem]',
  'w-[8rem]',
  'w-[12rem]',
  'w-[10rem]',
  'w-[9.5rem]',
] as const;

function HierarchySkeletonRow({
  depth,
  titleWidthClass,
}: {
  depth: number;
  titleWidthClass: string;
}) {
  return (
    <Card
      className={cn(
        'w-full min-w-0',
        getDynamicCardSurfaceShellClassName({ interactive: false }),
      )}
    >
      <CardContent
        className="flex items-center gap-2.5 px-2.5 py-2.5 sm:px-3 sm:py-3"
        style={{
          paddingInlineStart:
            depth > 0 ? `calc(0.625rem + ${depth * HIERARCHY_INDENT_PX}px)` : undefined,
        }}
      >
        <Skeleton className="h-7 w-7 shrink-0 rounded-full" />
        <Skeleton className="h-7 w-7 shrink-0 rounded-full" />
        <div className="min-w-0 flex-1 space-y-1.5">
          <Skeleton className={cn('h-4 max-w-full rounded-full', titleWidthClass)} />
          <Skeleton className="h-3 w-24 max-w-[40%] rounded-full" />
        </div>
        <div className="flex shrink-0 items-center gap-1">
          <Skeleton className="h-7 w-7 rounded-full" />
          <Skeleton className="h-7 w-7 rounded-full" />
          <Skeleton className="hidden h-7 w-7 rounded-full sm:block" />
        </div>
      </CardContent>
    </Card>
  );
}

export const HierarchyView: React.FC<HierarchyViewProps> = ({
  schema,
  items,
  searchTerm,
  onAddChild,
  onAddChildWithAi,
  onEdit,
  onDelete,
  onChangeParent,
  onView,
  onViewDetail,
  resolveViewHref,
  onDiscussions,
  onAuditTrail,
  expandAllTrigger,
  collapseAllTrigger,
  isLoading = false,
  showUserDetails = false,
  relationTargetSchemasById,
  highlightEntityId,
  focusEntityId,
  resolveHasChildren,
  resolveExpectedChildCount,
  onExpandMissingChildren,
  isExpandingChildren,
  lazyHierarchy,
  onExpandAllForest,
  isEditLoading,
  draftModeActions = false,
}) => {
  const [localExpandedIds, setLocalExpandedIds] = useState<Set<string>>(new Set());
  const expandedIds = lazyHierarchy?.expandedIds ?? localExpandedIds;
  const setExpandedIds = lazyHierarchy?.setExpandedIds ?? setLocalExpandedIds;
  const hierarchyScrollRef = useRef<HTMLDivElement | null>(null);
  /**
   * Capture before expand/collapse so layout/virtualizer size changes do not jump scroll.
   * App shell scrolls `[data-scroll-container=main-content]`, not `window` — restoring
   * only windowY left the main pane jumping to the top.
   * Prefer anchoring the toggled node’s viewport Y so content growth above/below cannot
   * yank the page to the top after async loads / virtualizer measure.
   */
  const pendingScrollRestoreRef = useRef<{
    windowX: number;
    windowY: number;
    localTop: number | null;
    mainTop: number | null;
    anchorNodeId: string | null;
    /** Node top relative to the viewport at capture time. */
    anchorViewportTop: number | null;
  } | null>(null);
  /** Bumps on each capture so stale settle timers do not clear a newer snapshot. */
  const scrollRestoreGenerationRef = useRef(0);
  const hierarchyRootRef = useRef<HTMLDivElement | null>(null);

  const resolveMainScrollEl = useCallback((): HTMLElement | null => {
    if (typeof document === 'undefined') return null;
    return document.querySelector<HTMLElement>(
      "[data-scroll-container='main-content']",
    );
  }, []);

  const findHierarchyNodeEl = useCallback((nodeId: string): HTMLElement | null => {
    if (typeof document === 'undefined') return null;
    const root = hierarchyRootRef.current;
    const scope: ParentNode = root ?? document;
    const escaped =
      typeof CSS !== 'undefined' && typeof CSS.escape === 'function'
        ? CSS.escape(nodeId)
        : nodeId.replace(/\\/g, '\\\\').replace(/"/g, '\\"');
    return scope.querySelector<HTMLElement>(`[data-hierarchy-node-id="${escaped}"]`);
  }, []);

  const captureScrollForExpandCollapse = useCallback(
    (nodeId?: string) => {
      scrollRestoreGenerationRef.current += 1;
      const anchorId = nodeId ? String(nodeId) : null;
      const anchorEl = anchorId ? findHierarchyNodeEl(anchorId) : null;
      pendingScrollRestoreRef.current = {
        windowX: window.scrollX,
        windowY: window.scrollY,
        localTop: hierarchyScrollRef.current?.scrollTop ?? null,
        mainTop: resolveMainScrollEl()?.scrollTop ?? null,
        anchorNodeId: anchorId,
        anchorViewportTop: anchorEl ? anchorEl.getBoundingClientRect().top : null,
      };
    },
    [findHierarchyNodeEl, resolveMainScrollEl],
  );

  const restoreCapturedScroll = useCallback(
    (clear = false) => {
      const pending = pendingScrollRestoreRef.current;
      if (!pending) return;
      const scrollEl = hierarchyScrollRef.current;
      if (scrollEl != null && pending.localTop != null) {
        scrollEl.scrollTop = pending.localTop;
      }
      const mainEl = resolveMainScrollEl();
      if (mainEl != null && pending.mainTop != null) {
        mainEl.scrollTop = pending.mainTop;
      }
      window.scrollTo(pending.windowX, pending.windowY);

      // Re-pin the toggled row after layout so expand/collapse does not drift or jump to top.
      if (
        pending.anchorNodeId &&
        pending.anchorViewportTop != null &&
        Number.isFinite(pending.anchorViewportTop)
      ) {
        const anchorEl = findHierarchyNodeEl(pending.anchorNodeId);
        if (anchorEl) {
          const delta = anchorEl.getBoundingClientRect().top - pending.anchorViewportTop;
          if (Math.abs(delta) > 0.5) {
            // Adjust only the scroller that owns the node — never both (would overshoot).
            if (scrollEl != null && scrollEl.contains(anchorEl)) {
              scrollEl.scrollTop += delta;
            } else if (mainEl != null) {
              mainEl.scrollTop += delta;
            } else {
              window.scrollBy(0, delta);
            }
          }
        }
      }
      if (clear) pendingScrollRestoreRef.current = null;
    },
    [findHierarchyNodeEl, resolveMainScrollEl],
  );

  const [graphAnalysisSeed, setGraphAnalysisSeed] = useState<{
    schemaId: string;
    instanceId: string;
    title?: string;
  } | null>(null);
  const [timesheetAnalysisSeed, setTimesheetAnalysisSeed] = useState<{
    schemaId: string;
    instanceId: string;
    title?: string;
  } | null>(null);
  const [whiteboardsSeed, setWhiteboardsSeed] = useState<{
    schemaId: string;
    instanceId: string;
    title?: string;
  } | null>(null);
  const language = useLanguageStore((s) => s.language);
  const defaultLang = getDefaultLanguage();
  const { entityTypeOptions, entityCategoryOptions } = useSystemGroupBadgeOptions(schema);
  const labelHierarchyView = getT(TRANSLATION_KEYS.LABEL_HIERARCHY_VIEW, language ?? undefined, defaultLang);
  const labelLoading = getT(TRANSLATION_KEYS.PAGINATION_LOADING, language ?? undefined, defaultLang);
  const labelItems = getT(TRANSLATION_KEYS.PAGINATION_ITEMS, language ?? undefined, defaultLang);

  const { roots: builtRoots, nodeMap: builtNodeMap } = useMemo(
    () => buildHierarchyTree(items || []),
    [items],
  );
  const roots = lazyHierarchy?.roots ?? builtRoots;
  const nodeMap = lazyHierarchy?.nodeMap ?? builtNodeMap;

  const normalizedSearch = (searchTerm || '').trim().toLowerCase();

  const matchedIds = useMemo(() => {
    if (!normalizedSearch) return new Set<string>();
    const matches = new Set<string>();

    for (const node of nodeMap.values()) {
      const data = node.entity;
      const candidateFields = [
        getValueByRole(schema as any, data, 'title'),
        getConcatenatedValueByRole(schema as any, data, 'subtitle', ' | '),
        getSingleValueByRole(schema as any, data, 'code'),
        data.name,
        data.title,
        data.email,
        data.description,
        data.code,
      ];

      if (
        candidateFields.some(
          (val) => typeof val === 'string' && val.toLowerCase().includes(normalizedSearch)
        ) ||
        candidateFields.some(
          (val) => typeof val === 'number' && String(val).toLowerCase().includes(normalizedSearch)
        )
      ) {
        matches.add(node.id);
      }
    }

    return matches;
  }, [normalizedSearch, nodeMap, schema]);

  // Keep useMemo pure: expand ancestor chains in an effect.
  React.useEffect(() => {
    if (!normalizedSearch || matchedIds.size === 0) return;
    const nextExpanded = new Set<string>();
    matchedIds.forEach((id) => {
      const ancestors = getAncestorIds(nodeMap, id);
      ancestors.forEach((ancestorId) => nextExpanded.add(ancestorId));
    });
    setExpandedIds((prev) => {
      const merged = new Set(prev);
      nextExpanded.forEach((id) => merged.add(id));
      return merged;
    });
  }, [normalizedSearch, matchedIds, nodeMap]);

  // Focus path: expand parents above the selected node; keep it collapsed (children hidden).
  React.useEffect(() => {
    const focusId = typeof focusEntityId === 'string' ? focusEntityId.trim() : '';
    if (!focusId || !nodeMap.has(focusId)) return;
    const ancestors = getAncestorIds(nodeMap, focusId);
    setExpandedIds(new Set(ancestors));
  }, [focusEntityId, nodeMap, setExpandedIds]);

  const handleToggle = useCallback((id: string) => {
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  }, [setExpandedIds]);

  const isSubtreeDeepExpanded = useCallback(
    (node: HierarchyNode) => {
      const ids = collectExpandableDescendantIds(node);
      if (ids.length === 0) return false;
      return ids.every((id) => expandedIds.has(id));
    },
    [expandedIds],
  );

  const handleToggleSubtree = useCallback(
    (node: HierarchyNode) => {
      const ids = collectExpandableDescendantIds(node);
      if (ids.length === 0) return;
      setExpandedIds((prev) => {
        const allExpanded = ids.every((id) => prev.has(id));
        const next = new Set(prev);
        if (allExpanded) {
          ids.forEach((id) => next.delete(id));
        } else {
          ids.forEach((id) => next.add(id));
        }
        return next;
      });
    },
    [setExpandedIds],
  );

  const handleOpenGraphAnalysis = useCallback(
    (entity: { id?: string | number }, title: string) => {
      if (!schema?.id || entity?.id == null) return;
      setGraphAnalysisSeed({
        schemaId: schema.id,
        instanceId: String(entity.id),
        title,
      });
    },
    [schema?.id],
  );

  const handleOpenTimesheetAnalysis = useCallback(
    (entity: { id?: string | number }, title: string) => {
      if (!schema?.id || entity?.id == null || schema.allowDataTimesheet !== true) return;
      setTimesheetAnalysisSeed({
        schemaId: schema.id,
        instanceId: String(entity.id),
        title,
      });
    },
    [schema?.allowDataTimesheet, schema?.id],
  );

  const handleOpenWhiteboards = useCallback(
    (entity: { id?: string | number }, title: string) => {
      if (!schema?.id || entity?.id == null) return;
      setWhiteboardsSeed({
        schemaId: schema.id,
        instanceId: String(entity.id),
        title,
      });
    },
    [schema?.id],
  );

  const handleExpandAll = async () => {
    captureScrollForExpandCollapse();
    try {
      if (onExpandAllForest) {
        await onExpandAllForest();
        return;
      }
      const allIds = new Set<string>();
      nodeMap.forEach((node) => {
        if (node.children.length > 0) {
          allIds.add(node.id);
        }
      });
      setExpandedIds(allIds);
    } finally {
      // Async forest loads finish after the first paint cycle — pin scroll again.
      restoreCapturedScroll(false);
      requestAnimationFrame(() => restoreCapturedScroll(false));
    }
  };

  const handleCollapseAll = () => {
    captureScrollForExpandCollapse();
    if (lazyHierarchy) {
      lazyHierarchy.collapseAll();
      return;
    }
    setExpandedIds(new Set());
  };

  const prevExpandTriggerRef = React.useRef(expandAllTrigger);
  const prevCollapseTriggerRef = React.useRef(collapseAllTrigger);

  // External triggers from parent (e.g., toolbar buttons) — skip initial value 0 on mount
  React.useEffect(() => {
    if (expandAllTrigger === undefined) return;
    if (
      expandAllTrigger > 0 &&
      expandAllTrigger !== prevExpandTriggerRef.current
    ) {
      void handleExpandAll();
    }
    prevExpandTriggerRef.current = expandAllTrigger;
  }, [expandAllTrigger]);

  React.useEffect(() => {
    if (collapseAllTrigger === undefined) return;
    if (
      collapseAllTrigger > 0 &&
      collapseAllTrigger !== prevCollapseTriggerRef.current
    ) {
      handleCollapseAll();
    }
    prevCollapseTriggerRef.current = collapseAllTrigger;
  }, [collapseAllTrigger]);

  const effectiveRoots = useMemo(() => {
    if (!normalizedSearch || matchedIds.size === 0) return roots;

    // When searching, filter to only show nodes that match or are ancestors of matches
    return filterHierarchyTree(roots, matchedIds);
  }, [roots, normalizedSearch, matchedIds]);

  const flatVisibleRows = useMemo(
    () =>
      flattenVisibleHierarchy(effectiveRoots, expandedIds, (node) =>
        resolveHierarchyNodeLabel(schema, node, language, defaultLang),
      ),
    [effectiveRoots, expandedIds, schema, language, defaultLang],
  );
  const shouldVirtualizeHierarchy = flatVisibleRows.length > HIERARCHY_VIRTUALIZE_THRESHOLD;

  const lazyHierarchyLoading = Boolean(lazyHierarchy?.isLoading);

  // Re-apply while pending whenever the tree size changes (incl. lazy child loads).
  // Do not clear here — clearing on length alone dropped the snapshot before expand
  // finished and left the main scroller free to jump to top.
  React.useLayoutEffect(() => {
    restoreCapturedScroll(false);
  }, [expandedIds, flatVisibleRows.length, lazyHierarchyLoading, restoreCapturedScroll]);

  // Keep restoring across async expand / virtualizer measure / height changes.
  // Clear only after a quiet window once loading has settled — 220ms was too short
  // and left expand/collapse free to yank the main pane to the top.
  React.useEffect(() => {
    if (!pendingScrollRestoreRef.current) return;
    const generation = scrollRestoreGenerationRef.current;
    let cancelled = false;
    let raf2 = 0;
    let settleTimer = 0;
    const raf1 = requestAnimationFrame(() => {
      if (cancelled) return;
      restoreCapturedScroll(false);
      raf2 = requestAnimationFrame(() => {
        if (cancelled) return;
        restoreCapturedScroll(false);
      });
    });

    const scheduleSettle = () => {
      window.clearTimeout(settleTimer);
      settleTimer = window.setTimeout(() => {
        if (cancelled) return;
        if (scrollRestoreGenerationRef.current !== generation) return;
        if (lazyHierarchyLoading) {
          scheduleSettle();
          return;
        }
        restoreCapturedScroll(true);
      }, 480);
    };
    scheduleSettle();

    const root = hierarchyRootRef.current;
    const resizeObserver =
      typeof ResizeObserver !== 'undefined' && root
        ? new ResizeObserver(() => {
            if (cancelled) return;
            if (scrollRestoreGenerationRef.current !== generation) return;
            if (!pendingScrollRestoreRef.current) return;
            restoreCapturedScroll(false);
            scheduleSettle();
          })
        : null;
    if (resizeObserver && root) {
      resizeObserver.observe(root);
    }

    return () => {
      cancelled = true;
      cancelAnimationFrame(raf1);
      cancelAnimationFrame(raf2);
      window.clearTimeout(settleTimer);
      resizeObserver?.disconnect();
    };
  }, [expandedIds, flatVisibleRows.length, lazyHierarchyLoading, restoreCapturedScroll]);

  const hierarchyVirtualizer = useVirtualizer({
    count: shouldVirtualizeHierarchy ? flatVisibleRows.length : 0,
    getScrollElement: () => hierarchyScrollRef.current,
    estimateSize: () => HIERARCHY_ESTIMATED_ROW_PX + HIERARCHY_ROW_GAP_PX,
    getItemKey: (index) => flatVisibleRows[index]?.node.id ?? index,
    overscan: 6,
    enabled: shouldVirtualizeHierarchy,
  });

  const renderHierarchyCard = (
    node: HierarchyNode,
    depth: number,
    index: number,
    options?: {
      flatLeaf?: boolean;
      reduceMotion?: boolean;
      isLastSibling?: boolean;
      ancestorContinues?: boolean[];
      ancestorLabels?: string[];
      parentLabel?: string | null;
    },
  ) => (
    <HierarchyNodeCard
      key={node.id}
      node={node}
      depth={depth}
      isExpanded={expandedIds.has(node.id)}
      onToggle={lazyHierarchy ? () => {} : handleToggle}
      onAddChild={onAddChild}
      onAddChildWithAi={onAddChildWithAi}
      onEdit={onEdit}
      onDelete={onDelete}
      onChangeParent={onChangeParent}
      onView={onView}
      onViewDetail={onViewDetail}
      resolveViewHref={resolveViewHref}
      onDiscussions={onDiscussions}
      onAuditTrail={onAuditTrail}
      onOpenGraphAnalysis={handleOpenGraphAnalysis}
      onOpenTimesheetAnalysis={handleOpenTimesheetAnalysis}
      onOpenWhiteboards={handleOpenWhiteboards}
      highlightQuery={normalizedSearch}
      index={index}
      schema={schema}
      expandedIds={expandedIds}
      showUserDetails={showUserDetails}
      relationTargetSchemasById={relationTargetSchemasById}
      highlightEntityId={highlightEntityId}
      lazyHierarchy={lazyHierarchy}
      isEditLoading={isEditLoading}
      entityTypeOptions={entityTypeOptions}
      entityCategoryOptions={entityCategoryOptions}
      resolveHasChildren={resolveHasChildren}
      resolveExpectedChildCount={resolveExpectedChildCount}
      onExpandMissingChildren={onExpandMissingChildren}
      isExpandingChildren={isExpandingChildren}
      onToggleSubtree={lazyHierarchy ? undefined : handleToggleSubtree}
      isSubtreeDeepExpanded={lazyHierarchy ? undefined : isSubtreeDeepExpanded}
      draftModeActions={draftModeActions}
      flatLeaf={options?.flatLeaf}
      reduceMotion={options?.reduceMotion ?? shouldVirtualizeHierarchy}
      isLastSibling={options?.isLastSibling}
      ancestorContinues={options?.ancestorContinues}
      ancestorLabels={options?.ancestorLabels}
      parentLabel={options?.parentLabel}
      onBeforeExpandCollapse={captureScrollForExpandCollapse}
    />
  );

  return (
    <TooltipProvider delayDuration={120}>
    <div
      ref={hierarchyRootRef}
      className="w-full min-w-0 space-y-2 [overflow-anchor:none]"
    >
      <div className="no-print flex items-center justify-between gap-2 flex-wrap">
        <div className="text-[11px] text-slate-500 dark:text-slate-400">
          {labelHierarchyView} •{' '}
          {isLoading || lazyHierarchy?.isLoading
            ? labelLoading
            : `${lazyHierarchy?.items?.length ?? items?.length ?? 0} ${labelItems}`}
        </div>
        <HierarchyExpandCollapseControls
          onExpandAll={() => void handleExpandAll()}
          onCollapseAll={handleCollapseAll}
          size="icon"
          variant="outline"
          className="shrink-0 [&_button]:h-7 [&_button]:min-h-7 [&_button]:max-h-7 [&_button]:w-7 [&_button]:min-w-7 [&_button]:max-w-7"
        />
      </div>

      <div className="[overflow-anchor:none]">
        {/* Only skeleton when there is nothing to keep on screen — swapping an
            existing tree for skeletons on expand-all jumps the page to the top. */}
        {(isLoading || lazyHierarchyLoading) && effectiveRoots.length === 0 ? (
          <div
            className="flex w-full min-w-0 flex-col"
            style={{ gap: HIERARCHY_ROW_GAP_PX }}
            role="status"
            aria-live="polite"
            aria-busy="true"
          >
            {HIERARCHY_SKELETON_DEPTHS.map((depth, index) => (
              <HierarchySkeletonRow
                key={`hierarchy-skeleton-${index}`}
                depth={depth}
                titleWidthClass={HIERARCHY_SKELETON_TITLE_WIDTHS[index]!}
              />
            ))}
          </div>
        ) : shouldVirtualizeHierarchy ? (
          <div
            ref={hierarchyScrollRef}
            className="max-h-[min(70vh,720px)] min-w-0 overflow-auto [overflow-anchor:none]"
            data-hierarchy-scroll=""
          >
            <div
              className="relative w-full"
              style={{ height: hierarchyVirtualizer.getTotalSize() }}
            >
              {hierarchyVirtualizer.getVirtualItems().map((virtualRow) => {
                const row = flatVisibleRows[virtualRow.index];
                if (!row) return null;
                return (
                  <div
                    key={virtualRow.key}
                    data-index={virtualRow.index}
                    ref={hierarchyVirtualizer.measureElement}
                    className="absolute left-0 top-0 w-full"
                    style={{ transform: `translateY(${virtualRow.start}px)` }}
                  >
                    {renderHierarchyCard(row.node, row.depth, virtualRow.index, {
                      flatLeaf: true,
                      reduceMotion: true,
                      isLastSibling: row.isLastSibling,
                      ancestorContinues: row.ancestorContinues,
                      ancestorLabels: row.ancestorLabels,
                      parentLabel: row.parentLabel,
                    })}
                  </div>
                );
              })}
            </div>
          </div>
        ) : (
          effectiveRoots.map((root, index) =>
            renderHierarchyCard(root, 0, index, {
              isLastSibling: index === effectiveRoots.length - 1,
              ancestorContinues: [],
              ancestorLabels: [],
              parentLabel: null,
            }),
          )
        )}
      </div>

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

      {schema?.id && timesheetAnalysisSeed ? (
        <TimesheetAnalysisDialog
          open
          onOpenChange={(open) => {
            if (!open) setTimesheetAnalysisSeed(null);
          }}
          parentSchemaId={timesheetAnalysisSeed.schemaId}
          parentInstanceId={timesheetAnalysisSeed.instanceId}
          title={timesheetAnalysisSeed.title}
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
    </div>
    </TooltipProvider>
  );
};

HierarchyView.displayName = 'HierarchyView';


