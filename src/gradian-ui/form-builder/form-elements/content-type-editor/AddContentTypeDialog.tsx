'use client';

import React, { useEffect, useState } from 'react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { TextInput, Select, Switch } from '@/gradian-ui/form-builder/form-elements';
import { RadioGroup } from '@/gradian-ui/form-builder/form-elements/components/RadioGroup';
import { PopupPicker } from '@/gradian-ui/form-builder/form-elements/components/PopupPicker';
import type { SchemaContentType } from '@/gradian-ui/schema-manager/types/form-schema';
import { getDefaultLanguage, getT, resolveFromTranslationsArray } from '@/gradian-ui/shared/utils/translation-utils';
import { useLanguageStore } from '@/stores/language.store';
import { TRANSLATION_KEYS } from '@/gradian-ui/shared/translations';
import { USER_ROLES_SCHEMA_ID } from '@/gradian-ui/process-flow-admin/utils/process-flow-picker-schema.util';
import { buildReferenceFilterUrl } from '@/gradian-ui/form-builder/utils/reference-filter-builder';
import { buildDefaultAllRelationsColumnMap } from '@/gradian-ui/shared/utils/column-mapper';
import { X } from 'lucide-react';
import { CopyContent } from '@/gradian-ui/form-builder/form-elements/components/CopyContent';

export type ContentTypeUserRoleSelection = {
  id: string;
  label?: string;
  icon?: string;
  color?: string;
};

export type ContentTypeEntityTypeSelection = {
  id: string;
  label?: string;
  icon?: string;
  color?: string;
};

export interface AddContentTypeDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  existingTypes: SchemaContentType[];
  /** When set, dialog edits this content type (hides creation mode). */
  editingContentType?: SchemaContentType | null;
  onConfirm: (payload: {
    label: Array<Record<string, string>>;
    mode: 'new' | 'copy';
    copyFromId?: string;
    userRoles: ContentTypeUserRoleSelection[];
    entityTypes: ContentTypeEntityTypeSelection[];
    accessToAllOrganization: boolean;
    editId?: string;
  }) => void;
  entityTypeGroupId?: string | null;
  hasEntityTypeGroup?: boolean;
}

function normalizeUserRoleSelections(
  selections: Array<{ id?: string; label?: string; icon?: string; color?: string }>,
): ContentTypeUserRoleSelection[] {
  const out: ContentTypeUserRoleSelection[] = [];
  const seen = new Set<string>();
  for (const selection of selections) {
    const id = String(selection.id ?? '').trim();
    if (!id || seen.has(id)) continue;
    seen.add(id);
    out.push({
      id,
      label: selection.label != null ? String(selection.label) : id,
      icon: selection.icon != null ? String(selection.icon) : undefined,
      color: selection.color != null ? String(selection.color) : undefined,
    });
  }
  return out;
}

function normalizeEntityTypeSelections(
  selections: Array<{ id?: string; label?: string; icon?: string; color?: string }>,
): ContentTypeEntityTypeSelection[] {
  const out: ContentTypeEntityTypeSelection[] = [];
  const seen = new Set<string>();
  for (const selection of selections) {
    const id = String(selection.id ?? '').trim();
    if (!id || seen.has(id)) continue;
    seen.add(id);
    out.push({
      id,
      label: selection.label != null ? String(selection.label) : id,
      icon: selection.icon != null ? String(selection.icon) : undefined,
      color: selection.color != null ? String(selection.color) : undefined,
    });
  }
  return out;
}

