'use client';

import { useState, useRef } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { TextInput, Textarea, AddButtonFull, IconInput } from '@/gradian-ui/form-builder/form-elements';
import { getT, getDefaultLanguage, resolveFromTranslationsArray, isTranslationArray } from '@/gradian-ui/shared/utils/translation-utils';
import { useLanguageStore } from '@/stores/language.store';
import { TRANSLATION_KEYS } from '@/gradian-ui/shared/translations';
import type { FormWizard } from '../types/form-schema';
import { generateSchemaId } from '../utils/schema-form';
import {
  DndContext,
  PointerSensor,
  KeyboardSensor,
  closestCenter,
  useSensor,
  useSensors,
  DragEndEvent,
} from '@dnd-kit/core';
import {
  SortableContext,
  arrayMove,
  useSortable,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { DND_POINTER_SENSOR_OPTIONS } from '@/gradian-ui/shared/utils/dnd-kit-sensors';
import { IconRenderer } from '@/gradian-ui/shared/utils/icon-renderer';
import { Pencil, Trash2, GripVertical } from 'lucide-react';

interface WizardsTabProps {
  wizards: FormWizard[];
  onUpdate: (wizards: FormWizard[]) => void;
}

interface SortableWizardRowProps {
  wizard: FormWizard;
  children: React.ReactNode;
}

function SortableWizardRow({ wizard, children }: SortableWizardRowProps) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: wizard.id });
  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.6 : 1,
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={`rounded-xl border bg-white dark:bg-slate-900/50 p-4 ${
        isDragging
          ? 'border-violet-400 shadow-lg ring-2 ring-violet-400 dark:border-violet-500'
          : 'border-slate-200 dark:border-slate-700'
      }`}
    >
      <div className="flex items-start gap-3">
        <button
          {...attributes}
          {...listeners}
          className="cursor-grab active:cursor-grabbing text-slate-400 dark:text-slate-500 hover:text-slate-600 dark:hover:text-slate-300 mt-1"
          title="Drag to reorder"
          aria-label="Drag to reorder wizard"
        >
          <GripVertical className="h-4 w-4" />
        </button>
        <div className="flex-1 min-w-0">{children}</div>
      </div>
    </div>
  );
}

