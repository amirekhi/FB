'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { ArrowUpDown, Filter, Layers } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import type { FormSchema } from '@/gradian-ui/schema-manager/types/form-schema';
import type { SchemaDefaultView } from '@/gradian-ui/schema-manager/types/form-schema';
import type { FilterGroup } from '@/gradian-ui/data-display/types';
import type { SortConfig } from '@/gradian-ui/shared/utils/sort-utils';
import { DataFilterDialog } from '@/gradian-ui/data-display/components/DataFilterDialog';
import { DraggableCheckboxDialog } from '@/gradian-ui/data-display/components/DraggableCheckboxDialog';
import {
  cloneFilterGroup,
  countFilterLeaves,
  isFilterGroupEmpty,
  normalizeToFilterGroup,
} from '@/gradian-ui/data-display/utils/filter-group.util';
import {
  cloneSchemaDefaultView,
  getDefaultViewFilterGroup,
} from '@/gradian-ui/schema-manager/utils/default-views.util';
import { ColorPicker, IconInput } from '@/gradian-ui/form-builder/form-elements';
import { normalizeColorPickerValue } from '@/gradian-ui/form-builder/form-elements/utils/color-picker-options';
import { getDefaultLanguage, getT } from '@/gradian-ui/shared/utils/translation-utils';
import { useLanguageStore } from '@/stores/language.store';
import { TRANSLATION_KEYS } from '@/gradian-ui/shared/translations';
import { Badge } from '@/components/ui/badge';

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  schema: FormSchema;
  value: SchemaDefaultView;
  onSave: (view: SchemaDefaultView) => void;
};

