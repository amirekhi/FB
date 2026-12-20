'use client';

import { useState, useEffect } from 'react';
import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import type { DragEndEvent } from '@dnd-kit/core';
import { Card, CardHeader, CardTitle } from '@/components/ui/card';
import { ButtonMinimal, Badge } from '@/gradian-ui/form-builder/form-elements';
import { Button } from '@/components/ui/button';
import { GripVertical, Trash2, Edit, Pencil } from 'lucide-react';
import { FormSection, FormSchema, FormWizard } from '../types/form-schema';
import type { RelationCalculationSpec } from '@/gradian-ui/shared/types/relation-calculation-spec';
import { SectionEditor } from './SectionEditor';
import { SchemaBuilderDialog } from './SchemaBuilderDialog';
import { config } from '@/lib/config';
import { cacheSchemaClientSide } from '@/gradian-ui/schema-manager/utils/schema-client-cache';
import { prepareSchemaSyncPayloadAsync } from '@/gradian-ui/schema-manager/utils/builder-utils';
import { getSchemaWithClientCache } from '@/gradian-ui/schema-manager/utils/client-schema-cache';
import { useQueryClient } from '@tanstack/react-query';
import { getT, getDefaultLanguage } from '@/gradian-ui/shared/utils/translation-utils';
import { useLanguageStore } from '@/stores/language.store';
import { TRANSLATION_KEYS } from '@/gradian-ui/shared/translations';
import { getSectionTranslatedTitle, getSectionTranslatedDescription } from '@/gradian-ui/schema-manager/utils/schema-utils';
import { cn } from '@/gradian-ui/shared/utils';

export interface SortableSectionProps {
  section: FormSection;
  children: React.ReactNode;
  isExpanded: boolean;
  onToggle: () => void;
  onDelete: () => void;
  onUpdate: (updates: Partial<FormSection>) => void;
  fields: any[];
  sections: FormSection[];
  wizards?: FormWizard[];
  onAddField: (sectionId?: string) => void; // Optional sectionId - will use current section if not provided
  onFieldUpdate: (fieldId: string, updates: any) => void;
  onFieldDelete: (fieldId: string) => void;
  onFieldMove?: (fieldId: string, direction: 'up' | 'down') => void;
  onFieldDragEnd?: (event: DragEndEvent, sectionId: string) => void;
  config?: any;
  currentSchemaId?: string;
  listRelationCalculations?: RelationCalculationSpec[];
  isIncomplete?: boolean;
  allSchemaFields?: FormSchema['fields'];
  allowDataEntityCode?: boolean;
  viewOnly?: boolean;
}

