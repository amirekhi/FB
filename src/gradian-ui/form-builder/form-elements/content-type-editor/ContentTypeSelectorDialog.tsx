'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import type { FormSchema, SchemaContentType } from '@/gradian-ui/schema-manager/types/form-schema';
import { getDefaultLanguage, getT } from '@/gradian-ui/shared/utils/translation-utils';
import { useLanguageStore } from '@/stores/language.store';
import { TRANSLATION_KEYS } from '@/gradian-ui/shared/translations';
import { ContentTypeEditor } from './ContentTypeEditor';
import { apiRequest } from '@/gradian-ui/shared/utils/api';
import { cacheSchemaClientSide } from '@/gradian-ui/schema-manager/utils/schema-client-cache';
import { asFormBuilderSchema } from '@/gradian-ui/schema-manager/utils/schema-utils';
import { useQueryClient } from '@tanstack/react-query';
import { createIndexedDbStore } from '@/gradian-ui/shared/utils/indexdb-utils';
import { toast } from '@/components/ui/sonner';
import { fetchContentTypesForSchema } from '@/gradian-ui/form-builder/utils/content-type-business-rules-api';
import {
  hasIncompleteContentTypes,
  isContentTypeIncomplete,
} from '@/gradian-ui/form-builder/utils/content-type-completeness.util';

const schemaIndexedDbStore = createIndexedDbStore<FormSchema>({
  namespace: 'schemas',
  encryptData: true,
});

function reconstructRegExp(obj: any): any {
  if (obj && typeof obj === 'object') {
    if (obj.__regexp === true && obj.source) {
      return new RegExp(obj.source, obj.flags || '');
    }
    if (Array.isArray(obj)) {
      return obj.map((item) => reconstructRegExp(item));
    }
    const result: any = {};
    for (const key in obj) {
      if (Object.prototype.hasOwnProperty.call(obj, key)) {
        result[key] = reconstructRegExp(obj[key]);
      }
    }
    return result;
  }
  return obj;
}

export interface ContentTypeSelectorDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  schema: FormSchema;
  contentTypes: SchemaContentType[];
  selectedContentTypeId?: string | null;
  onApply: (contentTypeId: string | null) => void;
  title?: string;
  contentClassName?: string;
}

