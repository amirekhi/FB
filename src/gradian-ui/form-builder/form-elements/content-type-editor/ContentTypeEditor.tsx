'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { FlaskConical, Plus } from 'lucide-react';
import { ulid } from 'ulid';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { toast } from '@/components/ui/sonner';
import { SchemaFormWrapper } from '@/gradian-ui/form-builder/components/FormLifecycleManager';
import { Modal } from '@/gradian-ui/data-display/components/Modal';
import type {
  ContentTypeEditorChromeContext,
  ContentTypeRule,
  ContentTypeRuleType,
  FormData,
  FormSchema,
  SchemaContentType,
} from '@/gradian-ui/schema-manager/types/form-schema';
import { getDefaultLanguage, getT, resolveFromTranslationsArray, resolveDisplayLabel } from '@/gradian-ui/shared/utils/translation-utils';
import { useLanguageStore } from '@/stores/language.store';
import { TRANSLATION_KEYS } from '@/gradian-ui/shared/translations';
import {
  buildInitialValuesFromContentTypeFieldDefaults,
  mergeFormValuesIntoContentTypeFieldDefaults,
} from '@/gradian-ui/form-builder/utils/content-type-rule-renderer';
import { ConfirmationMessage } from '@/gradian-ui/form-builder/form-elements/components/ConfirmationMessage';
import {
  AddContentTypeDialog,
  type ContentTypeEntityTypeSelection,
  type ContentTypeUserRoleSelection,
} from './AddContentTypeDialog';
import { ContentTypeRuleEditor } from './ContentTypeRuleEditor';
import { ContentTypePreviewApplyBar } from './ContentTypePreviewApplyBar';
import { formatFieldValue } from '@/gradian-ui/data-display/table/utils/field-formatters';
import { ContentTypeList } from './ContentTypeList';
import { EntityTypePickerDialog } from './EntityTypePickerDialog';
import { RulesInsightDialog, type RulesInsightRow } from './RulesInsightDialog';
import { BusinessRulesPickerDialog } from './BusinessRulesPickerDialog';
import { SchemaContentTypeSimulateModal } from './SchemaContentTypeSimulateModal';
import { ContentTypePreviewLinkedBusinessRules } from './ContentTypePreviewLinkedBusinessRules';
import {
  fetchBusinessRulesForSchema,
  businessRuleListItemToRule,
  type BusinessRuleListItem,
} from '@/gradian-ui/form-builder/utils/content-type-business-rules-api';
import type { BusinessRule } from '@/domains/business-rule-engine/types';
import { getSystemSectionFields } from '@/gradian-ui/form-builder/configs/system-section-fields';
import { getEffectiveWizards } from '@/gradian-ui/form-builder/utils/content-type-rule-renderer';
import { hasIncompleteContentTypes } from '@/gradian-ui/form-builder/utils/content-type-completeness.util';

export interface ContentTypeEditorProps {
  schema: FormSchema;
  contentTypes: SchemaContentType[];
  onChange: (next: SchemaContentType[]) => void;
  readonly?: boolean;
  hideDefaultSelector?: boolean;
  hideAddButton?: boolean;
  allowPreviewSelectionWhenReadonly?: boolean;
  allowPreviewModalWhenReadonly?: boolean;
  allowRulesInsightWhenReadonly?: boolean;
  allowEntityTypePickerWhenReadonly?: boolean;
  activeContentTypeId?: string | null;
  onActiveContentTypeIdChange?: (contentTypeId: string | null) => void;
  /** Extra controls in the card header (e.g. schema builder Simulate). */
  headerEndActions?: React.ReactNode;
  /** When true, opens the schema-level simulate modal (uses current `schema` prop). */
  enableSchemaSimulate?: boolean;
  /** Bumps when the parent refetches business rules (e.g. schema editor tab). */
  businessRulesRefreshNonce?: number;
  /** Called after a business rule is saved from the link-rules picker so the parent can refetch the tab list. */
  onBusinessRulesPersisted?: () => void;
}

function cloneContentTypes(cts: SchemaContentType[]): SchemaContentType[] {
  return JSON.parse(JSON.stringify(cts));
}

function normalizeContentTypeDefaults(cts: SchemaContentType[]): SchemaContentType[] {
  if (cts.length === 0) return cts;

  const defaultIndex = cts.findIndex((ct) => ct.isDefault);
  const resolvedDefaultIndex = defaultIndex >= 0 ? defaultIndex : 0;

  return cts.map((ct, index) => ({
    ...ct,
    isDefault: index === resolvedDefaultIndex,
  }));
}

