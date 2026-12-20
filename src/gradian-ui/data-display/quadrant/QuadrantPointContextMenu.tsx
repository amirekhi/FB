'use client';

import { useEffect } from 'react';
import { createPortal } from 'react-dom';
import type { FormSchema } from '@/gradian-ui/schema-manager/types/form-schema';
import { EntityRowActionsCell } from '@/gradian-ui/data-display/components/EntityRowActionsCell';
import { buildEntityRowMenuProps } from '@/gradian-ui/data-display/utils/build-entity-row-menu-props';
import {
  useEntityGraphAnalysisMenuProps,
  type EntityGraphAnalysisMenuProps,
} from '@/gradian-ui/data-display/graph-navigator';

export type QuadrantPointContextMenuState = {
  x: number;
  y: number;
  entity: Record<string, unknown>;
};

export type QuadrantPointContextMenuProps = {
  menu: QuadrantPointContextMenuState;
  schema: FormSchema;
  onClose: () => void;
  onView?: (entity: Record<string, unknown>) => void;
  onEdit?: (entity: Record<string, unknown>) => void;
  onEditAdmin?: (entity: Record<string, unknown>) => void;
  onDelete?: (entity: Record<string, unknown>) => void;
  onDiscussions?: (entity: Record<string, unknown>) => void;
  onAuditTrail?: (entity: Record<string, unknown>) => void;
  onOpenGraphAnalysis?: (entity: Record<string, unknown>) => void;
  onOpenWhiteboards?: (entity: Record<string, unknown>) => void;
  graphAnalysis?: EntityGraphAnalysisMenuProps;
  currentUserId?: string | null;
  bypassCreatorOwnership?: boolean;
};

/**
 * Right-click / long-press host for the shared HierarchyActionsMenu
 * (all actions in the ellipsis, including View and Edit).
 */
export function QuadrantPointContextMenu({
  menu,
  schema,
  onClose,
  onView,
  onEdit,
  onEditAdmin,
  onDelete,
  onDiscussions,
  onAuditTrail,
  onOpenGraphAnalysis,
  onOpenWhiteboards,
  graphAnalysis: graphAnalysisProp,
  currentUserId,
  bypassCreatorOwnership,
}: QuadrantPointContextMenuProps) {
  const entity = menu.entity;
  const graphAnalysisFromHook = useEntityGraphAnalysisMenuProps(
    schema?.id,
    entity?.id as string | number | null | undefined,
    onOpenGraphAnalysis ? () => onOpenGraphAnalysis(entity) : undefined,
  );
  const graphAnalysis = graphAnalysisProp ?? graphAnalysisFromHook;

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  if (typeof document === 'undefined') return null;

  const menuProps = buildEntityRowMenuProps(schema, entity, {
    // Put View / Edit / etc. inside the ellipsis — no separate icon buttons.
    outOfEllipsis: [],
    stopPropagation: true,
    currentUserId,
    bypassCreatorOwnership,
    onView: onView ? () => onView(entity) : undefined,
    onEdit: onEdit ? () => onEdit(entity) : undefined,
    onEditAdmin: onEditAdmin ? () => onEditAdmin(entity) : undefined,
    onDelete: onDelete ? () => onDelete(entity) : undefined,
    onDiscussions: onDiscussions ? () => onDiscussions(entity) : undefined,
    onAuditTrail: onAuditTrail ? () => onAuditTrail(entity) : undefined,
    onWhiteboards: onOpenWhiteboards ? () => onOpenWhiteboards(entity) : undefined,
    graphAnalysis,
  });

  return createPortal(
    <div
      className="pointer-events-auto fixed z-[10070] h-0 w-0"
      style={{ left: menu.x, top: menu.y }}
      data-quadrant-point-context-menu
      onPointerDown={(event) => event.stopPropagation()}
      onContextMenu={(event) => event.preventDefault()}
    >
      <EntityRowActionsCell
        schema={schema}
        data={entity}
        includeSurfaceQuickActions={false}
        menuProps={{
          ...menuProps,
          ellipsisOpen: true,
          hideEllipsisTrigger: true,
          onEllipsisOpenChange: (open) => {
            if (!open) onClose();
          },
        }}
      />
    </div>,
    document.body,
  );
}

QuadrantPointContextMenu.displayName = 'QuadrantPointContextMenu';
