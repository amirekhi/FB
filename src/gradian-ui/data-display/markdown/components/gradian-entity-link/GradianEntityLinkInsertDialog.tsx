'use client';

import React, { useCallback, useMemo, useState } from 'react';
import { BadgeCheck, Loader2 } from 'lucide-react';
import { Modal } from '@/gradian-ui/data-display/components/Modal';
import { Button } from '@/components/ui/button';
import { PickerInput } from '@/gradian-ui/form-builder/form-elements/components/PickerInput';
import {
  normalizeOptionArray,
  type NormalizedOption,
} from '@/gradian-ui/form-builder/form-elements/utils/option-normalizer';
import { useSchemas } from '@/gradian-ui/schema-manager/hooks/use-schemas';
import {
  getSchemaTranslatedDescription,
  getSchemaTranslatedPluralName,
  getSchemaTranslatedSingularName,
} from '@/gradian-ui/schema-manager/utils/schema-utils';
import { TRANSLATION_KEYS } from '@/gradian-ui/shared/translations';
import { getDefaultLanguage } from '@/gradian-ui/shared/utils/language-utils';
import { getT } from '@/gradian-ui/shared/utils/translation-utils';
import { useLanguageStore } from '@/stores/language.store';
import { buildGradianMarkdownLink } from '../../utils/gradian-entity-link/gradian-entity-link.util';

const SCHEMA_META_IDS = new Set(['schemas', 'schema', 'schema-fields', 'schema-sections']);

export interface GradianEntityLinkInsertDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onInsert: (markdown: string) => void;
}

export function GradianEntityLinkInsertDialog({
  open,
  onOpenChange,
  onInsert,
}: GradianEntityLinkInsertDialogProps) {
  const language = useLanguageStore((s) => s.language) ?? getDefaultLanguage();
  const defaultLang = getDefaultLanguage();
  const t = useCallback(
    (key: string) => getT(key, language, defaultLang),
    [language, defaultLang],
  );
  const [schemaSelection, setSchemaSelection] = useState<NormalizedOption[]>([]);
  const [instanceSelection, setInstanceSelection] = useState<NormalizedOption[]>([]);

  const { schemas, isLoading: schemasLoading } = useSchemas({
    summary: true,
    enabled: open,
    callerName: 'GradianEntityLinkInsertDialog',
  });

  const schemaId = schemaSelection[0]?.id ? String(schemaSelection[0].id) : '';

  const schemaOptions = useMemo(
    () =>
      schemas
        .filter((schema) => {
          const id = String(schema?.id ?? '').trim();
          return id.length > 0 && !SCHEMA_META_IDS.has(id);
        })
        .map((schema) => {
          const id = String(schema.id);
          const plural = getSchemaTranslatedPluralName(schema, language, '');
          const singular = getSchemaTranslatedSingularName(schema, language, '');
          const label = plural || singular || id;
          return {
            id,
            label,
            icon: schema.icon,
            description: getSchemaTranslatedDescription(schema, language, '') || undefined,
          };
        })
        .sort((a, b) => a.label.localeCompare(b.label, language)),
    [schemas, language],
  );

  const schemaPickerConfig = useMemo(
    () => ({
      name: 'gradian-entity-link-schema',
      label: t(TRANSLATION_KEYS.MARKDOWN_LINK_TO_RECORD_SCHEMA),
      component: 'picker',
      showAddButton: false,
      // Prefer React Query / IndexedDB failover summary cache over targetSchema: 'schemas'
      // (which always hits /api/schemas?summary=true via PopupPicker).
      options: schemaOptions,
      metadata: {
        allowMultiselect: false,
      },
    }),
    [schemaOptions, t],
  );

  const instancePickerConfig = useMemo(() => {
    if (!schemaId) return null;
    return {
      name: 'gradian-entity-link-instances',
      label: t(TRANSLATION_KEYS.MARKDOWN_LINK_TO_RECORD_RECORDS),
      component: 'picker',
      targetSchema: schemaId,
      showAddButton: false,
      metadata: {
        allowMultiselect: true,
      },
    };
  }, [schemaId, t]);

  const reset = useCallback(() => {
    setSchemaSelection([]);
    setInstanceSelection([]);
  }, []);

  const handleClose = useCallback(() => {
    onOpenChange(false);
    reset();
  }, [onOpenChange, reset]);

  const handleSchemaChange = useCallback((value: unknown) => {
    const next = normalizeOptionArray(value);
    setSchemaSelection(next);
    setInstanceSelection([]);
  }, []);

  const handleInstanceChange = useCallback((value: unknown) => {
    setInstanceSelection(normalizeOptionArray(value));
  }, []);

  const handleConfirm = useCallback(() => {
    if (!schemaId || instanceSelection.length === 0) return;
    const links = instanceSelection
      .map((item) => {
        const entityId = String(item.id ?? '').trim();
        if (!entityId) return null;
        return buildGradianMarkdownLink(schemaId, entityId);
      })
      .filter((s): s is string => Boolean(s));
    if (links.length === 0) return;
    onInsert(links.join(' '));
    handleClose();
  }, [schemaId, instanceSelection, onInsert, handleClose]);

  const insertLabel = t(TRANSLATION_KEYS.MARKDOWN_LINK_TO_RECORD_INSERT);
  const insertButtonLabel =
    instanceSelection.length > 0
      ? `${insertLabel} (${instanceSelection.length})`
      : insertLabel;

  return (
    <Modal
      isOpen={open}
      onClose={handleClose}
      title={
        <span className="inline-flex items-center gap-2">
          <BadgeCheck className="h-5 w-5 shrink-0 text-violet-600 dark:text-violet-400" aria-hidden />
          {t(TRANSLATION_KEYS.MARKDOWN_LINK_TO_RECORD_TITLE)}
        </span>
      }
      size="sm"
      className="!h-auto max-h-[min(50dvh,20rem)] sm:max-w-lg lg:max-w-lg"
      stackAboveElevatedDrawer
      footerLeftActions={
        <Button
          type="button"
          onClick={handleConfirm}
          disabled={!schemaId || instanceSelection.length === 0}
        >
          {insertButtonLabel}
        </Button>
      }
    >
      <div className="space-y-2 px-3 py-0 sm:px-4">
        {schemasLoading && schemaOptions.length === 0 ? (
          <p className="inline-flex items-center gap-2 text-sm text-slate-500 dark:text-slate-400">
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
            {t(TRANSLATION_KEYS.MARKDOWN_LINK_TO_RECORD_LOADING)}
          </p>
        ) : (
          <PickerInput
            config={schemaPickerConfig}
            value={schemaSelection}
            onChange={handleSchemaChange}
          />
        )}
        {instancePickerConfig ? (
          <PickerInput
            key={schemaId}
            config={instancePickerConfig}
            value={instanceSelection}
            onChange={handleInstanceChange}
          />
        ) : (
          <p className="text-sm text-slate-500 dark:text-slate-400" dir="auto">
            {t(TRANSLATION_KEYS.MARKDOWN_LINK_TO_RECORD_HINT)}
          </p>
        )}
      </div>
    </Modal>
  );
}
