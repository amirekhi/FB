'use client';

import { useEffect, useMemo } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Modal } from '@/gradian-ui/data-display/components/Modal';
import { SchemaFormWrapper } from '@/gradian-ui/form-builder/components/FormLifecycleManager';
import type { FormSchema } from '@/gradian-ui/schema-manager/types/form-schema';
import { cacheSchemaClientSide } from '@/gradian-ui/schema-manager/utils/schema-client-cache';
import { getDefaultLanguage, getT, resolveFromTranslationsArray } from '@/gradian-ui/shared/utils/translation-utils';
import { useLanguageStore } from '@/stores/language.store';
import { TRANSLATION_KEYS } from '@/gradian-ui/shared/translations';

type Props = {
  open: boolean;
  onClose: () => void;
  schema: FormSchema;
  hasUnsavedChanges?: boolean;
  /** Bumped on each open so the form remounts with the latest in-memory snapshot. */
  previewKey?: number;
};

export function SchemaFormPreviewModal({
  open,
  onClose,
  schema,
  hasUnsavedChanges = false,
  previewKey = 0,
}: Props) {
  const queryClient = useQueryClient();
  const language = useLanguageStore((s) => s.language) ?? getDefaultLanguage();
  const defaultLang = getDefaultLanguage();

  const previewLabel = getT(TRANSLATION_KEYS.SCHEMA_SERIALIZATION_PREVIEW, language, defaultLang);
  const unsavedLabel = getT(TRANSLATION_KEYS.TITLE_UNSAVED_CHANGES, language, defaultLang);
  const description = getT(TRANSLATION_KEYS.SCHEMA_FORM_PREVIEW_DESC, language, defaultLang);

  const singularName =
    resolveFromTranslationsArray(schema.singular_name_translations, language, defaultLang) ||
    schema.singular_name ||
    schema.name ||
    schema.plural_name ||
    schema.id;

  const title = getT(TRANSLATION_KEYS.SCHEMA_FORM_PREVIEW_TITLE, language, defaultLang).replace(
    '{name}',
    singularName || schema.id || '',
  );

  const headerBadges = useMemo(() => {
    const badges = [
      { id: 'preview', label: previewLabel, color: 'cyan', icon: 'Eye' },
    ];
    if (hasUnsavedChanges) {
      badges.push({ id: 'unsaved', label: unsavedLabel, color: 'amber', icon: 'AlertCircle' });
    }
    return badges;
  }, [hasUnsavedChanges, previewLabel, unsavedLabel]);

  const previewSchema = useMemo(
    () => ({
      ...schema,
      contentTypes: Array.isArray(schema.contentTypes) ? schema.contentTypes : [],
    }),
    [schema],
  );

  const formKey = useMemo(
    () => `schema-form-preview-${schema.id}-${previewKey}`,
    [schema.id, previewKey],
  );

  useEffect(() => {
    if (!open || !schema?.id) return;
    void cacheSchemaClientSide(schema, { queryClient, persist: false });
  }, [open, schema, queryClient]);

  return (
    <Modal
      isOpen={open}
      onClose={onClose}
      title={title}
      description={description}
      size="xl"
      enableMaximize
      showCloseButton
      headerBadges={headerBadges}
    >
      <SchemaFormWrapper
        key={formKey}
        schema={previewSchema}
        onSubmit={async () => {}}
        onReset={() => {}}
        initialValues={{}}
        hideActions
        hideCollapseExpandButtons
        forceExpandedSections
        skipWizardStepValidation
        disabled={false}
        autoSwitchContentTypeByBusinessRules={false}
        // Full schema layout: do not apply default content-type hide/required rules.
        suppressContentTypeRules
      />
    </Modal>
  );
}
