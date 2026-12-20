'use client';

import { FormSection, FormField } from '../types/form-schema';
import { AddButtonFull } from '@/gradian-ui/form-builder/form-elements';
import { SortableField } from './SortableField';
import { FieldEditorContent } from './FieldEditorContent';
import { getT, getDefaultLanguage } from '@/gradian-ui/shared/utils/translation-utils';
import { useLanguageStore } from '@/stores/language.store';
import { TRANSLATION_KEYS } from '@/gradian-ui/shared/translations';
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  DragEndEvent,
} from '@dnd-kit/core';
import {
  SortableContext,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { DND_POINTER_SENSOR_OPTIONS } from '@/gradian-ui/shared/utils/dnd-kit-sensors';

interface SectionFieldsProps {
  section: FormSection;
  fields: FormField[];
  sections: FormSection[];
  onAddField: () => void;
  onFieldUpdate: (fieldId: string, updates: Partial<FormField>) => void;
  onFieldDelete: (fieldId: string) => void;
  onFieldDragEnd: (event: DragEndEvent, sectionId: string) => void;
}

export function SectionFields({
  section,
  fields,
  sections,
  onAddField,
  onFieldUpdate,
  onFieldDelete,
  onFieldDragEnd
}: SectionFieldsProps) {
  const language = useLanguageStore((s) => s.language) || getDefaultLanguage();
  const defaultLang = getDefaultLanguage();
  const labelFields = getT(TRANSLATION_KEYS.SECTION_LABEL_FIELDS, language, defaultLang);
  const labelAddField = getT(TRANSLATION_KEYS.SCHEMA_LABEL_ADD_FIELD, language, defaultLang);
  const sensors = useSensors(
    useSensor(PointerSensor, DND_POINTER_SENSOR_OPTIONS),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  );

  return (
    <div className="space-y-3 pt-2">
      <div className="flex items-start gap-2">
        <h4 className="text-xs font-semibold text-slate-700 dark:text-slate-300">{labelFields}</h4>
        <span className="inline-flex items-center justify-center px-2 py-0.5 text-xs font-medium rounded-full bg-violet-100 text-violet-700">
          {fields.length}
        </span>
      </div>

      {fields.length > 0 && (
        <DndContext
          sensors={sensors}
          collisionDetection={closestCenter}
          onDragEnd={(e) => onFieldDragEnd(e, section.id)}
        >
          <SortableContext
            items={fields.map(f => f.id)}
            strategy={verticalListSortingStrategy}
          >
            <div className="space-y-2">
              {fields.map((field) => (
                <SortableField key={field.id} id={field.id} isInactive={field.inactive}>
                  <FieldEditorContent
                    field={field}
                    onUpdate={(updates) => onFieldUpdate(field.id, updates)}
                    onDelete={() => onFieldDelete(field.id)}
                    sections={sections}
                  />
                </SortableField>
              ))}
            </div>
          </SortableContext>
        </DndContext>
      )}

      <AddButtonFull
        label={labelAddField}
        onClick={onAddField}
        iconSize="w-4 h-4"
        textSize="text-xs"
        className="px-3 py-2 rounded-xl"
      />
    </div>
  );
}