export function SortableSection({ 
  section, 
  children, 
  isExpanded, 
  onToggle, 
  onDelete,
  onUpdate,
  fields,
  sections,
  wizards = [],
  onAddField,
  onFieldUpdate,
  onFieldDelete,
  onFieldMove,
  onFieldDragEnd,
  config,
  currentSchemaId,
  listRelationCalculations,
  isIncomplete = false,
  allSchemaFields = [],
  allowDataEntityCode = false,
  viewOnly = false,
}: SortableSectionProps) {
  const [showDialog, setShowDialog] = useState(false);
  const [showSchemaDialog, setShowSchemaDialog] = useState(false);
  const [targetSchemaName, setTargetSchemaName] = useState<string | null>(null);
  const [targetSchemaId, setTargetSchemaId] = useState<string | null>(null);
  const queryClient = useQueryClient();
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: section.id, disabled: viewOnly });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
  };

  // Check if section is relation-based and fetch target schema name
  useEffect(() => {
    const targetSchema = section.repeatingConfig?.targetSchema;
    const isRelationBased = section.isRepeatingSection && targetSchema;
    
    if (isRelationBased && targetSchema) {
      setTargetSchemaId(targetSchema); // Set immediately so dialog can render
      const fetchTargetSchemaName = async () => {
        try {
          const schema = await getSchemaWithClientCache(targetSchema);
          if (schema && schema.id) {
            await cacheSchemaClientSide(schema, { queryClient, persist: false });
            setTargetSchemaName(schema.plural_name || schema.singular_name || targetSchema);
            return;
          }
        } catch (error) {
          console.error('Error fetching target schema:', error);
        }
        // Fallback to schema ID if fetch fails
        setTargetSchemaName(targetSchema || null);
      };
      fetchTargetSchemaName();
    } else {
      setTargetSchemaName(null);
      setTargetSchemaId(null);
    }
  }, [section.isRepeatingSection, section.repeatingConfig?.targetSchema, queryClient]);

  const isInactive = section.inactive;
  const language = useLanguageStore((s) => s.language) || getDefaultLanguage();
  const defaultLang = getDefaultLanguage();
  const labelEditSection = getT(TRANSLATION_KEYS.SECTION_EDIT_TITLE, language, defaultLang);
  const labelUntitledSection = getT(TRANSLATION_KEYS.SCHEMA_LABEL_UNTITLED_SECTION, language, defaultLang);
  const labelFieldSingular = getT(TRANSLATION_KEYS.SCHEMA_LABEL_FIELD_COUNT, language, defaultLang);
  const labelFieldsPlural = getT(TRANSLATION_KEYS.SCHEMA_LABEL_FIELDS_COUNT, language, defaultLang);
  const labelInactive = getT(TRANSLATION_KEYS.LABEL_INACTIVE, language, defaultLang);
  const labelIncomplete = getT(TRANSLATION_KEYS.FIELD_LABEL_INCOMPLETE, language, defaultLang);
  const badgeRepeating = getT(TRANSLATION_KEYS.SECTION_BADGE_REPEATING, language, defaultLang);
  const titleDragToReorder = getT(TRANSLATION_KEYS.SECTION_TITLE_DRAG_TO_REORDER, language, defaultLang);
  const sectionTitleResolved = getSectionTranslatedTitle(section, language, section.title || labelUntitledSection);
  const sectionDescriptionResolved = getSectionTranslatedDescription(section, language, section.description ?? '');

  return (
    <>
      <div ref={setNodeRef} style={style} className="relative w-full min-w-0 max-w-full">
        <Card
          className={cn(
            'w-full min-w-0 max-w-full border hover:shadow-sm transition-all duration-200',
            isDragging
              ? 'border-violet-400 shadow-lg ring-2 ring-violet-400 bg-slate-100 dark:bg-slate-800'
              : isInactive
                ? 'border-slate-300 dark:border-slate-700 bg-slate-100/70 dark:bg-slate-800/30 opacity-60'
                : isIncomplete
                  ? 'border-amber-300 dark:border-amber-500 bg-amber-50/50 dark:bg-amber-500/10 ring-1 ring-amber-200 dark:ring-amber-500/40'
                  : 'border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800/70',
          )}
        >
          <CardHeader className="pb-4">
            <div className="flex items-center justify-between gap-3 flex-wrap">
              <div className="flex items-start gap-3 min-w-0 flex-1">
                {viewOnly ? null : (
                <button
                  {...attributes}
                  {...listeners}
                  className={`cursor-grab active:cursor-grabbing transition-colors mt-1 ${
                    isInactive
                      ? 'text-slate-300 dark:text-slate-600'
                      : 'text-slate-400 dark:text-slate-500 hover:text-slate-600 dark:hover:text-slate-300'
                  }`}
                  title={titleDragToReorder}
                >
                  <GripVertical className="h-4 w-4" />
                </button>
                )}
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <CardTitle
                      className={`text-sm font-semibold truncate ${
                      isInactive 
                        ? 'text-slate-500 dark:text-slate-400' 
                        : isIncomplete 
                          ? 'text-amber-700 dark:text-amber-400' 
                          : 'text-slate-900 dark:text-slate-100'
                      }`}
                    >
                      {sectionTitleResolved}
                    </CardTitle>
                    {/* Don't show badge for repeating sections when field count is 0 */}
                    {!(section.isRepeatingSection && fields.length === 0) && (
                      <Badge
                        variant="secondary"
                        className="text-[10px] px-1.5 py-0 bg-violet-100 text-violet-700 dark:bg-violet-500/20 dark:text-violet-100"
                      >
                        {fields.length} {fields.length === 1 ? labelFieldSingular : labelFieldsPlural}
                      </Badge>
                    )}
                    {isInactive && (
                      <Badge variant="secondary" className="text-[10px] px-1.5 py-0 bg-slate-300 text-slate-600 dark:bg-slate-700 dark:text-slate-200">
                        {labelInactive}
                      </Badge>
                    )}
                    {isIncomplete && !isInactive && (
                      <Badge variant="warning" size="sm" className="text-[10px] px-1.5 py-0">
                        {labelIncomplete}
                      </Badge>
                    )}
                    {section.isRepeatingSection && (
                      <Badge variant="primary" size="sm" className="text-[10px] px-1.5 py-0">
                        {badgeRepeating}
                      </Badge>
                    )}
                    {targetSchemaName && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          e.preventDefault();
                          if (targetSchemaId) {
                            setShowSchemaDialog(true);
                          }
                        }}
                        className="shrink-0 focus:outline-none focus:ring-2 focus:ring-blue-400 rounded-full"
                      >
                        <Badge 
                          variant="primary" 
                          size="sm" 
                          className="cursor-pointer hover:bg-blue-200 dark:hover:bg-blue-500/30 transition-colors"
                        >
                          {targetSchemaName}
                        </Badge>
                      </button>
                    )}
                  </div>
                  {sectionDescriptionResolved && (
                    <p className="mt-2 text-xs text-slate-500 dark:text-slate-400 truncate">
                      {sectionDescriptionResolved}
                    </p>
                  )}
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setShowDialog(true)}
                >
                  <Pencil className="h-3 w-3 me-2" />
                  {labelEditSection}
                </Button>
                {viewOnly ? null : (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={onDelete}
                  className="text-red-600 hover:text-red-700"
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
                )}
              </div>
            </div>
          </CardHeader>
        </Card>
      </div>

      {showDialog && (
        <SectionEditor
          section={section}
          fields={fields}
          onUpdate={onUpdate}
          onDelete={() => {
            setShowDialog(false);
            onDelete();
          }}
          onAddField={(sectionId) => onAddField(sectionId || section.id)}
          onFieldUpdate={onFieldUpdate}
          onFieldDelete={onFieldDelete}
          onFieldMove={onFieldMove}
          sections={sections}
          wizards={wizards}
          config={config}
          currentSchemaId={currentSchemaId}
          listRelationCalculations={listRelationCalculations}
          allSchemaFields={allSchemaFields}
          allowDataEntityCode={allowDataEntityCode}
          viewOnly={viewOnly}
          onClose={() => setShowDialog(false)}
        />
      )}

      {targetSchemaId ? (
        <SchemaBuilderDialog
          schemaId={targetSchemaId}
          fetchSchema={async (id: string) => {
            const apiBasePath = config?.schemaApi?.basePath || '/api/schemas';
            const response = await fetch(`${apiBasePath}/${id}`);
            const result = await response.json();
            if (result.success) {
              return result.data;
            } else {
              throw new Error('Failed to fetch schema');
            }
          }}
          saveSchema={async (id: string, schema: FormSchema) => {
            const apiBasePath = config?.schemaApi?.basePath || '/api/schemas';
            const { id: _schemaId, ...payload } = await prepareSchemaSyncPayloadAsync(schema, {
              apiBasePath,
            });
            const response = await fetch(`${apiBasePath}/${id}`, {
              method: 'PUT',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify(payload),
            });
            const result = await response.json();
            if (!result.success) {
              throw new Error('Failed to save schema');
            }
          }}
          open={showSchemaDialog}
          onOpenChange={setShowSchemaDialog}
          readonly={viewOnly}
        />
      ) : null}
    </>
  );
}