export function WizardsTab({ wizards, onUpdate }: WizardsTabProps) {
  const language = useLanguageStore((s) => s.language) || getDefaultLanguage();
  const defaultLang = getDefaultLanguage();
  const safeWizards = wizards ?? [];
  const [editingId, setEditingId] = useState<string | null>(null);
  const [tempWizard, setTempWizard] = useState<FormWizard | null>(null);
  const wizardIdSeed = useRef(0);
  const sensors = useSensors(
    useSensor(PointerSensor, DND_POINTER_SENSOR_OPTIONS),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  );

  const labelAddWizard = getT(TRANSLATION_KEYS.SCHEMA_LABEL_ADD_WIZARD, language, defaultLang);
  const sectionLabelTitle = getT(TRANSLATION_KEYS.SECTION_LABEL_TITLE, language, defaultLang);
  const sectionLabelDesc = getT(TRANSLATION_KEYS.SECTION_LABEL_DESCRIPTION, language, defaultLang);
  const buttonCancel = getT(TRANSLATION_KEYS.BUTTON_CANCEL, language, defaultLang);
  const buttonSave = getT(TRANSLATION_KEYS.BUTTON_SAVE, language, defaultLang);

  const handleAdd = () => {
    wizardIdSeed.current += 1;
    const newWizard: FormWizard = {
      id: `wizard-${safeWizards.length + 1}-${wizardIdSeed.current}`,
      title: [{ [defaultLang]: 'New step' }],
      order: safeWizards.length,
      icon: 'Circle',
    };
    onUpdate([...safeWizards, newWizard]);
    setTempWizard(newWizard);
    setEditingId(newWizard.id);
  };

  const handleEdit = (w: FormWizard) => {
    setTempWizard({ ...w });
    setEditingId(w.id);
  };

  const handleSaveEdit = () => {
    if (!tempWizard) return;
    onUpdate(safeWizards.map((w) => (w.id === tempWizard.id ? tempWizard : w)));
    setTempWizard(null);
    setEditingId(null);
  };

  const handleCancelEdit = () => {
    setTempWizard(null);
    setEditingId(null);
  };

  const handleDelete = (id: string) => {
    onUpdate(safeWizards.filter((w) => w.id !== id));
    if (editingId === id) {
      setTempWizard(null);
      setEditingId(null);
    }
  };

  const sortedWizards = [...safeWizards].sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
  const wizardDragTitle = getT(TRANSLATION_KEYS.SECTION_TITLE_DRAG_TO_REORDER, language, defaultLang);

  const handleWizardDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;

    const oldIndex = sortedWizards.findIndex((wizard) => wizard.id === active.id);
    const newIndex = sortedWizards.findIndex((wizard) => wizard.id === over.id);
    if (oldIndex === -1 || newIndex === -1) return;

    const reordered = arrayMove(sortedWizards, oldIndex, newIndex).map((wizard, index) => ({
      ...wizard,
      order: index,
    }));
    onUpdate(reordered);
  };

  return (
    <Card className="border border-slate-200 dark:border-slate-700 rounded-2xl bg-slate-50 dark:bg-slate-800/30 overflow-visible">
      <CardHeader className="pb-4">
        <CardTitle className="text-base">
          {getT(TRANSLATION_KEYS.SCHEMA_TAB_WIZARDS, language, defaultLang)}
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <DndContext
          sensors={sensors}
          collisionDetection={closestCenter}
          onDragEnd={handleWizardDragEnd}
        >
          <SortableContext items={sortedWizards.map((wizard) => wizard.id)} strategy={verticalListSortingStrategy}>
            <div className="space-y-4">
              {sortedWizards.map((wizard) => (
                <SortableWizardRow key={wizard.id} wizard={wizard}>
                  <div className="space-y-4">
                    {editingId === wizard.id && tempWizard ? (
                      <>
                        <TextInput
                          config={{ name: 'wizard-title', label: sectionLabelTitle }}
                          value={tempWizard.title}
                          onChange={(value) => {
                            if (isTranslationArray(value)) {
                              setTempWizard((prev) => prev ? { ...prev, title: value } : null);
                            } else if (typeof value === 'string') {
                              setTempWizard((prev) => prev ? { ...prev, title: [{ [defaultLang]: value }] } : null);
                            }
                          }}
                          allowTranslation
                          language={language}
                          defaultLanguage={defaultLang}
                        />
                        <Textarea
                          config={{ name: 'wizard-description', label: sectionLabelDesc }}
                          value={Array.isArray(tempWizard.description) ? tempWizard.description : (tempWizard.description ? [{ [defaultLang]: String(tempWizard.description) }] : [])}
                          onChange={(value) => {
                            if (isTranslationArray(value)) {
                              setTempWizard((prev) => prev ? { ...prev, description: value } : null);
                            } else if (typeof value === 'string') {
                              setTempWizard((prev) => prev ? { ...prev, description: [{ [defaultLang]: value }] } : null);
                            }
                          }}
                          allowTranslation
                          language={language}
                          defaultLanguage={defaultLang}
                          rows={2}
                        />
                        <IconInput
                          config={{ name: 'wizard-icon', label: getT(TRANSLATION_KEYS.SCHEMA_LABEL_ICON, language, defaultLang) }}
                          value={tempWizard.icon ?? ''}
                          onChange={(value) => setTempWizard((prev) => prev ? { ...prev, icon: value } : null)}
                        />
                        <div className="flex gap-2">
                          <Button variant="outline" size="sm" onClick={handleCancelEdit}>
                            {buttonCancel}
                          </Button>
                          <Button size="sm" onClick={handleSaveEdit}>
                            {buttonSave}
                          </Button>
                        </div>
                      </>
                    ) : (
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          {wizard.icon && (
                            <IconRenderer
                              iconName={wizard.icon}
                              className="h-4 w-4 shrink-0 text-violet-600 dark:text-violet-300"
                            />
                          )}
                          <span className="font-medium text-slate-900 dark:text-slate-100 truncate">
                            {resolveFromTranslationsArray(wizard.title, language, defaultLang) || wizard.id}
                          </span>
                        </div>
                        <div className="flex gap-1">
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8"
                            title={wizardDragTitle}
                            onClick={() => handleEdit(wizard)}
                          >
                            <Pencil className="h-4 w-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8 text-red-600 hover:text-red-700"
                            onClick={() => handleDelete(wizard.id)}
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </div>
                    )}
                  </div>
                </SortableWizardRow>
              ))}
            </div>
          </SortableContext>
        </DndContext>
        <AddButtonFull
          label={labelAddWizard}
          onClick={handleAdd}
          iconSize="w-4 h-4"
          textSize="text-xs"
          className="px-3 py-2 rounded-xl"
        />
      </CardContent>
    </Card>
  );
}
