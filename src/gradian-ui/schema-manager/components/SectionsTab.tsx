'use client';

import { useState, useMemo, useEffect, useRef, useCallback } from 'react';
import { Button } from '@/components/ui/button';
import { Plus, Pencil, Trash2, GripVertical } from 'lucide-react';
import { FormSection, FormField, FormWizard, FormSchema } from '../types/form-schema';
import type { RelationCalculationSpec } from '@/gradian-ui/shared/types/relation-calculation-spec';
import {
  getT,
  getDefaultLanguage,
  resolveFromTranslationsArray,
  resolveDisplayLabel,
  isTranslationArray,
} from '@/gradian-ui/shared/utils/translation-utils';
import { useLanguageStore } from '@/stores/language.store';
import { TRANSLATION_KEYS } from '@/gradian-ui/shared/translations';
import {
  AddButtonFull,
  Switch,
  TextInput,
  Textarea,
  IconInput,
} from '@/gradian-ui/form-builder/form-elements';
import { IconBox } from '@/gradian-ui/form-builder/form-elements/components/IconBox';
import { SortableSection } from './SortableSection';
import { motion, AnimatePresence } from 'framer-motion';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/components/ui/accordion';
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
  arrayMove,
  useSortable,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { DND_POINTER_SENSOR_OPTIONS } from '@/gradian-ui/shared/utils/dnd-kit-sensors';
import { getEffectiveWizardIdForSection } from '@/gradian-ui/form-builder/utils/content-type-rule-renderer';
import { HierarchyExpandCollapseControls } from '@/gradian-ui/data-display/components/HierarchyExpandCollapseControls';
import { sortSectionsByOrder } from '../utils/builder-utils';
import { cn } from '@/lib/utils';

interface SectionsTabProps {
  sections: FormSection[];
  wizards?: FormWizard[];
  getFieldsForSection: (sectionId: string) => FormField[];
  expandedSections: Set<string>;
  onToggleSection: (sectionId: string) => void;
  onExpandAllSections: (sectionIds: string[]) => void;
  onCollapseAllSections: () => void;
  onAddSection: (wizardId?: string) => void;
  onUpdateSection: (sectionId: string, updates: Partial<FormSection>) => void;
  onDeleteSection: (sectionId: string) => void;
  onAddField: (sectionId: string) => void;
  onFieldUpdate: (fieldId: string, updates: Partial<FormField>) => void;
  onFieldDelete: (fieldId: string) => void;
  onSectionDragEnd: (event: DragEndEvent) => void;
  onFieldDragEnd: (event: DragEndEvent, sectionId: string) => void;
  onUpdateWizards?: (wizards: FormWizard[]) => void;
  currentSchemaId?: string;
  listRelationCalculations?: RelationCalculationSpec[];
  config?: any;
  allSchemaFields?: FormField[];
  allowDataEntityCode?: boolean;
  /** Inspect sections and fields without add, delete, reorder, or save. */
  viewOnly?: boolean;
}

const DEFAULT_WIZARD_ICON = 'Circle';

function resolveWizardTitle(wizard: FormWizard, language: string, defaultLang: string): string {
  const fromArray = resolveFromTranslationsArray(wizard.title, language, defaultLang);
  if (fromArray) return fromArray;
  return resolveDisplayLabel(wizard.title, language, defaultLang) || wizard.id;
}