function hasDefaultNormalizationChanges(cts: SchemaContentType[]): boolean {
  const normalized = normalizeContentTypeDefaults(cts);
  return normalized.some((ct, index) => Boolean(cts[index]?.isDefault) !== Boolean(ct.isDefault));
}

function upsertRule(rules: ContentTypeRule[], rule: ContentTypeRule): ContentTypeRule[] {
  const next = [...(rules || [])];
  const ix = next.findIndex((r) => r.objectType === rule.objectType && r.objectId === rule.objectId);
  if (ix === -1) {
    next.push(rule);
  } else {
    next[ix] = { ...next[ix], ...rule };
  }
  return next;
}

function removeRule(rules: ContentTypeRule[], target: ContentTypeEditorChromeContext): ContentTypeRule[] {
  return (rules || []).filter((rule) => !(rule.objectType === target.objectType && rule.objectId === target.objectId));
}

function formatDefaultValue(value: unknown): string {
  if (value === undefined) return '-';
  if (value === null) return 'null';
  if (typeof value === 'string') return value;
  if (typeof value === 'number' || typeof value === 'boolean') return String(value);
  try {
    return JSON.stringify(value);
  } catch {
    return String(value);
  }
}

function renderDefaultValue(
  rule: ContentTypeRule,
  field:
    | {
        id: string;
        name: string;
        component?: string;
        role?: string;
        options?: Array<{
          id?: string;
          label?: string | Array<Record<string, string>>;
          value?: string;
          icon?: string;
          color?: string;
        }>;
        targetSchema?: string;
      }
    | null
    | undefined,
): React.ReactNode {
  if (rule.defaultValue === undefined) return '-';
  if (rule.objectType !== 'field' || !field) return formatDefaultValue(rule.defaultValue);

  const row = { [field.name]: rule.defaultValue } as Record<string, unknown>;
  return formatFieldValue(field, rule.defaultValue, row, false);
}