export function ContentTypeSelectorDialog({
  open,
  onOpenChange,
  schema,
  contentTypes,
  selectedContentTypeId = null,
  onApply,
  title = 'Select Content Type',
  contentClassName,
}: ContentTypeSelectorDialogProps) {
  const queryClient = useQueryClient();
  const language = useLanguageStore((s) => s.language) ?? getDefaultLanguage();
  const defaultLang = getDefaultLanguage();
  const cancelLabel = getT(TRANSLATION_KEYS.BUTTON_CANCEL, language, defaultLang);
  const applyLabel = getT(TRANSLATION_KEYS.SCHEMA_CONTENT_TYPE_APPLY, language, defaultLang);
  const [resolvedSchema, setResolvedSchema] = useState<FormSchema | null>(null);
  const [isSchemaLoading, setIsSchemaLoading] = useState(false);
  const [isSavingSchema, setIsSavingSchema] = useState(false);
  const [editableContentTypes, setEditableContentTypes] = useState<SchemaContentType[]>(contentTypes ?? []);
  const [hasPendingContentTypeChanges, setHasPendingContentTypeChanges] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const loadSchemaLikeFormModal = async () => {
      if (!open || !schema?.id) return;
      setIsSchemaLoading(true);
      try {
        let sourceSchema = await schemaIndexedDbStore.get(schema.id);
        const cachedContentTypesEmpty =
          !Array.isArray(sourceSchema?.contentTypes) || sourceSchema.contentTypes.length === 0;

        // Fetch by-id when IndexedDB misses OR when cached schema has no contentTypes
        // (summary/stale cache). Content types are relation-backed (HAS_CONTENT_TYPE).
        if (!sourceSchema?.id || cachedContentTypesEmpty) {
          const response = await apiRequest<FormSchema>(`/api/schemas/${encodeURIComponent(schema.id)}`);
          if (response.success && response.data?.id) {
            sourceSchema = response.data;
            await schemaIndexedDbStore.set(sourceSchema.id, sourceSchema);
          } else if (!sourceSchema?.id) {
            if (!cancelled) setResolvedSchema(null);
            return;
          }
        }

        await cacheSchemaClientSide(sourceSchema, { queryClient, persist: false });
        const normalized = asFormBuilderSchema(reconstructRegExp(sourceSchema) as FormSchema);
        let normalizedWithContentTypes = normalized;
        try {
          const contentTypes = await fetchContentTypesForSchema(schema.id);
          if (Array.isArray(contentTypes) && contentTypes.length > 0) {
            normalizedWithContentTypes = {
              ...normalized,
              contentTypes,
            };
          }
        } catch {
          // fallback to schema payload
        }
        if (!cancelled) {
          setResolvedSchema(normalizedWithContentTypes);
        }
      } catch {
        if (!cancelled) {
          setResolvedSchema(null);
        }
      } finally {
        if (!cancelled) setIsSchemaLoading(false);
      }
    };

    void loadSchemaLikeFormModal();
    return () => {
      cancelled = true;
    };
  }, [open, schema?.id, queryClient]);

  const effectiveSchema = resolvedSchema ?? schema;
  const effectiveContentTypes = editableContentTypes;

  useEffect(() => {
    if (!open) return;
    const sourceContentTypes = effectiveSchema?.contentTypes ?? contentTypes ?? [];
    setEditableContentTypes(sourceContentTypes);
    setHasPendingContentTypeChanges(false);
  }, [open, effectiveSchema, contentTypes]);

  const firstContentTypeId = useMemo(() => effectiveContentTypes[0]?.id ?? null, [effectiveContentTypes]);
  const incompleteSaveBlockedLabel = getT(
    TRANSLATION_KEYS.SCHEMA_CONTENT_TYPE_INCOMPLETE_SAVE_BLOCKED,
    language,
    defaultLang,
  );
  const [activeContentTypeId, setActiveContentTypeId] = useState<string | null>(
    selectedContentTypeId ?? firstContentTypeId,
  );

  useEffect(() => {
    if (!open) return;
    setActiveContentTypeId(selectedContentTypeId ?? firstContentTypeId);
  }, [open, selectedContentTypeId, firstContentTypeId]);

  const activeContentTypeIncomplete = useMemo(() => {
    if (!activeContentTypeId) return false;
    const ct = effectiveContentTypes.find((c) => c.id === activeContentTypeId);
    return isContentTypeIncomplete(ct);
  }, [activeContentTypeId, effectiveContentTypes]);

  const blockSaveForIncomplete =
    (hasPendingContentTypeChanges && hasIncompleteContentTypes(effectiveContentTypes)) ||
    activeContentTypeIncomplete;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className={contentClassName ?? 'max-w-4xl'}>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
        </DialogHeader>

        <div className="mb-5">
          <ContentTypeEditor
            schema={effectiveSchema}
            contentTypes={effectiveContentTypes}
            onChange={(next) => {
              setEditableContentTypes(next);
              setHasPendingContentTypeChanges(true);
            }}
            readonly={false}
            hideDefaultSelector
            hideAddButton={false}
            allowPreviewSelectionWhenReadonly
            allowPreviewModalWhenReadonly
            allowRulesInsightWhenReadonly
            allowEntityTypePickerWhenReadonly
            activeContentTypeId={activeContentTypeId}
            onActiveContentTypeIdChange={setActiveContentTypeId}
          />
        </div>

        <DialogFooter className="gap-2">
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            {cancelLabel}
          </Button>
          <Button
            type="button"
            onClick={async () => {
              if (!effectiveSchema?.id || !activeContentTypeId) {
                return;
              }

              if (blockSaveForIncomplete) {
                toast.error(incompleteSaveBlockedLabel);
                return;
              }

              if (hasPendingContentTypeChanges) {
                setIsSavingSchema(true);
                const schemaToSave = { ...effectiveSchema, contentTypes: editableContentTypes };
                const { id: schemaId, ...payload } = schemaToSave;
                const saveResult = await apiRequest<FormSchema>(`/api/schemas/${encodeURIComponent(schemaId)}`, {
                  method: 'PUT',
                  body: payload,
                  callerName: 'ContentTypeSelectorDialog.saveContentTypes',
                });
                setIsSavingSchema(false);

                if (!saveResult.success || !saveResult.data) {
                  toast.error(saveResult.error || 'Failed to save content type changes');
                  return;
                }

                const savedSchema = asFormBuilderSchema(reconstructRegExp(saveResult.data) as FormSchema);
                const canonicalContentTypes = savedSchema.contentTypes ?? [];
                setResolvedSchema({
                  ...savedSchema,
                  contentTypes: canonicalContentTypes,
                });
                setEditableContentTypes(canonicalContentTypes);
                setHasPendingContentTypeChanges(false);
                await schemaIndexedDbStore.set(savedSchema.id, {
                  ...savedSchema,
                  contentTypes: canonicalContentTypes,
                });
                await cacheSchemaClientSide(
                  { ...savedSchema, contentTypes: canonicalContentTypes },
                  { queryClient, persist: false },
                );
              }

              onApply(activeContentTypeId);
              onOpenChange(false);
            }}
            disabled={!activeContentTypeId || isSchemaLoading || isSavingSchema || blockSaveForIncomplete}
            title={blockSaveForIncomplete ? incompleteSaveBlockedLabel : undefined}
          >
            {applyLabel}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