function SortableWizardAccordionItem({
  wizard,
  wizardSections,
  wizardTitle,
  language,
  defaultLang,
  viewOnly,
  editingId,
  tempWizard,
  setTempWizard,
  onStartEdit,
  onCancelEdit,
  onSaveEdit,
  onDelete,
  onAddSection,
  hasIncompleteSections,
  labelAddSection,
  sectionLabelTitle,
  sectionLabelDesc,
  buttonCancel,
  buttonSave,
  iconLabel,
  dragTitle,
  renderSortableSection,
}: {
  wizard: FormWizard;
  wizardSections: FormSection[];
  wizardTitle: string;
  language: string;
  defaultLang: string;
  viewOnly: boolean;
  editingId: string | null;
  tempWizard: FormWizard | null;
  setTempWizard: React.Dispatch<React.SetStateAction<FormWizard | null>>;
  onStartEdit: (w: FormWizard) => void;
  onCancelEdit: () => void;
  onSaveEdit: () => void;
  onDelete: (id: string) => void;
  onAddSection: (wizardId: string) => void;
  hasIncompleteSections: boolean;
  labelAddSection: string;
  sectionLabelTitle: string;
  sectionLabelDesc: string;
  buttonCancel: string;
  buttonSave: string;
  iconLabel: string;
  dragTitle: string;
  renderSortableSection: (section: FormSection, index: number) => React.ReactNode;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: wizard.id,
    disabled: viewOnly,
  });
  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.7 : 1,
  };

  return (
    <AccordionItem
      ref={setNodeRef}
      style={style}
      value={wizard.id}
      className={cn(
        'rounded-2xl border border-slate-200/90 bg-white/80 shadow-sm dark:border-slate-700 dark:bg-slate-900/40 border-b-0 overflow-visible',
        isDragging && 'relative z-10 ring-2 ring-violet-400 border-violet-400 shadow-lg',
      )}
    >
      <AccordionTrigger
        className="px-4 py-3.5 hover:no-underline [&>svg:last-child]:text-slate-400"
        trailing={
          !viewOnly ? (
            <div className="flex items-center gap-1">
              <button
                type="button"
                {...attributes}
                {...listeners}
                className="cursor-grab active:cursor-grabbing text-slate-400 hover:text-slate-600 dark:text-slate-500 dark:hover:text-slate-300 shrink-0 p-1 rounded-md"
                title={dragTitle}
                aria-label={dragTitle}
              >
                <GripVertical className="h-4 w-4" />
              </button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-8 gap-1 rounded-xl text-xs"
                disabled={hasIncompleteSections}
                onClick={() => onAddSection(wizard.id)}
                title={labelAddSection}
              >
                <Plus className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">{labelAddSection}</span>
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="h-8 w-8"
                onClick={() => onStartEdit(wizard)}
              >
                <Pencil className="h-4 w-4" />
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="h-8 w-8 text-red-600 hover:text-red-700"
                onClick={() => onDelete(wizard.id)}
              >
                <Trash2 className="h-4 w-4" />
              </Button>
            </div>
          ) : null
        }
      >
        <div className="flex min-w-0 flex-1 items-center gap-3 text-start">
          <IconBox
            name={wizard.icon ?? DEFAULT_WIZARD_ICON}
            size="sm"
            variant="flat"
            color="violet"
          />
          <div className="min-w-0 flex-1">
            <span className="block truncate text-sm font-semibold text-slate-800 dark:text-slate-100">
              {wizardTitle}
            </span>
          </div>
          <span className="inline-flex shrink-0 items-center justify-center rounded-full bg-violet-100 px-2 py-0.5 text-[10px] font-medium text-violet-700 dark:bg-violet-500/20 dark:text-violet-100">
            {wizardSections.length}
          </span>
        </div>
      </AccordionTrigger>
      <AccordionContent className="px-4 pb-4 pt-0">
        <div className="space-y-3">
          {editingId === wizard.id && tempWizard ? (
            <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/80 p-3 dark:border-slate-700 dark:bg-slate-800/40">
              <TextInput
                config={{ name: 'wizard-title', label: sectionLabelTitle }}
                value={tempWizard.title}
                onChange={(value) => {
                  if (isTranslationArray(value)) {
                    setTempWizard((prev) => (prev ? { ...prev, title: value } : null));
                  } else if (typeof value === 'string') {
                    setTempWizard((prev) =>
                      prev ? { ...prev, title: [{ [defaultLang]: value }] } : null,
                    );
                  }
                }}
                allowTranslation
                language={language}
                defaultLanguage={defaultLang}
              />
              <Textarea
                config={{ name: 'wizard-description', label: sectionLabelDesc }}
                value={
                  Array.isArray(tempWizard.description)
                    ? tempWizard.description
                    : tempWizard.description
                      ? [{ [defaultLang]: String(tempWizard.description) }]
                      : []
                }
                onChange={(value) => {
                  if (isTranslationArray(value)) {
                    setTempWizard((prev) => (prev ? { ...prev, description: value } : null));
                  } else if (typeof value === 'string') {
                    setTempWizard((prev) =>
                      prev ? { ...prev, description: [{ [defaultLang]: value }] } : null,
                    );
                  }
                }}
                allowTranslation
                language={language}
                defaultLanguage={defaultLang}
                rows={2}
              />
              <IconInput
                config={{ name: 'wizard-icon', label: iconLabel }}
                value={tempWizard.icon ?? ''}
                onChange={(value) =>
                  setTempWizard((prev) => (prev ? { ...prev, icon: value } : null))
                }
              />
              <div className="flex gap-2">
                <Button variant="outline" size="sm" onClick={onCancelEdit}>
                  {buttonCancel}
                </Button>
                <Button size="sm" onClick={onSaveEdit}>
                  {buttonSave}
                </Button>
              </div>
            </div>
          ) : null}

          <SortableContext
            items={wizardSections.map((s) => s.id)}
            strategy={verticalListSortingStrategy}
          >
            <div className="flex w-full min-w-0 max-w-full flex-col gap-3">
              <AnimatePresence mode="popLayout">
                {wizardSections.map((section, index) =>
                  renderSortableSection(section, index),
                )}
              </AnimatePresence>
            </div>
          </SortableContext>

          {!viewOnly ? (
            <AddButtonFull
              label={labelAddSection}
              onClick={() => onAddSection(wizard.id)}
              iconSize="w-4 h-4"
              textSize="text-xs"
              className="px-3 py-2 rounded-xl"
              disabled={hasIncompleteSections}
            />
          ) : null}
        </div>
      </AccordionContent>
    </AccordionItem>
  );
}