export function ContentTypeEditor({
  schema,
  contentTypes,
  onChange,
  readonly = false,
  hideDefaultSelector = false,
  hideAddButton = false,
  allowPreviewSelectionWhenReadonly = false,
  allowPreviewModalWhenReadonly = false,
  allowRulesInsightWhenReadonly = false,
  allowEntityTypePickerWhenReadonly = false,
  activeContentTypeId,
  onActiveContentTypeIdChange,
  headerEndActions,
  enableSchemaSimulate = false,
  businessRulesRefreshNonce = 0,
  onBusinessRulesPersisted,
}: ContentTypeEditorProps) {
  const language = useLanguageStore((s) => s.language) ?? getDefaultLanguage();
  const defaultLang = getDefaultLanguage();
  const list = Array.isArray(contentTypes) ? contentTypes : [];

  const [localBusinessRulesRefreshNonce, setLocalBusinessRulesRefreshNonce] = useState(0);
  const notifyBusinessRulesListStale = useCallback(() => {
    if (onBusinessRulesPersisted) onBusinessRulesPersisted();
    else setLocalBusinessRulesRefreshNonce((n) => n + 1);
  }, [onBusinessRulesPersisted]);

  const [activePreviewId, setActivePreviewId] = useState<string | null>(activeContentTypeId ?? null);
  const [previewModalOpen, setPreviewModalOpen] = useState(false);
  const [previewModalMode, setPreviewModalMode] = useState<'form' | 'rules'>('form');
  const [addOpen, setAddOpen] = useState(false);
  const [editingContentTypeId, setEditingContentTypeId] = useState<string | null>(null);
  const [ruleTarget, setRuleTarget] = useState<ContentTypeEditorChromeContext | null>(null);
  const [rulesInsightContentTypeId, setRulesInsightContentTypeId] = useState<string | null>(null);
  const [entityTypePickerContentTypeId, setEntityTypePickerContentTypeId] = useState<string | null>(null);
  const [businessRulesPickerContentTypeId, setBusinessRulesPickerContentTypeId] = useState<string | null>(null);
  const [deleteContentTypeId, setDeleteContentTypeId] = useState<string | null>(null);
  const [businessRuleLabels, setBusinessRuleLabels] = useState<Record<string, string>>({});
  const [businessRulesList, setBusinessRulesList] = useState<BusinessRuleListItem[]>([]);
  const [simulateOpen, setSimulateOpen] = useState(false);

  const heading = getT(TRANSLATION_KEYS.SCHEMA_CONTENT_TYPES_HEADING, language, defaultLang);
  const addLabel = getT(TRANSLATION_KEYS.SCHEMA_CONTENT_TYPES_ADD, language, defaultLang);
  const emptyMsg = getT(TRANSLATION_KEYS.SCHEMA_CONTENT_TYPES_EMPTY, language, defaultLang);
  const previewFormLabel = getT(TRANSLATION_KEYS.SCHEMA_CONTENT_TYPE_PREVIEW_FORM, language, defaultLang);
  const previewRulesLabel = getT(TRANSLATION_KEYS.SCHEMA_CONTENT_TYPE_PREVIEW_RULES, language, defaultLang);
  const applyLabel = getT(TRANSLATION_KEYS.SCHEMA_CONTENT_TYPE_APPLY, language, defaultLang);
  const defaultLabel = getT(TRANSLATION_KEYS.FIELD_OPTION_DEFAULT, language, defaultLang);
  const closeLabel = getT(TRANSLATION_KEYS.BUTTON_CLOSE, language, defaultLang);
  const ruleTypeLabel = getT(TRANSLATION_KEYS.SCHEMA_CONTENT_TYPE_RULE_TYPE, language, defaultLang);
  const requiredLabel = getT(TRANSLATION_KEYS.SCHEMA_CONTENT_TYPE_RULE_REQUIRED, language, defaultLang);
  const requiredYesLabel = getT(TRANSLATION_KEYS.SCHEMA_CONTENT_TYPE_RULE_REQUIRED_YES, language, defaultLang);
  const requiredNoLabel = getT(TRANSLATION_KEYS.SCHEMA_CONTENT_TYPE_RULE_REQUIRED_NO, language, defaultLang);
  const requiredInheritLabel = getT(TRANSLATION_KEYS.SCHEMA_CONTENT_TYPE_RULE_REQUIRED_INHERIT, language, defaultLang);
  const requiredSendOnlyLabel = getT(
    TRANSLATION_KEYS.SCHEMA_CONTENT_TYPE_RULE_REQUIRED_SEND_ONLY,
    language,
    defaultLang,
  );
  const simulateLabel = getT(TRANSLATION_KEYS.SCHEMA_CONTENT_TYPE_SIMULATE, language, defaultLang);
  const brPickerTitle = getT(TRANSLATION_KEYS.SCHEMA_CONTENT_TYPE_BUSINESS_RULES_PICKER_TITLE, language, defaultLang);
  const brPickerHint = getT(TRANSLATION_KEYS.SCHEMA_CONTENT_TYPE_BUSINESS_RULES_PICKER_HINT, language, defaultLang);
  const saveRulesLabel = getT(TRANSLATION_KEYS.SCHEMA_CONTENT_TYPE_SAVE_RULE, language, defaultLang);
  const deleteConfirmTitle = getT(TRANSLATION_KEYS.SCHEMA_CONTENT_TYPE_DELETE_CONFIRM_TITLE, language, defaultLang);
  const deleteConfirmMessage = getT(TRANSLATION_KEYS.SCHEMA_CONTENT_TYPE_DELETE_CONFIRM_MESSAGE, language, defaultLang);
  const cancelLabel = getT(TRANSLATION_KEYS.BUTTON_CANCEL, language, defaultLang);
  const deleteLabel = getT(TRANSLATION_KEYS.BUTTON_DELETE, language, defaultLang);
  const incompleteSaveBlockedLabel = getT(
    TRANSLATION_KEYS.SCHEMA_CONTENT_TYPE_INCOMPLETE_SAVE_BLOCKED,
    language,
    defaultLang,
  );

  const humanRuleTypeById: Record<ContentTypeRuleType, string> = {
    editable: 'Editable',
    'read-only': 'Read-only',
    hidden: 'Hidden',
  };

  const onChangeRef = useRef(onChange);

  useEffect(() => {
    onChangeRef.current = onChange;
  }, [onChange]);

  useEffect(() => {
    if (!Array.isArray(contentTypes) || contentTypes.length === 0) return;
    if (!hasDefaultNormalizationChanges(contentTypes)) return;
    onChangeRef.current(cloneContentTypes(normalizeContentTypeDefaults(contentTypes)));
  }, [contentTypes]);

  useEffect(() => {
    if (activeContentTypeId === undefined) return;
    setActivePreviewId(activeContentTypeId);
  }, [activeContentTypeId]);

  useEffect(() => {
    let cancelled = false;
    const sid = String(schema?.id || '').trim();
    if (!sid) {
      setBusinessRuleLabels({});
      setBusinessRulesList([]);
      return;
    }
    void (async () => {
      try {
        const rows = await fetchBusinessRulesForSchema(sid);
        if (cancelled) return;
        const next: Record<string, string> = {};
        for (const r of rows) {
          if (r.id) next[r.id] = r.label || r.id;
        }
        setBusinessRuleLabels(next);
        setBusinessRulesList(rows);
      } catch {
        if (!cancelled) {
          setBusinessRuleLabels({});
          setBusinessRulesList([]);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [schema?.id, businessRulesRefreshNonce, localBusinessRulesRefreshNonce]);

  const handleAddConfirm = (payload: {
    label: Array<Record<string, string>>;
    mode: 'new' | 'copy';
    copyFromId?: string;
    userRoles: ContentTypeUserRoleSelection[];
    entityTypes: ContentTypeEntityTypeSelection[];
    accessToAllOrganization: boolean;
    editId?: string;
  }) => {
    const accessToAllOrganization = Boolean(payload.accessToAllOrganization);
    const userRoles = accessToAllOrganization
      ? []
      : Array.isArray(payload.userRoles)
        ? payload.userRoles
        : [];
    const entityTypes = Array.isArray(payload.entityTypes) ? payload.entityTypes : [];

    if (payload.editId) {
      const next = list.map((ct) =>
        ct.id !== payload.editId
          ? ct
          : {
              ...ct,
              label: payload.label,
              userRoles,
              entityTypes,
              accessToAllOrganization,
            },
      );
      onChange(cloneContentTypes(next));
      setEditingContentTypeId(null);
      return;
    }

    const id = ulid();
    const copied =
      payload.mode === 'copy' && payload.copyFromId
        ? JSON.parse(JSON.stringify(list.find((c) => c.id === payload.copyFromId)?.rules ?? []))
        : [];
    const next = normalizeContentTypeDefaults([
      ...list,
      {
        id,
        label: payload.label,
        rules: copied,
        entityTypes,
        userRoles,
        accessToAllOrganization,
        businessRuleIds: undefined,
        isDefault: false,
      },
    ]);
    onChange(cloneContentTypes(next));
    setActivePreviewId(id);
    onActiveContentTypeIdChange?.(id);
  };

  const handleSetDefaultContentType = (contentTypeId: string) => {
    const next = list.map((ct) => ({
      ...ct,
      isDefault: ct.id === contentTypeId,
    }));
    onChange(cloneContentTypes(next));
  };

  const handleDeleteContentType = useCallback(
    (contentTypeId: string) => {
      const remaining = list.filter((ct) => ct.id !== contentTypeId);
      const next = normalizeContentTypeDefaults(remaining);
      onChange(cloneContentTypes(next));
      if (activePreviewId === contentTypeId) {
        const nextActive = next.find((c) => c.isDefault)?.id ?? next[0]?.id ?? null;
        setActivePreviewId(nextActive);
        onActiveContentTypeIdChange?.(nextActive);
      }
      setDeleteContentTypeId(null);
    },
    [list, onChange, activePreviewId, onActiveContentTypeIdChange, setActivePreviewId, setDeleteContentTypeId],
  );

  const handleSaveRule = (contentTypeId: string, rule: ContentTypeRule) => {
    const next = list.map((ct) =>
      ct.id !== contentTypeId ? ct : { ...ct, rules: upsertRule(ct.rules ?? [], rule) },
    );
    onChange(cloneContentTypes(next));
  };

  const handleResetRule = (contentTypeId: string, targetCtx: ContentTypeEditorChromeContext) => {
    const next = list.map((ct) =>
      ct.id !== contentTypeId ? ct : { ...ct, rules: removeRule(ct.rules ?? [], targetCtx) },
    );
    onChange(cloneContentTypes(next));
  };

  const handleSaveBusinessRuleIds = useCallback(
    (contentTypeId: string, ids: string[]) => {
      const next = list.map((ct) =>
        ct.id !== contentTypeId ? ct : { ...ct, businessRuleIds: ids.length > 0 ? ids : undefined },
      );
      onChange(cloneContentTypes(next));
    },
    [list, onChange],
  );

  const handleSaveEntityTypes = useCallback(
    (contentTypeId: string, selections: Array<Record<string, unknown>>) => {
      const normalizedEntityTypes: Array<{ id: string; label?: string; icon?: string; color?: string }> = [];
      for (const selection of selections) {
        const id = String(selection.id ?? '').trim();
        if (!id) continue;
        normalizedEntityTypes.push({
          id,
          label: selection.label != null ? String(selection.label) : id,
          icon: selection.icon != null ? String(selection.icon) : undefined,
          color: selection.color != null ? String(selection.color) : undefined,
        });
      }

      const next = list.map((ct) => (ct.id === contentTypeId ? { ...ct, entityTypes: normalizedEntityTypes } : ct));
      onChange(cloneContentTypes(next));
    },
    [list, onChange],
  );

  const previewId = useMemo(() => {
    if (activePreviewId && list.some((c) => c.id === activePreviewId)) return activePreviewId;
    const defaultContentTypeId = list.find((c) => c.isDefault)?.id;
    return defaultContentTypeId ?? list[0]?.id ?? null;
  }, [list, activePreviewId]);

  const previewModalDescription = useMemo(() => {
    if (!previewId) return '';
    return (
      resolveFromTranslationsArray(
        list.find((c) => c.id === previewId)?.label ?? [],
        language,
        defaultLang,
      ) || previewId
    );
  }, [previewId, list, language, defaultLang]);

  /** Visible header line + full instructions for `DialogDescription` / screen readers (see Modal). */
  const previewModalAccessibilityDescription = useMemo(() => {
    const base =
      previewModalMode === 'rules'
        ? getT(TRANSLATION_KEYS.SCHEMA_CONTENT_TYPE_PREVIEW_RULES_ARIA_DESC, language, defaultLang)
        : getT(TRANSLATION_KEYS.SCHEMA_CONTENT_TYPE_PREVIEW_MODAL_ARIA_DESC, language, defaultLang);
    const name = previewModalDescription.trim();
    return name ? `${base} — ${name}` : base;
  }, [language, defaultLang, previewModalDescription, previewModalMode]);

  const previewModalTitle = useMemo(() => {
    const name = previewModalDescription.trim();
    if (previewModalMode === 'rules') {
      return name ? `${previewRulesLabel}: ${name}` : previewRulesLabel;
    }
    return name ? `Content Type: ${name}` : 'Content Type';
  }, [previewModalDescription, previewModalMode, previewRulesLabel]);

  const previewSchema = useMemo(
    () => ({ ...schema, contentTypes: list }),
    [schema, list],
  );

  const businessRulesById = useMemo(() => {
    const m = new Map<string, BusinessRule>();
    for (const item of businessRulesList) {
      const id = String(item.id || '').trim();
      if (!id) continue;
      try {
        m.set(id, businessRuleListItemToRule(item));
      } catch {
        // Skip malformed list payloads
      }
    }
    return m;
  }, [businessRulesList]);

  const previewContentTypeBusinessRuleIds = useMemo(
    () => (previewId ? list.find((c) => c.id === previewId)?.businessRuleIds : undefined),
    [list, previewId],
  );

  const wizardsById = useMemo(
    () =>
      new Map(
        (schema.wizards ?? []).map((wizard) => [
          wizard.id,
          resolveFromTranslationsArray(wizard.title, language, defaultLang) || wizard.id,
        ]),
      ),
    [schema.wizards, language, defaultLang],
  );

  type SectionInsightMeta = {
    label: string;
    wizardId: string | null;
  };

  type FieldInsightMeta = {
    label: string;
    sectionId: string;
  };

  const sectionsById = useMemo(
    () => {
      const firstWizardId = getEffectiveWizards(schema)[0]?.id ?? null;
      const sectionPairs: Array<[string, SectionInsightMeta]> = (schema.sections ?? []).map((section) => [
        section.id,
        {
          label:
            resolveFromTranslationsArray(section.titleTranslations ?? [], language, defaultLang) ||
            section.title ||
            section.id,
          wizardId: section.wizardId ?? null,
        },
      ]);
      // Synthetic section for dynamic system fields.
      sectionPairs.push([
        'system-section',
        {
          label: 'System Section',
          wizardId: firstWizardId,
        },
      ]);
      return new Map(sectionPairs);
    },
    [schema, schema.sections, language, defaultLang],
  );

  const fieldsById = useMemo(
    () => {
      const fieldPairs: Array<[string, FieldInsightMeta]> = (schema.fields ?? []).map((field) => [
        field.id,
        {
          label:
            resolveFromTranslationsArray(field.translations ?? [], language, defaultLang) ||
            resolveDisplayLabel(field.label) ||
            field.name ||
            field.id,
          sectionId: field.sectionId,
        },
      ]);

      // Add dynamic system-section fields so Rules Insight can resolve labels/hierarchy.
      const systemFieldConfigs = getSystemSectionFields(schema, {});
      for (const config of systemFieldConfigs) {
        const field = config.getFieldConfig(schema, {});
        const fieldId = String(field.id || '').trim();
        if (!fieldId) continue;
        fieldPairs.push([
          fieldId,
          {
            label: String(field.label || field.name || fieldId),
            sectionId: 'system-section',
          },
        ]);
      }

      return new Map(fieldPairs);
    },
    [schema, schema.fields, language, defaultLang],
  );

  const rulesInsightContentType = useMemo(
    () => list.find((ct) => ct.id === rulesInsightContentTypeId) ?? null,
    [list, rulesInsightContentTypeId],
  );

  const rulesInsightRows = useMemo<RulesInsightRow[]>(() => {
    const contentType = rulesInsightContentType;
    if (!contentType) return [];

    const objectTypeWeight: Record<ContentTypeRule['objectType'], number> = {
      wizard: 0,
      section: 1,
      field: 2,
    };

    return [...(contentType.rules ?? [])]
      .sort((a, b) => objectTypeWeight[a.objectType] - objectTypeWeight[b.objectType] || a.objectId.localeCompare(b.objectId))
      .map((rule) => {
        let targetLabel = rule.objectId;
        let hierarchyParts: string[] = [];

        if (rule.objectType === 'wizard') {
          targetLabel = wizardsById.get(rule.objectId) ?? rule.objectId;
          hierarchyParts = [targetLabel];
        } else if (rule.objectType === 'section') {
          const section = sectionsById.get(rule.objectId);
          targetLabel = section?.label ?? rule.objectId;
          const wizardLabel = section?.wizardId ? wizardsById.get(section.wizardId) : undefined;
          hierarchyParts = [wizardLabel, targetLabel].filter(Boolean) as string[];
        } else {
          const field = fieldsById.get(rule.objectId);
          targetLabel = field?.label ?? rule.objectId;
          const section = field?.sectionId ? sectionsById.get(field.sectionId) : undefined;
          const wizardLabel = section?.wizardId ? wizardsById.get(section.wizardId) : undefined;
          hierarchyParts = [wizardLabel, section?.label, targetLabel].filter(Boolean) as string[];
        }

        return {
          ...rule,
          targetLabel,
          hierarchy: hierarchyParts.join(' > '),
          requiredText:
            rule.required === undefined
              ? requiredInheritLabel
              : !rule.required
                ? requiredNoLabel
                : rule.requiredWhen === 'sendOnly'
                  ? requiredSendOnlyLabel
                  : requiredYesLabel,
          defaultValueNode:
            rule.objectType === 'field'
              ? renderDefaultValue(
                  rule,
                  (() => {
                    const schemaField = schema.fields?.find((field) => field.id === rule.objectId);
                    if (schemaField) return schemaField;
                    const dynamicField = fieldsById.get(rule.objectId);
                    if (!dynamicField) return null;
                    return {
                      id: rule.objectId,
                      name: rule.objectId,
                      component: 'text',
                    };
                  })(),
                )
              : renderDefaultValue(rule, null),
        };
      });
  }, [
    rulesInsightContentType,
    wizardsById,
    sectionsById,
    fieldsById,
    schema.fields,
    requiredInheritLabel,
    requiredYesLabel,
    requiredNoLabel,
    requiredSendOnlyLabel,
  ]);

  const rulesInsightTitle = useMemo(() => {
    if (!rulesInsightContentType) return '';
    return resolveFromTranslationsArray(rulesInsightContentType.label, language, defaultLang) || rulesInsightContentType.id;
  }, [rulesInsightContentType, language, defaultLang]);

  const businessRulesPickerContentType = useMemo(() => {
    if (!businessRulesPickerContentTypeId) return null;
    return list.find((c) => c.id === businessRulesPickerContentTypeId) ?? null;
  }, [list, businessRulesPickerContentTypeId]);

  const businessRulesPickerDialogTitle = useMemo(() => {
    if (!businessRulesPickerContentType) return brPickerTitle;
    const ctTitle =
      resolveFromTranslationsArray(businessRulesPickerContentType.label, language, defaultLang) ||
      businessRulesPickerContentType.id;
    return `${brPickerTitle} · ${ctTitle}`;
  }, [businessRulesPickerContentType, brPickerTitle, language, defaultLang]);

  const hasEntityTypeGroup = useMemo(() => Boolean(schema.entityTypeGroup?.[0]?.id), [schema.entityTypeGroup]);

  const entityTypeGroupId = useMemo(() => {
    const primaryEntityTypeGroupId = schema.entityTypeGroup?.[0]?.id;
    return primaryEntityTypeGroupId ? String(primaryEntityTypeGroupId) : null;
  }, [schema.entityTypeGroup]);

  const previewInitialValues = useMemo(
    () => buildInitialValuesFromContentTypeFieldDefaults(previewSchema, previewId),
    [previewSchema, previewId],
  );

  const handlePreviewToolbarApply = useCallback(
    (getValues: () => FormData) => {
      if (!previewId || readonly) return;
      const values = getValues();
      const merged = mergeFormValuesIntoContentTypeFieldDefaults(list, previewId, previewSchema, values);
      onChange(cloneContentTypes(merged));
      toast.success('Content type annotations applied.');
      setPreviewModalOpen(false);
    },
    [previewId, readonly, previewSchema, onChange, list, setPreviewModalOpen],
  );

  const chrome = useMemo(() => {
    if (!previewId || previewModalMode === 'rules') return undefined;
    if (readonly) return undefined;
    return {
      onOpenRuleEditor: (ctx: ContentTypeEditorChromeContext) => {
        setRuleTarget(ctx);
      },
    };
  }, [previewId, previewModalMode, readonly, setRuleTarget]);

  return (
    <Card className="border border-slate-200 dark:border-slate-700 rounded-2xl bg-slate-50 dark:bg-slate-800/30 overflow-visible">
      <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2 space-y-0">
        <CardTitle className="text-base">{heading}</CardTitle>
        <div className="flex flex-wrap items-center gap-2">
          {headerEndActions}
          {enableSchemaSimulate ? (
            <Button type="button" size="sm" variant="outline" className="gap-1.5" onClick={() => setSimulateOpen(true)}>
              <FlaskConical className="h-4 w-4 shrink-0" aria-hidden />
              {simulateLabel}
            </Button>
          ) : null}
          {!hideAddButton ? (
            <Button type="button" size="sm" variant="outline" className="gap-1.5" disabled={readonly} onClick={() => {
              setEditingContentTypeId(null);
              setAddOpen(true);
            }}>
              <Plus className="h-4 w-4 shrink-0" aria-hidden />
              {addLabel}
            </Button>
          ) : null}
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {list.length === 0 ? (
          <p className="text-sm text-slate-600 dark:text-slate-400">{emptyMsg}</p>
        ) : (
          <>
            <ContentTypeList
              list={list}
              previewId={previewId}
              language={language}
              defaultLang={defaultLang}
              readonly={readonly}
              hideDefaultSelector={hideDefaultSelector}
              allowPreviewSelectionWhenReadonly={allowPreviewSelectionWhenReadonly}
              allowPreviewModalWhenReadonly={allowPreviewModalWhenReadonly}
              allowRulesInsightWhenReadonly={allowRulesInsightWhenReadonly}
              allowEntityTypePickerWhenReadonly={allowEntityTypePickerWhenReadonly}
              defaultLabel={defaultLabel}
              previewFormLabel={previewFormLabel}
              previewRulesLabel={previewRulesLabel}
              hasEntityTypeGroup={hasEntityTypeGroup}
              businessRuleLabels={businessRuleLabels}
              onSetDefault={handleSetDefaultContentType}
              onSetActivePreview={(id) => {
                setActivePreviewId(id);
                onActiveContentTypeIdChange?.(id);
              }}
              onOpenPreviewModal={(id) => {
                setActivePreviewId(id);
                setPreviewModalMode('form');
                setPreviewModalOpen(true);
              }}
              onOpenRulesPreviewModal={(id) => {
                setActivePreviewId(id);
                setPreviewModalMode('rules');
                setPreviewModalOpen(true);
              }}
              onOpenRulesInsight={setRulesInsightContentTypeId}
              onOpenEntityTypePicker={setEntityTypePickerContentTypeId}
              onOpenBusinessRulesPicker={readonly ? undefined : setBusinessRulesPickerContentTypeId}
              onEdit={
                readonly
                  ? undefined
                  : (id) => {
                      setEditingContentTypeId(id);
                      setAddOpen(true);
                    }
              }
              onDelete={
                readonly
                  ? undefined
                  : (id) => {
                      setDeleteContentTypeId(id);
                    }
              }
            />
            {!readonly && hasIncompleteContentTypes(list) ? (
              <p className="text-xs text-amber-700 dark:text-amber-300">{incompleteSaveBlockedLabel}</p>
            ) : null}
          </>
        )}
      </CardContent>

      <Modal
        isOpen={previewModalOpen}
        onClose={() => setPreviewModalOpen(false)}
        title={previewModalTitle}
        description={previewModalAccessibilityDescription}
        size="xl"
        showCloseButton={false}
        enableMaximize
      >
        {previewId && previewModalOpen ? (
          <SchemaFormWrapper
            key={`preview-${previewModalMode}-${previewId}`}
            schema={previewSchema}
            onSubmit={async () => {}}
            onReset={() => {}}
            initialValues={previewInitialValues}
            hideActions
            hideCollapseExpandButtons
            forceExpandedSections
            hideGoToTopButton
            activeContentTypeId={previewId}
            contentTypeEditorChrome={chrome}
            disabled={false}
            skipWizardStepValidation
            formLeadingToolbar={
              previewModalMode === 'rules' ? undefined : (
                <>
                  <ContentTypePreviewApplyBar
                    disabled={readonly}
                    applyLabel={applyLabel}
                    rulesInsightLabel="Rules insight"
                    onApply={handlePreviewToolbarApply}
                    onOpenRulesInsight={() => {
                      if (!previewId) return;
                      setRulesInsightContentTypeId(previewId);
                    }}
                  />
                  <ContentTypePreviewLinkedBusinessRules
                    businessRuleIds={previewContentTypeBusinessRuleIds}
                    ruleLabels={businessRuleLabels}
                    rulesById={businessRulesById}
                  />
                </>
              )
            }
          />
        ) : null}
      </Modal>

      {!readonly ? (
        <AddContentTypeDialog
          open={addOpen}
          onOpenChange={(open) => {
            setAddOpen(open);
            if (!open) setEditingContentTypeId(null);
          }}
          existingTypes={list}
          editingContentType={
            editingContentTypeId ? list.find((ct) => ct.id === editingContentTypeId) ?? null : null
          }
          onConfirm={handleAddConfirm}
          entityTypeGroupId={entityTypeGroupId}
          hasEntityTypeGroup={hasEntityTypeGroup}
        />
      ) : null}

      <ContentTypeRuleEditor
        open={!!ruleTarget}
        onOpenChange={(o) => {
          if (!o) setRuleTarget(null);
        }}
        contentTypes={list}
        activeContentTypeId={previewId}
        target={ruleTarget}
        onSave={handleSaveRule}
        onReset={handleResetRule}
      />

      <EntityTypePickerDialog
        openForContentTypeId={entityTypePickerContentTypeId}
        readonly={readonly}
        list={list}
        entityTypeGroupId={entityTypeGroupId}
        hasEntityTypeGroup={hasEntityTypeGroup}
        onClose={() => setEntityTypePickerContentTypeId(null)}
        onSave={handleSaveEntityTypes}
      />

      <RulesInsightDialog
        contentType={rulesInsightContentType}
        title={rulesInsightTitle}
        rows={rulesInsightRows}
        closeLabel={closeLabel}
        ruleTypeLabel={ruleTypeLabel}
        requiredLabel={requiredLabel}
        humanRuleTypeById={humanRuleTypeById}
        onClose={() => setRulesInsightContentTypeId(null)}
      />

      <BusinessRulesPickerDialog
        open={Boolean(businessRulesPickerContentTypeId)}
        onOpenChange={(o) => {
          if (!o) setBusinessRulesPickerContentTypeId(null);
        }}
        rules={businessRulesList}
        selectedIds={
          businessRulesPickerContentTypeId
            ? (list.find((c) => c.id === businessRulesPickerContentTypeId)?.businessRuleIds ?? []).filter(Boolean)
            : []
        }
        readonly={readonly}
        title={businessRulesPickerDialogTitle}
        description={brPickerHint}
        saveLabel={saveRulesLabel}
        closeLabel={closeLabel}
        processSchemaId={String(schema?.id || '') || null}
        onSave={(ids) => {
          if (!businessRulesPickerContentTypeId) return;
          handleSaveBusinessRuleIds(businessRulesPickerContentTypeId, ids);
        }}
        onAfterNestedRulePersist={notifyBusinessRulesListStale}
      />

      {enableSchemaSimulate ? (
        <SchemaContentTypeSimulateModal open={simulateOpen} onClose={() => setSimulateOpen(false)} schema={schema} />
      ) : null}

      <ConfirmationMessage
        isOpen={Boolean(deleteContentTypeId)}
        onOpenChange={(open) => {
          if (!open) setDeleteContentTypeId(null);
        }}
        title={deleteConfirmTitle}
        message={deleteConfirmMessage}
        variant="destructive"
        buttons={[
          {
            label: cancelLabel,
            variant: 'outline',
            action: () => setDeleteContentTypeId(null),
          },
          {
            label: deleteLabel,
            variant: 'destructive',
            icon: 'Trash2',
            action: () => {
              if (!deleteContentTypeId) return;
              handleDeleteContentType(deleteContentTypeId);
            },
          },
        ]}
      />
    </Card>
  );
}
