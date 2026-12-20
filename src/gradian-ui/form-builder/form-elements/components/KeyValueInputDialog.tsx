'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import {
  getDefaultLanguage,
  getT,
  resolveSchemaFieldLabel,
} from '@/gradian-ui/shared/utils/translation-utils';
import { TRANSLATION_KEYS } from '@/gradian-ui/shared/constants';
import { apiRequest } from '@/gradian-ui/shared/utils/api';
import { useLanguageStore } from '@/stores/language.store';
import { useDynamicFormContextStore } from '@/stores/dynamic-form-context.store';
import { toast } from '@/components/ui/sonner';

import { SupportingEvidenceKeyValue } from '@/domains/eqms/components/SupportingEvidenceKeyValue';
import {
  isEqmsSupportingEvidenceField,
  resolveEqmsSupportingEvidenceChecklistGroupId,
} from '@/domains/eqms/utils/is-eqms-supporting-evidence-field.util';
import { KeyValueInputIcon } from './KeyValueInputButton';
import { KeyValueInput, type KeyValueInputViewMode } from './KeyValueInput';
import {
  buildKeyValueInputConfigFromField,
  resolveKeyValueInputFieldProps,
} from '../utils/key-value-field-config';

export interface KeyValueInputDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  field: Record<string, unknown> | null | undefined;
  value: unknown;
  onChange?: (value: unknown) => void;
  /** Full row / entity for dynamic context and optional in-place updates. */
  row?: Record<string, unknown> | null;
  title?: string;
  /** When true, KeyValueInput is read-only (view mode). */
  viewMode?: boolean;
  /** Target schema id for PATCH when saving from related tables without onChange. */
  schemaId?: string;
}