export function SectionsTab({
  sections,
  wizards = [],
  getFieldsForSection,
  expandedSections,
  onToggleSection,
  onExpandAllSections,
  onCollapseAllSections,
  onAddSection,
  onUpdateSection,
  onDeleteSection,
  onAddField,
  onFieldUpdate,
  onFieldDelete,
  onSectionDragEnd,
  onFieldDragEnd,
  onUpdateWizards,
  currentSchemaId,
  listRelationCalculations,
  config,
  allSchemaFields = [],
  allowDataEntityCode = false,
  viewOnly = false,
}: SectionsTabProps) {
  const language = useLanguageStore((s) => s.language) || getDefaultLanguage();
  const defaultLang = getDefaultLanguage();
  const labelShowInactive = getT(TRANSLATION_KEYS.SCHEMA_LABEL_SHOW_INACTIVE_SECTIONS, language, defaultLang);
  const titleSectionsAndFields = getT(TRANSLATION_KEYS.SCHEMA_TITLE_SECTIONS_AND_FIELDS, language, defaultLang);
  const labelAddSection = getT(TRANSLATION_KEYS.SCHEMA_LABEL_ADD_SECTION, language, defaultLang);
  const labelAddWizard = getT(TRANSLATION_KEYS.SCHEMA_LABEL_ADD_WIZARD, language, defaultLang);
  const msgCompleteSectionBeforeAdd = getT(TRANSLATION_KEYS.SCHEMA_MSG_COMPLETE_SECTION_BEFORE_ADD, language, defaultLang);
  const sectionLabelTitle = getT(TRANSLATION_KEYS.SECTION_LABEL_TITLE, language, defaultLang);
  const sectionLabelDesc = getT(TRANSLATION_KEYS.SECTION_LABEL_DESCRIPTION, language, defaultLang);
  const buttonCancel = getT(TRANSLATION_KEYS.BUTTON_CANCEL, language, defaultLang);
  const buttonSave = getT(TRANSLATION_KEYS.BUTTON_SAVE, language, defaultLang);
  const iconLabel = getT(TRANSLATION_KEYS.SCHEMA_LABEL_ICON, language, defaultLang);
  const wizardDragTitle = getT(TRANSLATION_KEYS.SECTION_TITLE_DRAG_TO_REORDER, language, defaultLang);

  const sensors = useSensors(
    useSensor(PointerSensor, DND_POINTER_SENSOR_OPTIONS),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    }),
  );

  const safeSections = sections || [];
  const safeWizards = wizards ?? [];
  const sortedWizards = useMemo(
    () => [...safeWizards].sort((a, b) => (a.order ?? 0) - (b.order ?? 0)),
    [safeWizards],
  );
  const hasWizards = sortedWizards.length > 0;
  const wizardIdsKey = sortedWizards.map((w) => w.id).join('|');

  const [openWizardIds, setOpenWizardIds] = useState<string[]>(() =>
    sortedWizards.map((w) => w.id),
  );
  const [editingId, setEditingId] = useState<string | null>(null);
  const [tempWizard, setTempWizard] = useState<FormWizard | null>(null);
  const wizardIdSeed = useRef(0);

  // Controlled accordion: keep open ids aligned when wizards are added/removed.
  useEffect(() => {
    const ids = sortedWizards.map((w) => w.id);
    setOpenWizardIds((prev) => {
      if (ids.length === 0) return [];
      if (prev.length === 0) return ids;
      const prevSet = new Set(prev);
      const kept = ids.filter((id) => prevSet.has(id));
      const added = ids.filter((id) => !prevSet.has(id));
      return [...kept, ...added];
    });
  }, [wizardIdsKey, sortedWizards]);

  const schemaForWizardGrouping = useMemo(
    (): Pick<FormSchema, 'wizards' | 'sections'> => ({
      wizards: sortedWizards,
      sections: safeSections,
    }),
    [sortedWizards, safeSections],
  );

  const isSectionIncomplete = (section: FormSection): boolean => {
    const titleStr =
      typeof section.title === 'string'
        ? section.title
        : resolveDisplayLabel(section.title, language, defaultLang);
    if (titleStr === 'New Section' || !titleStr || titleStr.trim() === '') {
      return true;
    }

    const fields = getFieldsForSection(section.id);
    const hasNoFields = fields.length === 0;
    const isNotRepeating = !section.isRepeatingSection;

    return hasNoFields && isNotRepeating;
  };

  const hasIncompleteSections = safeSections.filter((s) => !s.inactive).some(isSectionIncomplete);

  const hasInactiveSections = useMemo(() => safeSections.some((s) => s.inactive), [safeSections]);
  const [showInactiveSections, setShowInactiveSections] = useState(false);

  const sectionsCount = useMemo(() => {
    return showInactiveSections
      ? safeSections.length
      : safeSections.filter((s) => !s.inactive).length;
  }, [safeSections, showInactiveSections]);

  const sectionsToDisplay = useMemo(() => {
    const list = showInactiveSections
      ? safeSections
      : safeSections.filter((s) => !s.inactive);
    return sortSectionsByOrder(list);
  }, [safeSections, showInactiveSections]);

  const displaySectionIds = useMemo(
    () => sectionsToDisplay.map((s) => s.id),
    [sectionsToDisplay],
  );

  const sectionsByWizardId = useMemo(() => {
    const map = new Map<string, FormSection[]>();
    for (const wizard of sortedWizards) {
      map.set(wizard.id, []);
    }
    for (const section of sectionsToDisplay) {
      const wizardId = getEffectiveWizardIdForSection(schemaForWizardGrouping as FormSchema, section);
      const list = map.get(wizardId) ?? [];
      list.push(section);
      map.set(wizardId, list);
    }
    return map;
  }, [sectionsToDisplay, sortedWizards, schemaForWizardGrouping]);

  const wizardIdSet = useMemo(
    () => new Set(sortedWizards.map((w) => w.id)),
    [sortedWizards],
  );

  const allSectionsExpanded =
    displaySectionIds.length > 0 && displaySectionIds.every((id) => expandedSections.has(id));
  const allSectionsCollapsed =
    displaySectionIds.length === 0 || displaySectionIds.every((id) => !expandedSections.has(id));
  const allWizardsExpanded =
    !hasWizards || (sortedWizards.length > 0 && openWizardIds.length === sortedWizards.length);
  const allWizardsCollapsed = !hasWizards || openWizardIds.length === 0;

  const handleExpandAll = useCallback(() => {
    if (hasWizards) {
      setOpenWizardIds(sortedWizards.map((w) => w.id));
    }
    onExpandAllSections(displaySectionIds);
  }, [hasWizards, sortedWizards, displaySectionIds, onExpandAllSections]);

  const handleCollapseAll = useCallback(() => {
    if (hasWizards) {
      setOpenWizardIds([]);
    }
    onCollapseAllSections();
  }, [hasWizards, onCollapseAllSections]);

  const handleAddWizard = () => {
    if (!onUpdateWizards || viewOnly) return;
    wizardIdSeed.current += 1;
    const newWizard: FormWizard = {
      id: `wizard-${safeWizards.length + 1}-${wizardIdSeed.current}`,
      title: [{ [defaultLang]: 'New step' }],
      order: safeWizards.length,
      icon: 'Circle',
    };
    onUpdateWizards([...safeWizards, newWizard]);
    setTempWizard(newWizard);
    setEditingId(newWizard.id);
    setOpenWizardIds((prev) => (prev.includes(newWizard.id) ? prev : [...prev, newWizard.id]));
  };

  const handleStartEditWizard = (w: FormWizard) => {
    setTempWizard({ ...w });
    setEditingId(w.id);
    setOpenWizardIds((prev) => (prev.includes(w.id) ? prev : [...prev, w.id]));
  };

  const handleSaveWizardEdit = () => {
    if (!tempWizard || !onUpdateWizards) return;
    onUpdateWizards(safeWizards.map((w) => (w.id === tempWizard.id ? tempWizard : w)));
    setTempWizard(null);
    setEditingId(null);
  };

  const handleCancelWizardEdit = () => {
    setTempWizard(null);
    setEditingId(null);
  };

  const handleDeleteWizard = (id: string) => {
    if (!onUpdateWizards) return;
    onUpdateWizards(safeWizards.filter((w) => w.id !== id));
    if (editingId === id) {
      setTempWizard(null);
      setEditingId(null);
    }
  };

  const handleCombinedDragEnd = (event: DragEndEvent) => {
    const { active } = event;
    const activeId = String(active.id);
    if (wizardIdSet.has(activeId)) {
      if (!onUpdateWizards || viewOnly) return;
      const { over } = event;
      if (!over || active.id === over.id) return;
      const overId = String(over.id);
      if (!wizardIdSet.has(overId)) return;

      const oldIndex = sortedWizards.findIndex((wizard) => wizard.id === activeId);
      const newIndex = sortedWizards.findIndex((wizard) => wizard.id === overId);
      if (oldIndex === -1 || newIndex === -1) return;

      const reordered = arrayMove(sortedWizards, oldIndex, newIndex).map((wizard, index) => ({
        ...wizard,
        order: index,
      }));
      onUpdateWizards(reordered);
      return;
    }
    onSectionDragEnd(event);
  };

  const renderSortableSection = (section: FormSection, index: number) => {
    const fields = getFieldsForSection(section.id).filter((f) => !f.inactive);
    const sectionIsIncomplete = isSectionIncomplete(section);

    return (
      <motion.div
        key={section.id}
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -10, height: 0 }}
        transition={{
          duration: 0.3,
          delay: index * 0.05,
          ease: [0.4, 0, 0.2, 1],
        }}
        layout
        className="w-full min-w-0 max-w-full"
      >
        <SortableSection
          section={section}
          isExpanded={expandedSections.has(section.id)}
          onToggle={() => onToggleSection(section.id)}
          onDelete={() => onDeleteSection(section.id)}
          onUpdate={(updates) => onUpdateSection(section.id, updates)}
          fields={fields}
          sections={safeSections}
          wizards={wizards}
          onAddField={(sectionId) => onAddField(sectionId || section.id)}
          onFieldUpdate={onFieldUpdate}
          onFieldDelete={onFieldDelete}
          onFieldMove={(fieldId, direction) => {
            const sectionFields = fields.sort((a, b) => (a.order || 0) - (b.order || 0));
            const currentIndex = sectionFields.findIndex((f) => f.id === fieldId);
            if (direction === 'up' && currentIndex > 0) {
              const newIndex = currentIndex - 1;
              const reordered = [...sectionFields];
              [reordered[currentIndex], reordered[newIndex]] = [reordered[newIndex], reordered[currentIndex]];
              reordered.forEach((field, idx) => {
                onFieldUpdate(field.id, { order: idx + 1 });
              });
            } else if (direction === 'down' && currentIndex < sectionFields.length - 1) {
              const newIndex = currentIndex + 1;
              const reordered = [...sectionFields];
              [reordered[currentIndex], reordered[newIndex]] = [reordered[newIndex], reordered[currentIndex]];
              reordered.forEach((field, idx) => {
                onFieldUpdate(field.id, { order: idx + 1 });
              });
            }
          }}
          onFieldDragEnd={(e) => onFieldDragEnd(e, section.id)}
          config={config}
          currentSchemaId={currentSchemaId}
          listRelationCalculations={listRelationCalculations}
          allSchemaFields={allSchemaFields}
          allowDataEntityCode={allowDataEntityCode}
          isIncomplete={sectionIsIncomplete}
          viewOnly={viewOnly}
        >
          <div />
        </SortableSection>
      </motion.div>
    );
  };

  const incompleteWarning = hasIncompleteSections ? (
    <div className="text-xs text-amber-600 bg-amber-50 border border-amber-200 rounded-lg p-2.5 flex items-start gap-2">
      <span className="text-amber-600">⚠</span>
      <span>{msgCompleteSectionBeforeAdd}</span>
    </div>
  ) : null;

  return (
    <Card className="border border-slate-200 dark:border-slate-700 rounded-2xl bg-slate-50 dark:bg-slate-800/30 overflow-visible">
      <CardHeader className="pb-4">
        <div className="flex justify-between items-center gap-3 flex-wrap">
          <div className="flex items-center gap-3 flex-wrap">
            {hasInactiveSections && (
              <div className="flex items-center border border-slate-300 dark:border-slate-700 rounded-lg px-3 h-8">
                <Switch
                  config={{
                    name: 'show-inactive-sections',
                    label: labelShowInactive,
                  }}
                  checked={showInactiveSections}
                  onChange={setShowInactiveSections}
                />
              </div>
            )}
            <div className="flex items-center gap-2">
              <CardTitle className="text-base">{titleSectionsAndFields}</CardTitle>
              <span className="inline-flex items-center justify-center px-2 py-0.5 text-xs font-medium rounded-full bg-violet-100 text-violet-700 dark:bg-violet-500/20 dark:text-violet-100">
                {sectionsCount}
              </span>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {!viewOnly && onUpdateWizards ? (
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-10 gap-1.5 rounded-xl text-xs"
                onClick={handleAddWizard}
              >
                <Plus className="h-4 w-4" />
                <span className="hidden sm:inline">{labelAddWizard}</span>
              </Button>
            ) : null}
            <div className="h-10 rounded-xl bg-white px-1 shadow-sm border border-slate-200 dark:bg-slate-800 dark:border-slate-700">
              <HierarchyExpandCollapseControls
                onExpandAll={handleExpandAll}
                onCollapseAll={handleCollapseAll}
                expandDisabled={allSectionsExpanded && allWizardsExpanded}
                collapseDisabled={allSectionsCollapsed && allWizardsCollapsed}
                variant="nobackground"
                size="icon"
              />
            </div>
          </div>
        </div>
      </CardHeader>

      <CardContent className="space-y-4">
        <DndContext
          sensors={sensors}
          collisionDetection={closestCenter}
          onDragEnd={hasWizards ? handleCombinedDragEnd : onSectionDragEnd}
        >
          {hasWizards ? (
            <SortableContext
              items={sortedWizards.map((w) => w.id)}
              strategy={verticalListSortingStrategy}
            >
              <Accordion
                type="multiple"
                value={openWizardIds}
                onValueChange={setOpenWizardIds}
                className="space-y-3"
              >
                {sortedWizards.map((wizard) => {
                  const wizardSections = sectionsByWizardId.get(wizard.id) ?? [];
                  const wizardTitle = resolveWizardTitle(wizard, language, defaultLang);

                  return (
                    <SortableWizardAccordionItem
                      key={wizard.id}
                      wizard={wizard}
                      wizardSections={wizardSections}
                      wizardTitle={wizardTitle}
                      language={language}
                      defaultLang={defaultLang}
                      viewOnly={viewOnly}
                      editingId={editingId}
                      tempWizard={tempWizard}
                      setTempWizard={setTempWizard}
                      onStartEdit={handleStartEditWizard}
                      onCancelEdit={handleCancelWizardEdit}
                      onSaveEdit={handleSaveWizardEdit}
                      onDelete={handleDeleteWizard}
                      onAddSection={onAddSection}
                      hasIncompleteSections={hasIncompleteSections}
                      labelAddSection={labelAddSection}
                      sectionLabelTitle={sectionLabelTitle}
                      sectionLabelDesc={sectionLabelDesc}
                      buttonCancel={buttonCancel}
                      buttonSave={buttonSave}
                      iconLabel={iconLabel}
                      dragTitle={wizardDragTitle}
                      renderSortableSection={renderSortableSection}
                    />
                  );
                })}
              </Accordion>
            </SortableContext>
          ) : (
            <SortableContext
              items={sectionsToDisplay.map((s) => s.id)}
              strategy={verticalListSortingStrategy}
            >
              <div className="space-y-3">
                <AnimatePresence mode="popLayout">
                  {sectionsToDisplay.map((section, index) => renderSortableSection(section, index))}
                </AnimatePresence>
              </div>
            </SortableContext>
          )}

          {!viewOnly && !hasWizards ? (
            <div className="mt-4 space-y-3">
              <AddButtonFull
                label={labelAddSection}
                onClick={() => onAddSection()}
                iconSize="w-4 h-4"
                textSize="text-xs"
                className="px-3 py-2 rounded-xl"
                disabled={hasIncompleteSections}
              />
              {incompleteWarning}
            </div>
          ) : null}
        </DndContext>

        {hasWizards && hasIncompleteSections ? incompleteWarning : null}
      </CardContent>
    </Card>
  );
}
