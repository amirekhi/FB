'use client';

import { HierarchyActionsMenu } from '@/gradian-ui/data-display/hierarchy/HierarchyActionsMenu';
import type { FormSchema } from '../types';

export type SchemaRowActionsMenuProps = {
  schema: FormSchema;
  canEdit: boolean;
  canDeactivate: boolean;
  onView: (schema: FormSchema) => void;
  onEdit: (schema: FormSchema) => void;
  onDelete: (schema: FormSchema) => void;
  /** Compact icon buttons (cards / list). */
  minimalButtons?: boolean;
};

export function SchemaRowActionsMenu({
  schema,
  canEdit,
  canDeactivate,
  onView,
  onEdit,
  onDelete,
  minimalButtons = false,
}: SchemaRowActionsMenuProps) {
  const isActionForm = schema.schemaType === 'action-form';
  const editorHref = `/builder/schemas/${schema.id}`;
  const listHref = `/page/${schema.id}`;

  return (
    <HierarchyActionsMenu
      viewHref={!isActionForm ? listHref : undefined}
      onView={!isActionForm ? () => onView(schema) : undefined}
      editHref={editorHref}
      onEdit={() => onEdit(schema)}
      editLabel={canEdit ? undefined : 'View Schema'}
      onDelete={canDeactivate ? () => onDelete(schema) : undefined}
      deleteLocked={!canDeactivate}
      deleteLockedTooltip="Schema changes require the Schema Builder feature for this tenant."
      outOfEllipsis={['view', 'edit']}
      menuOrder={['delete']}
      minimalButtons={minimalButtons}
      stopPropagation
    />
  );
}
