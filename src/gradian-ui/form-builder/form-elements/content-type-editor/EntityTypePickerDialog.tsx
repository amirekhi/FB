import React from 'react';
import { PopupPicker } from '@/gradian-ui/form-builder/form-elements/components/PopupPicker';
import type { SchemaContentType } from '@/gradian-ui/schema-manager/types/form-schema';
import { buildReferenceFilterUrl } from '@/gradian-ui/form-builder/utils/reference-filter-builder';
import { buildDefaultAllRelationsColumnMap } from '@/gradian-ui/shared/utils/column-mapper';

type Props = {
  mode?: 'contentType' | 'graphEdgeInsert';
  openForContentTypeId: string | null;
  isOpen?: boolean;
  readonly: boolean;
  list: SchemaContentType[];
  entityTypeGroupId: string | null;
  hasEntityTypeGroup: boolean;
  onClose: () => void;
  onSave: (contentTypeId: string, selections: Array<Record<string, unknown>>) => void;
  onSelectSingle?: (selection: Record<string, unknown>) => void;
  title?: string;
  description?: string;
  contentClassName?: string;
};

export function EntityTypePickerDialog({
  mode = 'contentType',
  openForContentTypeId,
  isOpen,
  readonly,
  list,
  entityTypeGroupId,
  hasEntityTypeGroup,
  onClose,
  onSave,
  onSelectSingle,
  title,
  description,
  contentClassName,
}: Props) {
  if (!hasEntityTypeGroup || !entityTypeGroupId) return null;
  const entityTypeSourceUrl = buildReferenceFilterUrl({
    referenceSchema: 'parameter-groups',
    referenceRelationTypeId: 'HAS_PARAMETER_ITEM',
    referenceEntityId: entityTypeGroupId,
    targetSchema: 'parameter-items',
    queryParams: { parameterType: 'entity-type' },
  });

  if (mode === 'graphEdgeInsert') {
    return (
      <PopupPicker
        isOpen={Boolean(isOpen)}
        onClose={onClose}
        sourceUrl={entityTypeSourceUrl}
        columnMap={buildDefaultAllRelationsColumnMap()}
        onSelect={(_selections, rawItems) => {
          if (readonly) return;
          const first = Array.isArray(rawItems) && rawItems.length > 0 ? rawItems[0] : null;
          if (first && onSelectSingle) {
            onSelectSingle(first as Record<string, unknown>);
          }
          onClose();
        }}
        title={title ?? 'Select entity type'}
        description={description ?? 'Choose an entity type to insert on this edge.'}
        allowMultiselect={false}
        contentClassName={contentClassName}
      />
    );
  }

  return (
    <PopupPicker
      isOpen={Boolean(openForContentTypeId)}
      onClose={onClose}
      sourceUrl={entityTypeSourceUrl}
      columnMap={buildDefaultAllRelationsColumnMap()}
      onSelect={(selections) => {
        if (!openForContentTypeId || readonly) return;
        onSave(openForContentTypeId, selections as Array<Record<string, unknown>>);
        onClose();
      }}
      title="Select entity types"
      description="Choose entity types for this content type."
      allowMultiselect
      excludeIds={
        openForContentTypeId
          ? list
              .filter((ct) => ct.id !== openForContentTypeId)
              .flatMap((ct) => (ct.entityTypes ?? []).map((entityType) => entityType.id))
          : []
      }
      selectedIds={
        openForContentTypeId
          ? (list.find((ct) => ct.id === openForContentTypeId)?.entityTypes ?? []).map((entityType) => entityType.id)
          : []
      }
    />
  );
}