export function DefaultViewEditorDialog({
  open,
  onOpenChange,
  schema,
  value,
  onSave,
}: Props) {
  const language = useLanguageStore((s) => s.language) ?? getDefaultLanguage();
  const defaultLang = getDefaultLanguage();
  const [draft, setDraft] = useState<SchemaDefaultView>(() => cloneSchemaDefaultView(value));
  const [filterOpen, setFilterOpen] = useState(false);
  const [sortOpen, setSortOpen] = useState(false);
  const [groupOpen, setGroupOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    setDraft(cloneSchemaDefaultView(value));
  }, [open, value]);

  const filterGroup = useMemo(
    () => getDefaultViewFilterGroup(draft),
    [draft],
  );
  const filterCount = countFilterLeaves(draft.filter);
  const sortCount = draft.sorting?.length ?? 0;
  const groupCount = draft.grouping?.length ?? 0;

  const title =
    getT(TRANSLATION_KEYS.SCHEMA_DEFAULT_VIEW_EDIT, language, defaultLang) ||
    'Edit default view';
  const nameLabel =
    getT(TRANSLATION_KEYS.SCHEMA_DEFAULT_VIEW_NAME, language, defaultLang) || 'View name';
  const saveLabel = getT(TRANSLATION_KEYS.BUTTON_SAVE, language, defaultLang);
  const cancelLabel = getT(TRANSLATION_KEYS.BUTTON_CANCEL, language, defaultLang);
  const filterLabel = getT(TRANSLATION_KEYS.LABEL_FILTERS, language, defaultLang);
  const sortLabel = getT(TRANSLATION_KEYS.TITLE_SORT_DATA, language, defaultLang);
  const groupLabel = getT(TRANSLATION_KEYS.TITLE_GROUP_BY, language, defaultLang);
  const iconLabel = getT(TRANSLATION_KEYS.SCHEMA_LABEL_ICON, language, defaultLang);
  const colorLabel = getT(TRANSLATION_KEYS.FIELD_THRESHOLD_COLOR, language, defaultLang);

  const handleSave = () => {
    const name = draft.name.trim();
    if (!name) return;
    const filter =
      draft.filter && !isFilterGroupEmpty(normalizeToFilterGroup(draft.filter))
        ? cloneFilterGroup(normalizeToFilterGroup(draft.filter))
        : null;
    const icon = typeof draft.icon === 'string' ? draft.icon.trim() : '';
    const color = normalizeColorPickerValue(draft.color) ?? '';
    const next: SchemaDefaultView = {
      ...draft,
      name,
      filter,
      sorting: Array.isArray(draft.sorting) ? draft.sorting : [],
      grouping: Array.isArray(draft.grouping) ? draft.grouping : [],
    };
    if (icon) next.icon = icon;
    else delete next.icon;
    if (color) next.color = color;
    else delete next.color;
    onSave(next);
    onOpenChange(false);
  };

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent
          responsiveFullScreen
          className="flex max-h-[90vh] flex-col gap-0 overflow-hidden lg:max-w-lg lg:rounded-2xl"
        >
          <DialogHeader className="shrink-0">
            <DialogTitle>{title}</DialogTitle>
          </DialogHeader>
          <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-1 py-2">
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-slate-600 dark:text-slate-300">
                {nameLabel}
              </label>
              <Input
                value={draft.name}
                onChange={(e) => setDraft((prev) => ({ ...prev, name: e.target.value }))}
                className="h-10 rounded-xl"
                autoFocus
              />
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <IconInput
                config={{ name: 'default-view-icon', label: iconLabel }}
                value={draft.icon || ''}
                onChange={(value) =>
                  setDraft((prev) => ({
                    ...prev,
                    icon: typeof value === 'string' ? value : '',
                  }))
                }
              />
              <ColorPicker
                config={{ name: 'default-view-color', label: colorLabel }}
                value={draft.color || ''}
                onChange={(value: string) =>
                  setDraft((prev) => ({
                    ...prev,
                    color: value || '',
                  }))
                }
              />
            </div>

            <div className="space-y-2">
              <p className="text-xs font-medium text-slate-600 dark:text-slate-300">
                {getT(TRANSLATION_KEYS.SCHEMA_DEFAULT_VIEW_CONFIG, language, defaultLang) ||
                  'List configuration'}
              </p>
              <div className="grid gap-2">
                <Button
                  type="button"
                  variant="outline"
                  className="h-11 justify-between rounded-xl"
                  onClick={() => setFilterOpen(true)}
                >
                  <span className="inline-flex items-center gap-2">
                    <Filter className="h-4 w-4" />
                    {filterLabel}
                  </span>
                  <Badge variant="secondary">{filterCount}</Badge>
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  className="h-11 justify-between rounded-xl"
                  onClick={() => setSortOpen(true)}
                >
                  <span className="inline-flex items-center gap-2">
                    <ArrowUpDown className="h-4 w-4" />
                    {sortLabel}
                  </span>
                  <Badge variant="secondary">{sortCount}</Badge>
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  className="h-11 justify-between rounded-xl"
                  onClick={() => setGroupOpen(true)}
                >
                  <span className="inline-flex items-center gap-2">
                    <Layers className="h-4 w-4" />
                    {groupLabel}
                  </span>
                  <Badge variant="secondary">{groupCount}</Badge>
                </Button>
              </div>
            </div>
          </div>
          <DialogFooter className="shrink-0 gap-2 sm:justify-end">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              {cancelLabel}
            </Button>
            <Button type="button" onClick={handleSave} disabled={!draft.name.trim()}>
              {saveLabel}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <DataFilterDialog
        open={filterOpen}
        onOpenChange={setFilterOpen}
        schema={schema}
        value={filterGroup}
        onChange={(next: FilterGroup) => {
          setDraft((prev) => ({
            ...prev,
            filter: isFilterGroupEmpty(next) ? null : cloneFilterGroup(next),
          }));
        }}
        onApply={() => setFilterOpen(false)}
        title={filterLabel}
      />

      <DraggableCheckboxDialog
        open={sortOpen}
        onOpenChange={setSortOpen}
        componentType="sorting"
        schema={schema}
        value={(draft.sorting ?? []) as SortConfig[]}
        onChange={(sorting) => setDraft((prev) => ({ ...prev, sorting }))}
        requireApply
        onApply={() => setSortOpen(false)}
        title={sortLabel}
      />

      <DraggableCheckboxDialog
        open={groupOpen}
        onOpenChange={setGroupOpen}
        componentType="grouping"
        schema={schema}
        value={draft.grouping ?? []}
        onChange={(grouping) => setDraft((prev) => ({ ...prev, grouping }))}
        requireApply
        onApply={() => setGroupOpen(false)}
        title={groupLabel}
      />
    </>
  );
}