export function AddContentTypeDialog({
  open,
  onOpenChange,
  existingTypes,
  editingContentType = null,
  onConfirm,
  entityTypeGroupId = null,
  hasEntityTypeGroup = false,
}: AddContentTypeDialogProps) {
  const language = useLanguageStore((s) => s.language) ?? getDefaultLanguage();
  const defaultLang = getDefaultLanguage();
  const isEdit = Boolean(editingContentType?.id);
  const [mode, setMode] = useState<'new' | 'copy'>('new');
  const [label, setLabel] = useState<Array<Record<string, string>>>([{ en: '' }]);
  const [copyFromId, setCopyFromId] = useState<string>('');
  const [userRoles, setUserRoles] = useState<ContentTypeUserRoleSelection[]>([]);
  const [accessToAllOrganization, setAccessToAllOrganization] = useState(false);
  const [rolesPickerOpen, setRolesPickerOpen] = useState(false);
  const [entityTypes, setEntityTypes] = useState<ContentTypeEntityTypeSelection[]>([]);
  const [entityTypesPickerOpen, setEntityTypesPickerOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    if (editingContentType?.id) {
      setMode('new');
      setLabel(
        Array.isArray(editingContentType.label) && editingContentType.label.length > 0
          ? editingContentType.label
          : [{ [defaultLang]: '' }],
      );
      setAccessToAllOrganization(Boolean(editingContentType.accessToAllOrganization));
      setUserRoles(
        Array.isArray(editingContentType.userRoles)
          ? normalizeUserRoleSelections(editingContentType.userRoles)
          : [],
      );
      setEntityTypes(
        Array.isArray(editingContentType.entityTypes)
          ? normalizeEntityTypeSelections(editingContentType.entityTypes)
          : [],
      );
      setCopyFromId('');
      return;
    }
    setMode('new');
    setLabel([{ [defaultLang]: '' }]);
    setCopyFromId(existingTypes[0]?.id ?? '');
    setUserRoles([]);
    setAccessToAllOrganization(false);
    setEntityTypes([]);
  }, [open, defaultLang, existingTypes, editingContentType]);

  const canCopy = existingTypes.length > 0;
  const addTitle = getT(TRANSLATION_KEYS.SCHEMA_CONTENT_TYPE_ADD_DIALOG_TITLE, language, defaultLang);
  const editTitle = getT(TRANSLATION_KEYS.SCHEMA_CONTENT_TYPE_EDIT_DIALOG_TITLE, language, defaultLang);
  const title = isEdit ? editTitle : addTitle;
  const labelNew = getT(TRANSLATION_KEYS.SCHEMA_CONTENT_TYPE_MODE_NEW, language, defaultLang);
  const labelCopy = getT(TRANSLATION_KEYS.SCHEMA_CONTENT_TYPE_MODE_COPY, language, defaultLang);
  const labelCopySource = getT(TRANSLATION_KEYS.SCHEMA_CONTENT_TYPE_COPY_SOURCE, language, defaultLang);
  const btnContinue = getT(TRANSLATION_KEYS.SCHEMA_CONTENT_TYPE_CONTINUE, language, defaultLang);
  const btnSave = getT(TRANSLATION_KEYS.BUTTON_SAVE, language, defaultLang);
  const btnCancel = getT(TRANSLATION_KEYS.BUTTON_CANCEL, language, defaultLang);
  const modeGroup = getT(TRANSLATION_KEYS.SCHEMA_CONTENT_TYPE_MODE_GROUP, language, defaultLang);
  const dialogAriaDesc = isEdit
    ? getT(TRANSLATION_KEYS.SCHEMA_CONTENT_TYPE_EDIT_DIALOG_ARIA_DESC, language, defaultLang)
    : getT(TRANSLATION_KEYS.SCHEMA_CONTENT_TYPE_ADD_DIALOG_ARIA_DESC, language, defaultLang);
  const userRolesLabel = getT(TRANSLATION_KEYS.SCHEMA_CONTENT_TYPE_USER_ROLES, language, defaultLang);
  const userRolesHint = getT(TRANSLATION_KEYS.SCHEMA_CONTENT_TYPE_USER_ROLES_HINT, language, defaultLang);
  const pickRolesLabel = getT(TRANSLATION_KEYS.SCHEMA_CONTENT_TYPE_USER_ROLES_PICK, language, defaultLang);
  const accessAllOrgLabel = getT(TRANSLATION_KEYS.SCHEMA_CONTENT_TYPE_ACCESS_ALL_ORG, language, defaultLang);
  const accessAllOrgHint = getT(TRANSLATION_KEYS.SCHEMA_CONTENT_TYPE_ACCESS_ALL_ORG_HINT, language, defaultLang);
  const entityTypesLabel = 'Entity types';
  const entityTypesHint = 'Choose entity types for this content type.';
  const pickEntityTypesLabel = 'Pick entity types';

  const copyOptions = existingTypes.map((ct) => ({
    id: ct.id,
    label: resolveFromTranslationsArray(ct.label, language, defaultLang) || ct.id,
  }));

  const handleSubmit = () => {
    const trimmed = label.map((o) => {
      const e = { ...o };
      const k = Object.keys(e)[0];
      if (k) e[k] = (e[k] ?? '').trim();
      return e;
    });
    const hasLabel = trimmed.some((o) => Object.values(o).some((v) => v && String(v).length > 0));
    if (!hasLabel) return;
    if (!isEdit && mode === 'copy' && canCopy && !copyFromId) return;
    onConfirm({
      label: trimmed,
      mode: isEdit ? 'new' : mode,
      copyFromId: !isEdit && mode === 'copy' ? copyFromId : undefined,
      accessToAllOrganization,
      userRoles: accessToAllOrganization ? [] : userRoles,
      entityTypes,
      editId: isEdit ? editingContentType!.id : undefined,
    });
    onOpenChange(false);
  };

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        {open ? (
          <DialogContent className="max-w-2xl w-[min(100vw-2rem,42rem)]">
            <DialogHeader>
              <DialogTitle>{title}</DialogTitle>
              <DialogDescription className="block! text-sm text-slate-600 dark:text-slate-400">
                {dialogAriaDesc}
              </DialogDescription>
              {isEdit && editingContentType?.id ? (
                <div className="mt-2 flex items-center gap-1.5 min-w-0">
                  <p
                    className="font-mono text-xs text-slate-500 dark:text-slate-400 break-all min-w-0"
                    title={editingContentType.id}
                  >
                    <span className="font-sans text-slate-500 dark:text-slate-400">ID: </span>
                    {editingContentType.id}
                  </p>
                  <CopyContent
                    content={editingContentType.id}
                    className="h-6 w-6 min-h-6 min-w-6 shrink-0"
                  />
                </div>
              ) : null}
            </DialogHeader>
            <div className="space-y-4 py-2">
              <TextInput
                config={{ name: 'ct-label', label: title }}
                value={label}
                onChange={(v) => setLabel(Array.isArray(v) ? v : [{ en: String(v) }])}
                allowTranslation
                language={language}
                defaultLanguage={defaultLang}
              />
              {!isEdit ? (
                <>
                  <RadioGroup
                    config={{ name: 'ct-add-mode', label: modeGroup }}
                    value={mode}
                    onChange={(v) => {
                      if (v === 'new' || v === 'copy') setMode(v);
                    }}
                    options={[
                      { id: 'new', label: labelNew },
                      { id: 'copy', label: labelCopy, disabled: !canCopy },
                    ]}
                    direction="vertical"
                    className="w-full"
                  />
                  {mode === 'copy' && canCopy ? (
                    <Select
                      config={{ name: 'copy-from', label: labelCopySource }}
                      value={copyFromId}
                      onValueChange={(v) => setCopyFromId(String(v))}
                      options={copyOptions}
                    />
                  ) : null}
                </>
              ) : null}

              <Separator className="my-1" />

              <div className="flex flex-col gap-2 rounded-lg border border-slate-200 dark:border-slate-700 p-3">
                <div className="flex items-center justify-between gap-3">
                  <div className="min-w-0 space-y-0.5">
                    <p className="text-sm font-medium text-slate-800 dark:text-slate-100">{accessAllOrgLabel}</p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">{accessAllOrgHint}</p>
                  </div>
                  <Switch
                    config={{ name: 'ct-access-all-org', label: '' }}
                    checked={accessToAllOrganization}
                    onChange={(v) => {
                      const next = Boolean(v);
                      setAccessToAllOrganization(next);
                      if (next) {
                        setUserRoles([]);
                        setRolesPickerOpen(false);
                      }
                    }}
                  />
                </div>
              </div>

              {!accessToAllOrganization ? (
                <div className="space-y-2">
                  <div className="space-y-1">
                    <p className="text-sm font-medium text-slate-800 dark:text-slate-100">{userRolesLabel}</p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">{userRolesHint}</p>
                  </div>
                  {userRoles.length > 0 ? (
                    <div className="flex flex-wrap gap-1.5">
                      {userRoles.map((role) => (
                        <Badge
                          key={role.id}
                          variant="secondary"
                          className="gap-1 pe-1 max-w-full"
                          title={role.label || role.id}
                        >
                          <span className="truncate max-w-[160px]">{role.label || role.id}</span>
                          <button
                            type="button"
                            className="rounded-sm p-0.5 hover:bg-slate-200/80 dark:hover:bg-slate-700/80"
                            aria-label={`Remove ${role.label || role.id}`}
                            onClick={() => setUserRoles((prev) => prev.filter((r) => r.id !== role.id))}
                          >
                            <X className="h-3 w-3" />
                          </button>
                        </Badge>
                      ))}
                    </div>
                  ) : null}
                  <Button type="button" variant="outline" size="sm" onClick={() => setRolesPickerOpen(true)}>
                    {pickRolesLabel}
                  </Button>
                </div>
              ) : null}

              {hasEntityTypeGroup && entityTypeGroupId ? (
                <div className="space-y-2">
                  <div className="space-y-1">
                    <p className="text-sm font-medium text-slate-800 dark:text-slate-100">{entityTypesLabel}</p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">{entityTypesHint}</p>
                  </div>
                  {entityTypes.length > 0 ? (
                    <div className="flex flex-wrap gap-1.5">
                      {entityTypes.map((entityType) => (
                        <Badge
                          key={entityType.id}
                          variant="secondary"
                          className="gap-1 pe-1 max-w-full"
                          title={entityType.label || entityType.id}
                        >
                          <span className="truncate max-w-[160px]">{entityType.label || entityType.id}</span>
                          <button
                            type="button"
                            className="rounded-sm p-0.5 hover:bg-slate-200/80 dark:hover:bg-slate-700/80"
                            aria-label={`Remove ${entityType.label || entityType.id}`}
                            onClick={() =>
                              setEntityTypes((prev) => prev.filter((et) => et.id !== entityType.id))
                            }
                          >
                            <X className="h-3 w-3" />
                          </button>
                        </Badge>
                      ))}
                    </div>
                  ) : null}
                  <Button type="button" variant="outline" size="sm" onClick={() => setEntityTypesPickerOpen(true)}>
                    {pickEntityTypesLabel}
                  </Button>
                </div>
              ) : null}
            </div>
            <DialogFooter className="gap-2">
              <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                {btnCancel}
              </Button>
              <Button type="button" onClick={handleSubmit}>
                {isEdit ? btnSave : btnContinue}
              </Button>
            </DialogFooter>
          </DialogContent>
        ) : null}
      </Dialog>

      <PopupPicker
        isOpen={rolesPickerOpen && !accessToAllOrganization}
        onClose={() => setRolesPickerOpen(false)}
        schemaId={USER_ROLES_SCHEMA_ID}
        allowMultiselect
        selectedIds={userRoles.map((r) => r.id)}
        title={userRolesLabel}
        description={userRolesHint}
        onSelect={(selections) => {
          setUserRoles(
            normalizeUserRoleSelections(
              selections.map((s) => ({
                id: s.id,
                label: s.label,
                icon: s.icon,
                color: s.color,
              })),
            ),
          );
          setRolesPickerOpen(false);
        }}
      />

      <PopupPicker
        isOpen={entityTypesPickerOpen && hasEntityTypeGroup && Boolean(entityTypeGroupId)}
        onClose={() => setEntityTypesPickerOpen(false)}
        sourceUrl={
          entityTypeGroupId
            ? buildReferenceFilterUrl({
                referenceSchema: 'parameter-groups',
                referenceRelationTypeId: 'HAS_PARAMETER_ITEM',
                referenceEntityId: String(entityTypeGroupId),
                targetSchema: 'parameter-items',
                queryParams: { parameterType: 'entity-type' },
              })
            : ''
        }
        columnMap={buildDefaultAllRelationsColumnMap()}
        allowMultiselect
        selectedIds={entityTypes.map((et) => et.id)}
        excludeIds={
          !hasEntityTypeGroup || !entityTypeGroupId
            ? []
            : isEdit
              ? existingTypes
                  .filter((ct) => ct.id !== editingContentType?.id)
                  .flatMap((ct) => (ct.entityTypes ?? []).map((et) => et.id))
              : existingTypes.flatMap((ct) => (ct.entityTypes ?? []).map((et) => et.id))
        }
        title={entityTypesLabel}
        description={entityTypesHint}
        onSelect={(selections) => {
          setEntityTypes(
            normalizeEntityTypeSelections(
              selections.map((s) => ({
                id: s.id,
                label: s.label,
                icon: s.icon,
                color: s.color,
              })),
            ),
          );
          setEntityTypesPickerOpen(false);
        }}
      />
    </>
  );
}
