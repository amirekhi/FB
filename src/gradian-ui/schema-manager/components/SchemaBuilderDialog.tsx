'use client';

import { useState, useEffect } from 'react';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Settings, Layers, Loader2 } from 'lucide-react';
import { FormSchema, FormField, FormSection } from '../types/form-schema';
import { GeneralInfoTab } from './GeneralInfoTab';
import { SectionsTab } from './SectionsTab';
import { ResetDialog } from './ResetDialog';
import { DeleteConfirmDialog } from './DeleteConfirmDialog';
import { DragEndEvent } from '@dnd-kit/core';
import { arrayMove } from '@dnd-kit/sortable';
import { Button } from '@/components/ui/button';
import { SchemaNotFound } from './SchemaNotFound';
import { applyFieldUpdatesWithRename } from '../utils/field-rename-utils';
import { applySectionColumnsChangeToSchemaFields } from '../utils/section-columns-utils';
import { healEmptySectionIds } from '../utils/builder-utils';
import { useLanguageStore } from '@/stores/language.store';
import { getT, getDefaultLanguage } from '@/gradian-ui/shared/utils/translation-utils';
import { TRANSLATION_KEYS } from '@/gradian-ui/shared/translations';

interface SchemaBuilderDialogProps {
  schemaId: string;
  fetchSchema: (id: string) => Promise<FormSchema>;
  saveSchema: (id: string, schema: FormSchema) => Promise<void>;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Inspect the related schema without persisting changes. */
  readonly?: boolean;
}