export function KeyValueInputDialog({
  open,
  onOpenChange,
  field,
  value,
  onChange,
  row,
  title,
  viewMode = false,
  schemaId,
}: KeyValueInputDialogProps) {
  const language = useLanguageStore((s) => s.language) || getDefaultLanguage();
  const defaultLang = getDefaultLanguage();
  const [draft, setDraft] = useState<unknown>(value);
  const [saving, setSaving] = useState(false);

  const resolvedTitle = useMemo(() => {
    if (title) return title;
    if (field) return resolveSchemaFieldLabel(field, language, defaultLang);
    return '';
  }, [field, language, defaultLang, title]);

  const fieldProps = useMemo(() => resolveKeyValueInputFieldProps(field), [field]);
  const config = useMemo(() => buildKeyValueInputConfigFromField(field), [field]);
  const useEqmsEvidenceUi = useMemo(() => isEqmsSupportingEvidenceField(field), [field]);
  const evidenceChecklistGroupId = useMemo(
    () => resolveEqmsSupportingEvidenceChecklistGroupId(field),
    [field],
  );

  const keyValueViewMode: KeyValueInputViewMode = viewMode
    ? 'view'
    : (fieldProps.defaultViewMode as KeyValueInputViewMode) || 'data-entry';

  const canPersist = Boolean(onChange) || Boolean(row && field && (field as { name?: string }).name);

  useEffect(() => {
    if (open) {
      setDraft(value);
    }
  }, [open, value]);

  useEffect(() => {
    if (!open || !row) return undefined;

    const store = useDynamicFormContextStore.getState();
    const previousFormData = store.formData;
    store.setFormData(row as Record<string, unknown>);

    return () => {
      store.setFormData(previousFormData);
    };
  }, [open, row]);

  const persistValue = useCallback(
    (next: unknown) => {
      if (onChange) {
        onChange(next);
        return;
      }
      const fieldName = (field as { name?: string } | null)?.name;
      if (row && fieldName) {
        (row as Record<string, unknown>)[fieldName] = next;
      }
    },
    [field, onChange, row],
  );

  const handleSave = useCallback(async () => {
    const fieldName = String((field as { name?: string } | null)?.name ?? '').trim();
    const entityId = String(row?.id ?? '').trim();
    const targetSchemaId = String(schemaId ?? '').trim();

    if (!onChange && targetSchemaId && entityId && fieldName) {
      setSaving(true);
      try {
        const res = await apiRequest(
          `/api/data/${encodeURIComponent(targetSchemaId)}/${encodeURIComponent(entityId)}`,
          {
            method: 'PATCH',
            body: { [fieldName]: draft },
            disableCache: true,
            callerName: 'KeyValueInputDialog.patchField',
          },
        );
        if (!res.success) {
          toast.error(
            typeof res.message === 'string'
              ? res.message
              : typeof res.error === 'string'
                ? res.error
                : 'Failed to save',
          );
          return;
        }
        persistValue(draft);
        onOpenChange(false);
      } finally {
        setSaving(false);
      }
      return;
    }

    persistValue(draft);
    onOpenChange(false);
  }, [draft, field, onChange, onOpenChange, persistValue, row?.id, schemaId]);

  const handleCancel = useCallback(() => {
    setDraft(value);
    onOpenChange(false);
  }, [onOpenChange, value]);

  const saveLabel = getT(TRANSLATION_KEYS.BUTTON_SAVE, language, defaultLang);
  const cancelLabel = getT(TRANSLATION_KEYS.BUTTON_CANCEL, language, defaultLang);
  const closeLabel = getT(TRANSLATION_KEYS.BUTTON_CLOSE, language, defaultLang);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        elevated
        elevatedStack={4}
        className="flex max-h-[90vh] min-h-0 w-[calc(100vw-2rem)] max-w-4xl flex-col gap-0 overflow-hidden"
        onClick={(e) => e.stopPropagation()}
        onMouseDown={(e) => e.stopPropagation()}
      >
        <DialogHeader className="shrink-0">
          <DialogTitle className="flex items-center gap-2">
            <KeyValueInputIcon className="h-5 w-5 shrink-0 text-violet-500 dark:text-violet-400" />
            <span>{resolvedTitle || 'Key-value data'}</span>
          </DialogTitle>
          <DialogDescription>
            {useEqmsEvidenceUi
              ? viewMode
                ? 'View supporting evidence status for this assessment.'
                : 'Update evidence status. Save applies changes to this assessment.'
              : viewMode
                ? 'View structured key-value entries.'
                : 'Add or edit entries. Save applies changes to this record.'}
          </DialogDescription>
        </DialogHeader>

        <div
          className="min-h-0 flex-1 overflow-y-auto overscroll-contain py-3 pe-1"
          onClick={(e) => e.stopPropagation()}
        >
          {useEqmsEvidenceUi ? (
            <SupportingEvidenceKeyValue
              value={draft}
              onChange={viewMode ? () => undefined : setDraft}
              readOnly={viewMode}
              hideTitle
              checklistGroupId={evidenceChecklistGroupId}
            />
          ) : (
            <KeyValueInput
              config={config}
              value={draft as never}
              onChange={viewMode ? undefined : setDraft}
              readOnly={viewMode}
              defaultViewMode={keyValueViewMode}
              viewMode={viewMode ? 'view' : keyValueViewMode}
              enableChangeMode={viewMode ? false : fieldProps.enableChangeMode}
              showViewModeSelect={false}
              referenceEntityId={fieldProps.referenceEntityId}
              targetSchema={fieldProps.targetSchema}
              persistChecklistAsInstance={fieldProps.persistChecklistAsInstance}
              checklistGroupField={fieldProps.checklistGroupField}
              isRepeating={fieldProps.isRepeating}
              allowReorder={fieldProps.allowReorder}
            />
          )}
        </div>

        <DialogFooter className="shrink-0 gap-2 sm:gap-2">
          {!viewMode && canPersist ? (
            <>
              <Button type="button" variant="outline" onClick={handleCancel} disabled={saving}>
                {cancelLabel}
              </Button>
              <Button type="button" onClick={() => void handleSave()} disabled={saving}>
                {saveLabel}
              </Button>
            </>
          ) : (
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              {closeLabel}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

KeyValueInputDialog.displayName = 'KeyValueInputDialog';
