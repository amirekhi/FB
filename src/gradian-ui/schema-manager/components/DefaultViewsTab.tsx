'use client';

import React, { useMemo, useState } from 'react';
import { Plus } from 'lucide-react';
import { ulid } from 'ulid';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import type { FormSchema, SchemaDefaultView } from '@/gradian-ui/schema-manager/types/form-schema';
import { DefaultViewList } from './DefaultViewList';
import { DefaultViewEditorDialog } from './DefaultViewEditorDialog';
import { ConfirmationMessage } from '@/gradian-ui/form-builder/form-elements/components/ConfirmationMessage';
import {
  createEmptySchemaDefaultView,
  normalizeDefaultViewDefaults,
  normalizeSchemaDefaultViews,
  setSchemaDefaultViewDefault,
} from '@/gradian-ui/schema-manager/utils/default-views.util';
import { getDefaultLanguage, getT } from '@/gradian-ui/shared/utils/translation-utils';
import { useLanguageStore } from '@/stores/language.store';
import { TRANSLATION_KEYS } from '@/gradian-ui/shared/translations';

type Props = {
  schema: FormSchema;
  onUpdate: (updates: Partial<FormSchema>) => void;
  readonly?: boolean;
};

export function DefaultViewsTab({ schema, onUpdate, readonly = false }: Props) {
  const language = useLanguageStore((s) => s.language) ?? getDefaultLanguage();
  const defaultLang = getDefaultLanguage();
  const views = useMemo(
    () => normalizeSchemaDefaultViews(schema.defaultViews),
    [schema.defaultViews],
  );

  const [editorOpen, setEditorOpen] = useState(false);
  const [editingView, setEditingView] = useState<SchemaDefaultView | null>(null);
  const [deleteId, setDeleteId] = useState<string | null>(null);

  const title =
    getT(TRANSLATION_KEYS.SCHEMA_TAB_DEFAULT_VIEWS, language, defaultLang) || 'Default views';
  const description =
    getT(TRANSLATION_KEYS.SCHEMA_DEFAULT_VIEWS_DESC, language, defaultLang) ||
    'Named combinations of filter, sort, and group applied when opening the entity list. At most one view can be the default; none may be default.';
  const addLabel =
    getT(TRANSLATION_KEYS.SCHEMA_DEFAULT_VIEW_ADD, language, defaultLang) || 'Add view';
  const emptyLabel =
    getT(TRANSLATION_KEYS.SCHEMA_DEFAULT_VIEWS_EMPTY, language, defaultLang) ||
    'No default views yet.';

  const commit = (next: SchemaDefaultView[]) => {
    onUpdate({ defaultViews: normalizeDefaultViewDefaults(next) });
  };

  const handleAdd = () => {
    if (readonly) return;
    const view = createEmptySchemaDefaultView(ulid());
    setEditingView(view);
    setEditorOpen(true);
  };

  const handleEdit = (id: string) => {
    const found = views.find((v) => v.id === id);
    if (!found) return;
    setEditingView(found);
    setEditorOpen(true);
  };

  const handleSave = (view: SchemaDefaultView) => {
    const exists = views.some((v) => v.id === view.id);
    const next = exists
      ? views.map((v) => (v.id === view.id ? view : v))
      : [...views, view];
    commit(next);
  };

  const handleSetDefault = (id: string | null) => {
    if (readonly) return;
    commit(setSchemaDefaultViewDefault(views, id));
  };

  const handleConfirmDelete = () => {
    if (!deleteId) return;
    commit(views.filter((v) => v.id !== deleteId));
    setDeleteId(null);
  };

  return (
    <Card className="border-slate-200/80 dark:border-slate-800">
      <CardHeader className="flex flex-row flex-wrap items-start justify-between gap-3 space-y-0">
        <div className="min-w-0 space-y-1">
          <CardTitle className="text-base sm:text-lg">{title}</CardTitle>
          <p className="text-sm text-muted-foreground">{description}</p>
        </div>
        {!readonly ? (
          <Button type="button" size="sm" className="shrink-0 gap-1.5 rounded-full" onClick={handleAdd}>
            <Plus className="h-4 w-4" />
            {addLabel}
          </Button>
        ) : null}
      </CardHeader>
      <CardContent>
        {views.length === 0 ? (
          <p className="rounded-xl border border-dashed border-slate-300 bg-slate-50/60 px-4 py-8 text-center text-sm text-muted-foreground dark:border-slate-700 dark:bg-slate-900/40">
            {emptyLabel}
          </p>
        ) : (
          <DefaultViewList
            list={views}
            language={language}
            defaultLang={defaultLang}
            readonly={readonly}
            onSetDefault={handleSetDefault}
            onEdit={handleEdit}
            onDelete={(id) => setDeleteId(id)}
          />
        )}
      </CardContent>

      {editingView ? (
        <DefaultViewEditorDialog
          open={editorOpen}
          onOpenChange={(open) => {
            setEditorOpen(open);
            if (!open) setEditingView(null);
          }}
          schema={schema}
          value={editingView}
          onSave={handleSave}
        />
      ) : null}

      <ConfirmationMessage
        isOpen={Boolean(deleteId)}
        onOpenChange={(open) => {
          if (!open) setDeleteId(null);
        }}
        title={
          getT(TRANSLATION_KEYS.TITLE_DELETE_ITEM, language, defaultLang) || 'Delete item'
        }
        message={
          getT(TRANSLATION_KEYS.SCHEMA_DEFAULT_VIEW_DELETE_CONFIRM, language, defaultLang) ||
          'Are you sure you want to delete this default view?'
        }
        variant="destructive"
        buttons={[
          {
            label: getT(TRANSLATION_KEYS.BUTTON_CANCEL, language, defaultLang),
            variant: 'outline',
            action: () => setDeleteId(null),
          },
          {
            label: getT(TRANSLATION_KEYS.BUTTON_DELETE, language, defaultLang),
            variant: 'destructive',
            icon: 'Trash2',
            action: handleConfirmDelete,
          },
        ]}
      />
    </Card>
  );
}
