'use client';

import { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import {
  FormTabs,
  FormTabsContent,
  FormTabsList,
  FormTabsTrigger,
} from '@/gradian-ui/form-builder/form-elements/components/Tabs';
import { Settings, Layers, Layout, FileText, Braces, FileCode2, Shield, Eye } from 'lucide-react';
import { FormSchema, FormField, FormSection } from '../types/form-schema';
import { GeneralInfoTab } from './GeneralInfoTab';
import { SectionsTab } from './SectionsTab';
import { SecurityTab } from './SecurityTab';
import { SchemaBuilderTabLock } from './SchemaBuilderTabLock';
import { CardMetadataTab } from './CardMetadataTab';
import { DetailPageMetadataTab } from './DetailPageMetadataTab';
import { DefaultViewsTab } from './DefaultViewsTab';
import { AdvancedJsonTab } from './AdvancedJsonTab';
import { AdvancedGenoraTab } from './AdvancedGenoraTab';
import { EditSchemaWithAiDialog } from './EditSchemaWithAiDialog';
import { SchemaActions } from './SchemaActions';
import { SchemaFormPreviewModal } from './SchemaFormPreviewModal';
import { ResetDialog } from './ResetDialog';
import { DeleteConfirmDialog } from './DeleteConfirmDialog';
import { DragEndEvent } from '@dnd-kit/core';
import { arrayMove } from '@dnd-kit/sortable';
import { useSetLayoutProps } from '@/gradian-ui/layout/contexts/LayoutPropsContext';
import { Button } from '@/components/ui/button';
import { SchemaNotFound } from './SchemaNotFound';
import { FormAlert } from '@/components/ui/form-alert';
import { MessageBoxContainer } from '@/gradian-ui/layout/message-box';
import { Skeleton } from '@/components/ui/skeleton';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { toast } from '@/components/ui/sonner';
import { applyFieldUpdatesWithRename } from '../utils/field-rename-utils';
import { applySectionColumnsChangeToSchemaFields } from '../utils/section-columns-utils';
import { healEmptySectionIds } from '../utils/builder-utils';
import { getT, getDefaultLanguage, resolveFromTranslationsArray } from '@/gradian-ui/shared/utils/translation-utils';
import { useLanguageStore } from '@/stores/language.store';
import { TRANSLATION_KEYS } from '@/gradian-ui/shared/translations';
import { ConfirmationMessage } from '@/gradian-ui/form-builder/form-elements/components/ConfirmationMessage';
import { hasIncompleteContentTypes } from '@/gradian-ui/form-builder/utils/content-type-completeness.util';
import {
  SCHEMA_BUILDER_TAB_IDS,
  getPartialEditableSchemaKeys,
  mergePartialEditableSchema,
  type SchemaBuilderTabId,
} from '../constants/schema-builder-tab-access';

interface SchemaBuilderEditorProps {
  schemaId?: string;
  fetchSchema: (id: string) => Promise<FormSchema>;
  saveSchema: (id: string, schema: FormSchema) => Promise<void>;
  onBack?: () => void;
  onViewSchemaList?: () => void;
  title?: string;
  subtitle?: string;
  apiResponse?: any;
  onClearResponse?: () => void;
  onRefreshSchema?: () => void | Promise<void>;
  refreshing?: boolean;
  /** Nothing editable when true and `canEditTab` is omitted. */
  readonly?: boolean;
  /** Per-tab editability (preferred). When omitted, all tabs follow `readonly`. */
  canEditTab?: (tabId: SchemaBuilderTabId) => boolean;
  /** Full schema builder (AI, structure tabs, content-type save checks). */
  canFullEdit?: boolean;
}

export function SchemaBuilderEditor({
  schemaId,
  fetchSchema,
  saveSchema,
  onBack,
  onViewSchemaList,
  title,
  subtitle,
  apiResponse,
  onClearResponse,
  onRefreshSchema,
  refreshing,
  readonly = false,
  canEditTab,
  canFullEdit: canFullEditProp,
}: SchemaBuilderEditorProps) {
  const language = useLanguageStore((s) => s.language) || getDefaultLanguage();
  const defaultLang = getDefaultLanguage();

  const isTabEditable = useCallback(
    (tabId: SchemaBuilderTabId) => {
      if (canEditTab) return canEditTab(tabId);
      return !readonly;
    },
    [canEditTab, readonly],
  );

  const editableTabs = useMemo(() => {
    const next = new Set<SchemaBuilderTabId>();
    for (const tabId of SCHEMA_BUILDER_TAB_IDS) {
      if (isTabEditable(tabId)) next.add(tabId);
    }
    return next;
  }, [isTabEditable]);

  const canSave = editableTabs.size > 0;
  const isFullEdit = canFullEditProp ?? (!readonly && !canEditTab);
  const allowedPartialKeys = useMemo(
    () => getPartialEditableSchemaKeys(editableTabs),
    [editableTabs],
  );

  const subtitleResolved =
    subtitle ??
    (!canSave
      ? 'View schema configuration (read only)'
      : !isFullEdit
        ? 'Limited schema editing'
        : getT(TRANSLATION_KEYS.SCHEMA_SUBTITLE_BUILDER, language, defaultLang));
  const [schema, setSchema] = useState<FormSchema | null>(null);
  const [originalSchema, setOriginalSchema] = useState<FormSchema | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [activeTab, setActiveTab] = useState('general');
  const [expandedSections, setExpandedSections] = useState<Set<string>>(() => new Set());
  const [showResetDialog, setShowResetDialog] = useState(false);
  const [deleteConfirm, setDeleteConfirm] = useState<{ type: 'field' | 'section'; id: string; onConfirm: () => void } | null>(null);
  const [loadError, setLoadError] = useState(false);
  const [saveFeedback, setSaveFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [previewSchema, setPreviewSchema] = useState<FormSchema | null>(null);
  const [previewKey, setPreviewKey] = useState(0);
  const [showLeaveConfirm, setShowLeaveConfirm] = useState(false);
  const [isAiDialogOpen, setIsAiDialogOpen] = useState(false);
  const pendingLeaveActionRef = useRef<(() => void) | null>(null);

  const hasUnsavedChanges = useMemo(() => {
    if (!schema || !originalSchema) return false;
    return JSON.stringify(schema) !== JSON.stringify(originalSchema);
  }, [schema, originalSchema]);

  const hasIncompleteContentTypesInSchema = useMemo(
    () => hasIncompleteContentTypes(schema?.contentTypes),
    [schema?.contentTypes],
  );

  const handleOpenPreview = useCallback(() => {
    if (!schema) return;
    setPreviewSchema(JSON.parse(JSON.stringify(schema)));
    setPreviewKey((key) => key + 1);
    setPreviewOpen(true);
  }, [schema]);

  const handleClosePreview = useCallback(() => {
    setPreviewOpen(false);
  }, []);

  const handleAiApply = useCallback((updated: FormSchema) => {
    setSchema(updated);
  }, []);

  const unsavedChangesLabel = getT(TRANSLATION_KEYS.TITLE_UNSAVED_CHANGES, language, defaultLang);
  const leaveConfirmTitle = unsavedChangesLabel;
  const leaveConfirmMessage = getT(
    TRANSLATION_KEYS.MESSAGE_UNSAVED_CHANGES_LEAVE,
    language,
    defaultLang,
  );
  const stayLabel = getT(TRANSLATION_KEYS.BUTTON_STAY, language, defaultLang);
  const discardLabel = getT(TRANSLATION_KEYS.BUTTON_DISCARD, language, defaultLang);

  const requestLeave = useCallback(
    (action: () => void) => {
      if (!hasUnsavedChanges) {
        action();
        return;
      }
      pendingLeaveActionRef.current = action;
      setShowLeaveConfirm(true);
    },
    [hasUnsavedChanges],
  );

  const dismissLeaveConfirm = useCallback(() => {
    setShowLeaveConfirm(false);
    pendingLeaveActionRef.current = null;
  }, []);

  const confirmLeave = useCallback(() => {
    const action = pendingLeaveActionRef.current;
    pendingLeaveActionRef.current = null;
    setShowLeaveConfirm(false);
    action?.();
  }, []);

  useEffect(() => {
    if (!hasUnsavedChanges) return;
    const handleBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [hasUnsavedChanges]);

  useEffect(() => {
    if (schemaId) {
      loadSchema(schemaId);
    }
  }, [schemaId]);

  // Heal empty section ids already in memory (e.g. FA-only titles that stripped to "").
  useEffect(() => {
    if (!schema?.sections?.some((s) => !String(s.id ?? '').trim())) return;
    setSchema((prev) => (prev ? healEmptySectionIds(prev) : prev));
  }, [schema]);

  const loadSchema = async (id: string) => {
    try {
      setLoading(true);
      setLoadError(false);
      // Clear previous API response when starting a new load
      onClearResponse?.();
      const data = await fetchSchema(id);
      const healed = healEmptySectionIds(data);
      setSchema(healed);
      setOriginalSchema(JSON.parse(JSON.stringify(data))); // Deep clone of raw so healed empty ids count as dirty until saved
      setExpandedSections(new Set());
    } catch (error) {
      console.error('Error loading schema:', error);
      setSchema(null);
      setOriginalSchema(null);
      setLoadError(true);
    } finally {
      setLoading(false);
    }
  };

  const handleSave = async () => {
    if (!canSave || !schema || !schemaId || !originalSchema) return;

    if (isFullEdit && hasIncompleteContentTypes(schema.contentTypes)) {
      toast.error(getT(TRANSLATION_KEYS.SCHEMA_CONTENT_TYPE_INCOMPLETE_SAVE_BLOCKED, language, defaultLang));
      return;
    }

    const schemaToSave = isFullEdit
      ? schema
      : mergePartialEditableSchema(originalSchema, schema, editableTabs);

    try {
      setSaving(true);
      setSaveFeedback(null);
      // Clear previous API response when starting a new save
      onClearResponse?.();
      await saveSchema(schemaId, schemaToSave);
      setOriginalSchema(JSON.parse(JSON.stringify(schemaToSave)));
      if (!isFullEdit) {
        setSchema(JSON.parse(JSON.stringify(schemaToSave)));
      }
      toast.success(getT(TRANSLATION_KEYS.SCHEMA_SAVED_SUCCESS, language, defaultLang));
      // FormAlert will only show if MessageBoxContainer doesn't have messages
      // The MessageBoxContainer will handle API response messages if they exist
    } catch (error) {
      console.error('Error saving schema:', error);
      const saveErrorMsg = getT(TRANSLATION_KEYS.SCHEMA_SAVE_ERROR, language, defaultLang);
      toast.error(saveErrorMsg);
      // Show error feedback if no API response messages are available
      if (!apiResponse?.messages && !apiResponse?.message) {
        setSaveFeedback({ type: 'error', message: saveErrorMsg });
      }
    } finally {
      setSaving(false);
    }
  };

  const handleReset = () => {
    if (!originalSchema) return;
    setSchema(JSON.parse(JSON.stringify(originalSchema)));
    setExpandedSections(new Set());
    setShowResetDialog(false);
  };

  const updateSchema = useCallback((updates: Partial<FormSchema>) => {
    if (!canSave) return;
    if (!isFullEdit) {
      const filtered: Partial<FormSchema> = {};
      for (const key of Object.keys(updates) as Array<keyof FormSchema>) {
        if (allowedPartialKeys.has(key)) {
          (filtered as Record<string, unknown>)[key as string] = updates[key];
        }
      }
      if (Object.keys(filtered).length === 0) return;
      setSchema((prev) => (prev ? { ...prev, ...filtered } : null));
      return;
    }
    setSchema((prev) => (prev ? { ...prev, ...updates } : null));
  }, [canSave, isFullEdit, allowedPartialKeys]);

  const updateField = (fieldId: string, updates: Partial<FormField>) => {
    if (!isTabEditable('sections')) return;
    setSchema(prev => {
      if (!prev) return prev;
      
      const currentField = prev.fields.find(f => f.id === fieldId);
      if (!currentField) return prev;

      let nextUpdates = updates;

      // If sectionId is being changed, move to the end of the new section
      if (updates.sectionId && updates.sectionId !== currentField.sectionId) {
        const newSectionFields = prev.fields.filter(f => f.sectionId === updates.sectionId);
        const maxOrder = newSectionFields.length > 0 
          ? Math.max(...newSectionFields.map(f => f.order || 1))
          : 0;
        nextUpdates = { ...updates, order: maxOrder + 1 };
      }

      const updatedFields = applyFieldUpdatesWithRename(prev.fields, fieldId, nextUpdates);
      
      return { ...prev, fields: updatedFields };
    });
  };

  const deleteField = (fieldId: string) => {
    if (!isTabEditable('sections') || !schema) return;
    const field = schema.fields.find(f => f.id === fieldId);
    setDeleteConfirm({
      type: 'field',
      id: fieldId,
      onConfirm: () => {
        const updatedFields = schema.fields.map(f => 
          f.id === fieldId ? { ...f, inactive: true } : f
        );
        setSchema({ ...schema, fields: updatedFields });
        setDeleteConfirm(null);
      }
    });
  };

  // Convert label to camelCase field name
  const labelToCamelCase = (label: string): string => {
    if (!label) return '';
    
    return label
      .trim()
      .replace(/[^\w\s-]/g, '') // Remove special characters
      .split(/[\s_-]+/) // Split on spaces, underscores, or hyphens
      .map((word, index) => {
        if (index === 0) {
          return word.toLowerCase();
        }
        return word.charAt(0).toUpperCase() + word.slice(1).toLowerCase();
      })
      .join('');
  };

  const addField = (sectionId: string) => {
    if (!isTabEditable('sections') || !schema) return;
    const sectionFields = schema.fields.filter(f => f.sectionId === sectionId);
    const maxOrder = sectionFields.length > 0 
      ? Math.max(...sectionFields.map(f => f.order || 1))
      : 0;
    
    const defaultLabel = 'New Field';
    const defaultName = labelToCamelCase(defaultLabel);
    
    const newField: FormField = {
      id: `field-${Date.now()}`,
      name: defaultName,
      label: defaultLabel,
      sectionId,
      component: 'text',
      order: maxOrder + 1,
    };
    setSchema({ ...schema, fields: [...schema.fields, newField] });
  };

  const updateSection = (sectionId: string, updates: Partial<FormSection>) => {
    if (!isTabEditable('sections')) return;
    setSchema((prev) => {
      if (!prev) return prev;

      const currentSection = prev.sections.find((s) => s.id === sectionId);
      const nextSectionId = updates.id ?? sectionId;
      const sectionIdChanged = nextSectionId !== sectionId;

      let updatedFields = prev.fields;

      if (updates.columns !== undefined && currentSection) {
        updatedFields = applySectionColumnsChangeToSchemaFields(
          updatedFields,
          sectionId,
          currentSection.columns,
          updates.columns,
        );
      }

      if (sectionIdChanged) {
        updatedFields = updatedFields.map((f) =>
          f.sectionId === sectionId ? { ...f, sectionId: nextSectionId } : f,
        );
      }

      const updatedSections = prev.sections.map((s) =>
        s.id === sectionId ? { ...s, ...updates } : s,
      );

      return { ...prev, sections: updatedSections, fields: updatedFields };
    });
  };

  const deleteSection = (sectionId: string) => {
    if (!isTabEditable('sections') || !schema) return;
    const section = schema.sections.find(s => s.id === sectionId);
    setDeleteConfirm({
      type: 'section',
      id: sectionId,
      onConfirm: () => {
        const updatedSections = schema.sections.map(s => 
          s.id === sectionId ? { ...s, inactive: true } : s
        );
        const updatedFields = schema.fields.map(f => 
          f.sectionId === sectionId ? { ...f, inactive: true } : f
        );
        setSchema({ ...schema, sections: updatedSections, fields: updatedFields });
        setDeleteConfirm(null);
      }
    });
  };

  const addSection = (wizardId?: string) => {
    if (!isTabEditable('sections') || !schema) return;
    const sortedWizards = [...(schema.wizards ?? [])].sort(
      (a, b) => (a.order ?? 0) - (b.order ?? 0),
    );
    const targetWizardId =
      wizardId ?? sortedWizards[sortedWizards.length - 1]?.id;
    const newSection: FormSection = {
      id: `section-${Date.now()}`,
      title: 'New Section',
      columns: 2,
      ...(targetWizardId ? { wizardId: targetWizardId } : {}),
    };
    setSchema({ ...schema, sections: [...schema.sections, newSection] });
    setExpandedSections((prev) => new Set(prev).add(newSection.id));
  };

  const handleSectionDragEnd = (event: DragEndEvent) => {
    if (!isTabEditable('sections')) return;
    const { active, over } = event;
    if (!over || !schema) return;
    
    const oldIndex = schema.sections.findIndex(s => s.id === active.id);
    const newIndex = schema.sections.findIndex(s => s.id === over.id);
    
    if (oldIndex !== newIndex) {
      setSchema({
        ...schema,
        sections: arrayMove(schema.sections, oldIndex, newIndex).map(
          (section, index) => ({
            ...section,
            order: index,
          }),
        ),
      });
    }
  };

  const handleFieldDragEnd = (event: DragEndEvent, sectionId: string) => {
    if (!isTabEditable('sections')) return;
    const { active, over } = event;
    if (!over || !schema) return;
    
    const sectionFields = schema.fields
      .filter(f => f.sectionId === sectionId)
      .sort((a, b) => (a.order || 0) - (b.order || 0));
    
    const oldIndex = sectionFields.findIndex(f => f.id === active.id);
    const newIndex = sectionFields.findIndex(f => f.id === over.id);
    
    if (oldIndex !== newIndex) {
      const reorderedFields = arrayMove(sectionFields, oldIndex, newIndex);
      const updatedFields = reorderedFields.map((field: FormField, index: number) => ({
        ...field,
        order: index + 1,
      }));
      
      const otherFields = schema.fields.filter(f => f.sectionId !== sectionId);
      setSchema({
        ...schema,
        fields: [...otherFields, ...updatedFields],
      });
    }
  };

  const toggleSection = (sectionId: string) => {
    setExpandedSections((prev) => {
      const next = new Set(prev);
      if (next.has(sectionId)) next.delete(sectionId);
      else next.add(sectionId);
      return next;
    });
  };

  const expandAllSections = (sectionIds: string[]) => {
    setExpandedSections(new Set(sectionIds));
  };

  const collapseAllSections = () => {
    setExpandedSections(new Set());
  };

  const getFieldsForSection = (sectionId: string): FormField[] => {
    if (!schema) return [];
    return schema.fields
      .filter(f => f.sectionId === sectionId)
      .sort((a, b) => (a.order || 0) - (b.order || 0));
  };

  const schemaBuilderLabel = getT(TRANSLATION_KEYS.SCHEMA_SUBTITLE_BUILDER, language, defaultLang);
  const singularDisplay =
    schema != null
      ? resolveFromTranslationsArray(schema.singular_name_translations, language, defaultLang) ||
        schema.singular_name ||
        schema.name ||
        schema.plural_name ||
        schema.id ||
        ''
      : '';

  const layoutTitle = loading
    ? (title || getT(TRANSLATION_KEYS.SCHEMA_LOADING, language, defaultLang))
    : loadError
      ? (title || getT(TRANSLATION_KEYS.SCHEMA_NOT_FOUND, language, defaultLang))
      : schema
        ? (title ||
            getT(TRANSLATION_KEYS.SCHEMA_EDIT_TITLE, language, defaultLang).replace(
              '{name}',
              singularDisplay || schema.plural_name || schema.id || ''
            ))
        : '';

  const browserTabTitle = loading
    ? `${getT(TRANSLATION_KEYS.SCHEMA_LOADING, language, defaultLang)} | ${schemaBuilderLabel} | Gradian`
    : loadError
      ? `${getT(TRANSLATION_KEYS.SCHEMA_NOT_FOUND, language, defaultLang)} | ${schemaBuilderLabel} | Gradian`
      : schema
        ? `${singularDisplay.trim() || schema.id}${hasUnsavedChanges ? ' *' : ''} | ${schemaBuilderLabel} | Gradian`
        : `${schemaBuilderLabel} | Gradian`;

  useSetLayoutProps({
    title: layoutTitle,
    browserTabTitle,
    subtitle: subtitleResolved,
    icon: 'Brackets',
    showEndLine: !loadError,
  });

  if (loading) {
    return (
      <>
        <div className="space-y-6 max-w-7xl mx-auto">
          {/* Action Buttons Skeleton */}
          <div className="flex items-center justify-between gap-4">
            <Skeleton className="h-9 w-24 rounded-full" />
            <div className="flex items-center gap-2">
              <Skeleton className="h-9 w-20 rounded-full" />
              <Skeleton className="h-9 w-20 rounded-full" />
              <Skeleton className="h-9 w-24 rounded-full" />
            </div>
          </div>

          {/* Tabs Skeleton */}
          <div className="space-y-4">
            <div className="grid w-full grid-cols-2 sm:grid-cols-4 gap-2 rounded-full border border-slate-200 bg-slate-50 p-1.5 dark:border-slate-800 dark:bg-slate-900/40">
              {[1, 2, 3, 4].map((i) => (
                <Skeleton key={i} className="h-10 w-full rounded-full" />
              ))}
            </div>

            {/* Content Skeleton - General Info Tab */}
            <Card>
              <CardHeader>
                <Skeleton className="h-6 w-48 rounded-md" />
              </CardHeader>
              <CardContent className="space-y-4">
                <Skeleton className="h-10 w-full rounded-md" />
                <Skeleton className="h-20 w-full rounded-md" />
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <Skeleton className="h-10 w-full rounded-md" />
                  <Skeleton className="h-10 w-full rounded-md" />
                </div>
                <Skeleton className="h-10 w-full rounded-md" />
                <div className="grid grid-cols-2 gap-4">
                  {[1, 2, 3, 4].map((i) => (
                    <Skeleton key={i} className="h-10 w-full rounded-md" />
                  ))}
                </div>
                <div className="border-t pt-4 mt-4 border-slate-200 dark:border-slate-700">
                  <Skeleton className="h-5 w-40 rounded-md mb-4" />
                  <div className="grid grid-cols-2 gap-4">
                    {[1, 2, 3, 4].map((i) => (
                      <Skeleton key={i} className="h-10 w-full rounded-md" />
                    ))}
                  </div>
                </div>
                <Skeleton className="h-10 w-full rounded-md" />
                <div className="border-t pt-4 mt-4 border-slate-200 dark:border-slate-700">
                  <Skeleton className="h-5 w-40 rounded-md mb-4" />
                  <div className="space-y-4">
                    <Skeleton className="h-20 w-full rounded-md" />
                    <Skeleton className="h-10 w-full rounded-md" />
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </>
    );
  }

  if (loadError) {
    return (
      <>
        <SchemaNotFound
          onGoBack={onBack}
          showGoBackButton={!!onBack}
          showHomeButton={false}
          onRefresh={onRefreshSchema}
          refreshing={refreshing}
        />
      </>
    );
  }

  if (!schema) {
    return null;
  }

  return (
    <>
      <div className="space-y-6 max-w-7xl mx-auto">
        {/* Display API response messages if available */}
        {apiResponse && (
          <MessageBoxContainer
            response={apiResponse}
            variant={apiResponse.success ? 'success' : 'error'}
            dismissible
            onDismiss={onClearResponse}
          />
        )}
        {saveFeedback && (
          <FormAlert
            type={saveFeedback.type}
            message={saveFeedback.message}
            dismissible
            onDismiss={() => setSaveFeedback(null)}
          />
        )}
        <SchemaActions
          onBack={onBack ? () => requestLeave(onBack) : undefined}
          onSave={canSave ? handleSave : undefined}
          onReset={canSave ? () => setShowResetDialog(true) : undefined}
          onPreview={handleOpenPreview}
          viewSchemaListUrl={
            schemaId && !hasUnsavedChanges ? `/page/${schemaId}` : undefined
          }
          onViewSchemaList={
            onViewSchemaList ? () => requestLeave(onViewSchemaList) : undefined
          }
          hasUnsavedChanges={hasUnsavedChanges}
          unsavedChangesLabel={unsavedChangesLabel}
          saving={saving}
          saveDisabled={
            !hasUnsavedChanges || (isFullEdit && hasIncompleteContentTypesInSchema)
          }
          saveDisabledReason={
            isFullEdit && hasIncompleteContentTypesInSchema
              ? getT(TRANSLATION_KEYS.SCHEMA_CONTENT_TYPE_INCOMPLETE_SAVE_BLOCKED, language, defaultLang)
              : undefined
          }
          backLabel={getT(TRANSLATION_KEYS.SCHEMA_BUTTON_BACK_TO_SCHEMAS, language, defaultLang)}
          saveLabel={getT(TRANSLATION_KEYS.SCHEMA_BUTTON_SAVE_SCHEMA, language, defaultLang)}
          resetLabel={getT(TRANSLATION_KEYS.BUTTON_RESET, language, defaultLang)}
          viewSchemaListLabel={getT(TRANSLATION_KEYS.BUTTON_VIEW_LIST, language, defaultLang)}
          previewLabel={getT(TRANSLATION_KEYS.SCHEMA_CONTENT_TYPE_PREVIEW_FORM, language, defaultLang)}
          onEditWithAi={isFullEdit ? () => setIsAiDialogOpen(true) : undefined}
          editWithAiLabel={getT(TRANSLATION_KEYS.SCHEMA_EDIT_WITH_AI, language, defaultLang)}
          onRefresh={
            onRefreshSchema ? () => requestLeave(() => void onRefreshSchema()) : undefined
          }
          refreshing={refreshing}
          refreshLabel={getT(TRANSLATION_KEYS.BUTTON_REFRESH, language, defaultLang)}
        />

        <FormTabs value={activeTab} onValueChange={setActiveTab}>
          <FormTabsList
            withScrollArea={false}
            className="grid h-auto w-full max-w-none grid-cols-2 select-none gap-2 overflow-hidden border border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-slate-900/40 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-8 [&>*]:min-w-0 [&>*]:w-full [&>*]:shrink"
          >
            <FormTabsTrigger
              value="general"
              className="gap-1.5 px-2.5 py-1.5 text-[11px] font-medium leading-snug sm:px-3"
            >
              <Settings className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">{getT(TRANSLATION_KEYS.SCHEMA_TAB_GENERAL, language, defaultLang)}</span>
            </FormTabsTrigger>
            <FormTabsTrigger
              value="security"
              className="gap-1.5 px-2.5 py-1.5 text-[11px] font-medium leading-snug sm:px-3"
            >
              <Shield className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">{getT(TRANSLATION_KEYS.SCHEMA_TAB_SECURITY, language, defaultLang)}</span>
            </FormTabsTrigger>
            <FormTabsTrigger
              value="sections"
              className="gap-1.5 px-2.5 py-1.5 text-[11px] font-medium leading-snug sm:px-3"
            >
              <Layers className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">{getT(TRANSLATION_KEYS.SCHEMA_TAB_SECTIONS, language, defaultLang)}</span>
            </FormTabsTrigger>
            <FormTabsTrigger
              value="card"
              className="gap-1.5 px-2.5 py-1.5 text-[11px] font-medium leading-snug sm:px-3"
            >
              <Layout className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">{getT(TRANSLATION_KEYS.SCHEMA_TAB_CARD_METADATA, language, defaultLang)}</span>
            </FormTabsTrigger>
            <FormTabsTrigger
              value="detail"
              className="gap-1.5 px-2.5 py-1.5 text-[11px] font-medium leading-snug sm:px-3"
            >
              <FileText className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">{getT(TRANSLATION_KEYS.SCHEMA_TAB_DETAIL_PAGE, language, defaultLang)}</span>
            </FormTabsTrigger>
            <FormTabsTrigger
              value="default-views"
              className="gap-1.5 px-2.5 py-1.5 text-[11px] font-medium leading-snug sm:px-3"
            >
              <Eye className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">
                {getT(TRANSLATION_KEYS.SCHEMA_TAB_DEFAULT_VIEWS, language, defaultLang)}
              </span>
            </FormTabsTrigger>
            <FormTabsTrigger
              value="advanced-json"
              className="gap-1.5 px-2.5 py-1.5 text-[11px] font-medium leading-snug sm:px-3"
            >
              <Braces className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate hidden lg:inline">JSON</span>
            </FormTabsTrigger>
            <FormTabsTrigger
              value="advanced-genora"
              className="gap-1.5 px-2.5 py-1.5 text-[11px] font-medium leading-snug sm:px-3"
            >
              <FileCode2 className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate hidden lg:inline">Genora</span>
            </FormTabsTrigger>
          </FormTabsList>

          <FormTabsContent value="general" className="space-y-4">
            <SchemaBuilderTabLock locked={!isTabEditable('general')}>
              <GeneralInfoTab
                schema={schema}
                onUpdate={updateSchema}
                readonly={!isTabEditable('general')}
              />
            </SchemaBuilderTabLock>
          </FormTabsContent>

          <FormTabsContent value="security" className="space-y-4">
            <SecurityTab
              schema={schema}
              onUpdate={updateSchema}
              readonly={!isTabEditable('security')}
            />
          </FormTabsContent>

          <FormTabsContent value="sections" className="space-y-4">
            <SchemaBuilderTabLock locked={!isTabEditable('sections')} allowInspect>
              <SectionsTab
                viewOnly={!isTabEditable('sections')}
                sections={schema.sections || []}
                wizards={schema.wizards ?? []}
                getFieldsForSection={getFieldsForSection}
                expandedSections={expandedSections}
                onToggleSection={toggleSection}
                onExpandAllSections={expandAllSections}
                onCollapseAllSections={collapseAllSections}
                onAddSection={addSection}
                onUpdateSection={updateSection}
                onDeleteSection={deleteSection}
                onAddField={addField}
                onFieldUpdate={updateField}
                onFieldDelete={deleteField}
                onSectionDragEnd={handleSectionDragEnd}
                onFieldDragEnd={handleFieldDragEnd}
                onUpdateWizards={(wizards) => {
                  if (!isTabEditable('sections')) return;
                  updateSchema({ wizards });
                }}
                currentSchemaId={schema.id}
                listRelationCalculations={schema.listRelationCalculations}
                allSchemaFields={schema.fields ?? []}
                allowDataEntityCode={schema.allowDataEntityCode === true}
              />
            </SchemaBuilderTabLock>
          </FormTabsContent>

          <FormTabsContent value="card" className="space-y-4">
            <SchemaBuilderTabLock locked={!isTabEditable('card')}>
              <CardMetadataTab
                schema={schema}
                onUpdate={(updates) => {
                  if (!isTabEditable('card')) return;
                  updateSchema(updates);
                }}
              />
            </SchemaBuilderTabLock>
          </FormTabsContent>

          <FormTabsContent value="detail" className="space-y-4">
            <SchemaBuilderTabLock locked={!isTabEditable('detail')}>
              <DetailPageMetadataTab
                schema={schema}
                onUpdate={(updates) => {
                  if (!isTabEditable('detail')) return;
                  updateSchema(updates);
                }}
              />
            </SchemaBuilderTabLock>
          </FormTabsContent>

          <FormTabsContent value="default-views" className="space-y-4">
            <SchemaBuilderTabLock locked={!isTabEditable('default-views')}>
              <DefaultViewsTab
                schema={schema}
                onUpdate={(updates) => {
                  if (!isTabEditable('default-views')) return;
                  updateSchema(updates);
                }}
                readonly={!isTabEditable('default-views')}
              />
            </SchemaBuilderTabLock>
          </FormTabsContent>

          <FormTabsContent value="advanced-json" className="space-y-4">
            <SchemaBuilderTabLock locked={!isTabEditable('advanced-json')}>
              <AdvancedJsonTab
                schema={schema}
                onUpdate={(next) => {
                  if (!isTabEditable('advanced-json')) return;
                  setSchema(next);
                }}
                readonly={!isTabEditable('advanced-json')}
              />
            </SchemaBuilderTabLock>
          </FormTabsContent>

          <FormTabsContent value="advanced-genora" className="space-y-4">
            <SchemaBuilderTabLock locked={!isTabEditable('advanced-genora')}>
              <AdvancedGenoraTab schema={schema} />
            </SchemaBuilderTabLock>
          </FormTabsContent>
        </FormTabs>
      </div>

      <ResetDialog
        open={showResetDialog}
        onOpenChange={setShowResetDialog}
        onConfirm={handleReset}
      />

      {deleteConfirm && (
        <DeleteConfirmDialog
          open={!!deleteConfirm}
          onOpenChange={(open) => !open && setDeleteConfirm(null)}
          type={deleteConfirm.type}
          onConfirm={deleteConfirm.onConfirm}
        />
      )}

      {previewSchema && (
        <SchemaFormPreviewModal
          open={previewOpen}
          onClose={handleClosePreview}
          schema={previewSchema}
          hasUnsavedChanges={hasUnsavedChanges}
          previewKey={previewKey}
        />
      )}

      <ConfirmationMessage
        isOpen={showLeaveConfirm}
        onOpenChange={(open) => {
          if (!open) dismissLeaveConfirm();
        }}
        title={leaveConfirmTitle}
        message={leaveConfirmMessage}
        variant="warning"
        showSwipe
        buttons={[
          {
            label: stayLabel,
            variant: 'outline',
            action: dismissLeaveConfirm,
          },
          {
            label: discardLabel,
            variant: 'destructive',
            action: confirmLeave,
          },
        ]}
      />

      {isFullEdit && (
        <EditSchemaWithAiDialog
          isOpen={isAiDialogOpen}
          onClose={() => setIsAiDialogOpen(false)}
          schema={schema}
          onApply={handleAiApply}
        />
      )}
    </>
  );
}