export function SchemaBuilderDialog({
  schemaId,
  fetchSchema,
  saveSchema,
  open,
  onOpenChange,
  readonly = false,
}: SchemaBuilderDialogProps) {
  const language = useLanguageStore((s) => s.language) ?? getDefaultLanguage();
  const defaultLang = getDefaultLanguage();
  const t = (key: string) => getT(key, language, defaultLang);
  const [schema, setSchema] = useState<FormSchema | null>(null);
  const [originalSchema, setOriginalSchema] = useState<FormSchema | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [activeTab, setActiveTab] = useState('general');
  const [expandedSections, setExpandedSections] = useState<Set<string>>(() => new Set());
  const [showResetDialog, setShowResetDialog] = useState(false);
  const [deleteConfirm, setDeleteConfirm] = useState<{ type: 'field' | 'section'; id: string; onConfirm: () => void } | null>(null);
  const [loadError, setLoadError] = useState(false);

  useEffect(() => {
    if (open && schemaId) {
      loadSchema(schemaId);
    }
  }, [open, schemaId]);

  const loadSchema = async (id: string) => {
    try {
      setLoading(true);
      setLoadError(false);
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
    if (readonly || !schema || !schemaId) return;

    try {
      setSaving(true);
      await saveSchema(schemaId, schema);
      setOriginalSchema(JSON.parse(JSON.stringify(schema))); // Update original schema
      alert('Schema saved successfully!');
    } catch (error) {
      console.error('Error saving schema:', error);
      alert('Error saving schema');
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

  const updateSchema = (updates: Partial<FormSchema>) => {
    if (!schema) return;
    setSchema({ ...schema, ...updates });
  };

  const addSection = (wizardId?: string) => {
    if (!schema) return;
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

  const updateSection = (sectionId: string, updates: Partial<FormSection>) => {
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
    if (!schema) return;
    setSchema({
      ...schema,
      sections: schema.sections.map(s => 
        s.id === sectionId ? { ...s, inactive: true } : s
      ),
      fields: schema.fields.map(f => 
        f.sectionId === sectionId ? { ...f, inactive: true } : f
      )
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
    if (!schema) return;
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

  const updateField = (fieldId: string, updates: Partial<FormField>) => {
    if (!schema) return;
    setSchema(prev => {
      if (!prev) return prev;
      return {
        ...prev,
        fields: applyFieldUpdatesWithRename(prev.fields, fieldId, updates),
      };
    });
  };

  const deleteField = (fieldId: string) => {
    if (!schema) return;
    setSchema({
      ...schema,
      fields: schema.fields.map(f => 
        f.id === fieldId ? { ...f, inactive: true } : f
      )
    });
  };

  const handleSectionDragEnd = (event: DragEndEvent) => {
    if (!schema) return;
    const { active, over } = event;
    if (!over || active.id === over.id) return;

    const oldIndex = schema.sections.findIndex(s => s.id === active.id);
    const newIndex = schema.sections.findIndex(s => s.id === over.id);

    if (oldIndex !== -1 && newIndex !== -1) {
      const reorderedSections = arrayMove(schema.sections, oldIndex, newIndex).map(
        (section, index) => ({
          ...section,
          order: index,
        }),
      );
      setSchema({ ...schema, sections: reorderedSections });
    }
  };

  const handleFieldDragEnd = (event: DragEndEvent, sectionId: string) => {
    if (!schema) return;
    const { active, over } = event;
    if (!over || active.id === over.id) return;

    const sectionFields = schema.fields
      .filter(f => f.sectionId === sectionId)
      .sort((a, b) => (a.order || 0) - (b.order || 0));

    const oldIndex = sectionFields.findIndex(f => f.id === active.id);
    const newIndex = sectionFields.findIndex(f => f.id === over.id);

    if (oldIndex !== -1 && newIndex !== -1) {
      const reordered = arrayMove(sectionFields, oldIndex, newIndex);
      reordered.forEach((field, idx) => {
        updateField(field.id, { order: idx + 1 });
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

  if (loading) {
    return (
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="w-[95vw] sm:w-full max-w-7xl max-h-[90vh] flex flex-col p-0">
          <DialogHeader className="px-6 pt-6 pb-4 border-b shrink-0">
            <DialogTitle>Loading Schema</DialogTitle>
            <DialogDescription>Please wait while we load the schema...</DialogDescription>
          </DialogHeader>
          <div className="flex items-center justify-center py-20 flex-1">
            <Loader2 className="h-8 w-8 animate-spin text-violet-600" />
          </div>
        </DialogContent>
      </Dialog>
    );
  }

  if (loadError) {
    return (
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="w-[95vw] sm:w-full max-w-7xl max-h-[90vh] flex flex-col p-0">
          <DialogHeader className="px-6 pt-6 pb-4 border-b shrink-0">
            <DialogTitle>{t(TRANSLATION_KEYS.SCHEMA_NOT_FOUND)}</DialogTitle>
            <DialogDescription>{t(TRANSLATION_KEYS.SCHEMA_NOT_FOUND_DESCRIPTION)}</DialogDescription>
          </DialogHeader>
          <div className="flex-1 overflow-y-auto px-6 pb-6">
            <SchemaNotFound showHomeButton={false} />
          </div>
        </DialogContent>
      </Dialog>
    );
  }

  if (!schema) {
    return null;
  }

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="w-[95vw] sm:w-full max-w-7xl max-h-[90vh] flex flex-col p-0">
          <DialogHeader className="px-6 pt-6 pb-4 border-b shrink-0">
            <DialogTitle>{schema.plural_name || 'Schema Builder'}</DialogTitle>
            <DialogDescription>
              Edit and configure the schema structure, fields, and sections
            </DialogDescription>
          </DialogHeader>
          <div className="px-6 py-4 space-y-6 overflow-y-auto flex-1">
            <div className="flex justify-end gap-2">
              {readonly ? null : (
                <>
              <Button variant="outline" onClick={() => setShowResetDialog(true)} className="text-xs">
                Reset
              </Button>
              <Button onClick={handleSave} disabled={saving} className="text-xs">
                {saving ? 'Saving...' : 'Save Changes'}
              </Button>
                </>
              )}
            </div>

            <Tabs value={activeTab} onValueChange={setActiveTab}>
            <TabsList className="grid w-full grid-cols-2 h-auto gap-2 rounded-xl border border-slate-200 bg-slate-50 p-1 dark:border-slate-800 dark:bg-slate-900/40 select-none">
              <TabsTrigger
                value="general"
                className="text-xs sm:text-sm rounded-lg py-2 px-3 text-slate-600 transition-colors data-[state=active]:bg-white data-[state=active]:text-violet-600 data-[state=active]:shadow-sm dark:text-slate-300 dark:data-[state=active]:bg-slate-800 dark:data-[state=active]:text-white"
              >
                  <Settings className="h-4 w-4 me-1 sm:me-2" />
                  <span className="truncate">General</span>
                </TabsTrigger>
              <TabsTrigger
                value="sections"
                className="text-xs sm:text-sm rounded-lg py-2 px-3 text-slate-600 transition-colors data-[state=active]:bg-white data-[state=active]:text-violet-600 data-[state=active]:shadow-sm dark:text-slate-300 dark:data-[state=active]:bg-slate-800 dark:data-[state=active]:text-white"
              >
                  <Layers className="h-4 w-4 me-1 sm:me-2" />
                  <span className="truncate hidden sm:inline">Sections & Fields</span>
                  <span className="truncate sm:hidden">Fields</span>
                </TabsTrigger>
              </TabsList>

              <TabsContent value="general" className="space-y-4 mt-4">
                <GeneralInfoTab
                  schema={schema}
                  onUpdate={updateSchema}
                  readonly={readonly}
                />
              </TabsContent>

              <TabsContent value="sections" className="space-y-4 mt-4">
                <SectionsTab
                  sections={schema.sections}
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
                  onUpdateWizards={
                    readonly
                      ? undefined
                      : (wizards) => updateSchema({ wizards })
                  }
                  currentSchemaId={schema.id}
                  listRelationCalculations={schema.listRelationCalculations}
                  allSchemaFields={schema.fields ?? []}
                  allowDataEntityCode={schema.allowDataEntityCode === true}
                  viewOnly={readonly}
                />
              </TabsContent>
            </Tabs>
          </div>
        </DialogContent>
      </Dialog>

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
    </>
  );
}

