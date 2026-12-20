'use client';

import React, { useMemo, useCallback, useState, useEffect } from 'react';
import { ALL_RELATIONS_GROUPED_DATA_PATH } from '@/gradian-ui/shared/utils/column-mapper';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover';
import { Code2, Bookmark, CheckCircle2, Copy, ShieldCheck, Workflow } from 'lucide-react';
import type { FormSchema, FormField, SchemaDefaultView } from '@/gradian-ui/schema-manager/types/form-schema';
import type { FilterGroup, FilterItem } from '@/gradian-ui/data-display/types';
import { Modal } from '@/gradian-ui/data-display/components/Modal';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  DIALOG_SECTION_DIVIDER_CLASSES,
} from '@/gradian-ui/shared/configs/ui-config';
import type { SortConfig } from '@/gradian-ui/shared/utils/sort-utils';
import {
  cloneFilterGroup,
  createRootFilterGroupWithBlankCondition,
  createRootFilterGroupWithDefaultChildGroup,
  ensureBusinessRuleDialogRoot,
  fromGenoraFilterPayload,
  isFilterGroupEmpty,
  normalizeToFilterGroup,
  toGenoraFilterPayload,
  validateFilterGroup,
  validateGenoraFilterJson,
} from '@/gradian-ui/data-display/utils/filter-group.util';
import {
  buildListQueryYamlString,
  parseListQueryYaml,
} from '@/gradian-ui/data-display/utils/list-query-yaml.util';
import {
  deleteListFilterPreset,
  loadListFilterPresets,
  saveListFilterPreset,
  type ListFilterPreset,
} from '@/gradian-ui/data-display/utils/list-filter-presets.util';
import {
  enrichFilterFromMatchingDefaultView,
  findMatchingSchemaDefaultView,
  getDefaultViewFilterGroup,
  normalizeSchemaDefaultViews,
  summarizeDefaultView,
} from '@/gradian-ui/schema-manager/utils/default-views.util';
import { DefaultViewIcon } from '@/gradian-ui/schema-manager/components/DefaultViewIcon';
import { FilterGroupEditor } from '@/gradian-ui/data-display/components/filter-builder';
import {
  getDefaultLanguage,
  getT,
  isRTL,
  resolveDisplayLabel,
} from '@/gradian-ui/shared/utils/translation-utils';
import { useLanguageStore } from '@/stores/language.store';
import { TRANSLATION_KEYS } from '@/gradian-ui/shared/translations';
import { getSystemFieldsList } from '@/gradian-ui/shared/utils/field-label';
import { getSchemaTranslatedSingularName } from '@/gradian-ui/schema-manager/utils/schema-utils';
import { cn } from '@/lib/utils';
import { toast } from '@/components/ui/sonner';
import { getSystemSectionFields } from '@/gradian-ui/form-builder/configs/system-section-fields';
import {
  getSystemSectionFieldOptionsFromConfigs,
  SYSTEM_SECTION_BUILDER_PREVIEW_VALUES,
} from '@/gradian-ui/form-builder/utils/required-system-section-fields.util';
import { buildFilterFieldOptions } from '@/gradian-ui/data-display/utils/filter-field-options.util';
export interface DataFilterDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  schema: FormSchema | null;
  value: FilterGroup | FilterItem[];
  onChange: (filterGroup: FilterGroup) => void;
  excludedFieldIds?: Set<string>;
  onApply?: () => void;
  title?: string;
  /**
   * Business-rule builder context: Conditions wording and violet primary actions.
   */
  usedInBusinessRule?: boolean;
  /**
   * When set with `usedInBusinessRule`, shows a graph toggle beside Advanced
   * and renders this content while the graph view is open.
   */
  renderConditionGraph?: (filterGroup: FilterGroup) => React.ReactNode;
  /**
   * When a schema default view is loaded from the presets popover,
   * parent can apply sorting/grouping (and optionally close).
   */
  onApplySchemaDefaultView?: (view: SchemaDefaultView) => void;
  /**
   * Fired from Clear all when the current filter matched a schema default view.
   * Parent should reset sort/group to schema defaults (not leave the view's sort/group).
   */
  onClearSchemaDefaultView?: (view: SchemaDefaultView) => void;
  /** Current list sort — included in Advanced YAML (select/sort). */
  sortConfig?: SortConfig[];
  onSortChange?: (sortConfig: SortConfig[]) => void;
  /** Current list grouping — included in Advanced YAML (groupOrder). */
  groupConfig?: { column: string }[];
  onGroupChange?: (columns: { column: string }[]) => void;
  /** Current page size — maps to pagination.limit in YAML. */
  pageSize?: number | 'all';
  onPageSizeChange?: (pageSize: number | 'all') => void;
  /** ACL company scope currently applied on the list (shown / intersected on apply). */
  companyIds?: string[];
  /** When true, stack above elevated host dialogs (e.g. group approval). */
  elevated?: boolean;
  /** Stack tier when elevated (2 = drawer, 3 = graph, 4 = above AI agent). */
  elevatedStack?: 1 | 2 | 3 | 4;
}

export function DataFilterDialog({
  open,
  onOpenChange,
  schema,
  value,
  onChange,
  excludedFieldIds,
  onApply,
  title,
  usedInBusinessRule = false,
  renderConditionGraph,
  onApplySchemaDefaultView,
  onClearSchemaDefaultView,
  sortConfig = [],
  onSortChange,
  groupConfig = [],
  onGroupChange,
  pageSize,
  onPageSizeChange,
  companyIds,
  elevated,
  elevatedStack,
}: DataFilterDialogProps) {
  const language = useLanguageStore((s) => s.language) ?? getDefaultLanguage();
  const defaultLang = getDefaultLanguage();
  const dir = language ? (isRTL(language) ? 'rtl' : 'ltr') : undefined;

  const [root, setRoot] = useState<FilterGroup>(() => normalizeToFilterGroup(value));
  const [initialRoot, setInitialRoot] = useState<FilterGroup>(() =>
    normalizeToFilterGroup(value),
  );
  const [validationError, setValidationError] = useState<string | null>(null);
  const [invalidIds, setInvalidIds] = useState<Set<string>>(new Set());
  const [showAdvancedJson, setShowAdvancedJson] = useState(false);
  const [showConditionGraph, setShowConditionGraph] = useState(false);
  const [advancedTab, setAdvancedTab] = useState<'json' | 'yaml'>('json');
  const [jsonDraft, setJsonDraft] = useState('');
  const [jsonStatus, setJsonStatus] = useState<'idle' | 'valid' | 'invalid'>('idle');
  const [jsonStatusMessage, setJsonStatusMessage] = useState<string | null>(null);
  const [yamlDraft, setYamlDraft] = useState('');
  const [yamlStatus, setYamlStatus] = useState<'idle' | 'valid' | 'invalid'>('idle');
  const [yamlStatusMessage, setYamlStatusMessage] = useState<string | null>(null);
  const [presets, setPresets] = useState<ListFilterPreset[]>([]);
  const [presetPopoverOpen, setPresetPopoverOpen] = useState(false);
  const [presetName, setPresetName] = useState('');

  const createEmptyDialogRoot = useCallback(
    () =>
      usedInBusinessRule
        ? createRootFilterGroupWithDefaultChildGroup()
        : createRootFilterGroupWithBlankCondition(),
    [usedInBusinessRule],
  );

  const normalizeDialogRoot = useCallback(
    (group: FilterGroup) => {
      if (isFilterGroupEmpty(group)) {
        return createEmptyDialogRoot();
      }
      return usedInBusinessRule ? ensureBusinessRuleDialogRoot(group) : group;
    },
    [createEmptyDialogRoot, usedInBusinessRule],
  );

  useEffect(() => {
    if (!open) return;
    let next = enrichFilterFromMatchingDefaultView(value, schema?.defaultViews);
    next = normalizeDialogRoot(next);
    setRoot(next);
    setInitialRoot(cloneFilterGroup(next));
    setValidationError(null);
    setInvalidIds(new Set());
    setShowAdvancedJson(false);
    setShowConditionGraph(false);
    setAdvancedTab('json');
    setJsonStatus('idle');
    setJsonStatusMessage(null);
    setYamlStatus('idle');
    setYamlStatusMessage(null);
    setPresetName('');
    if (schema?.id) {
      setPresets(loadListFilterPresets(schema.id));
    }
  }, [open, value, schema?.id, schema?.defaultViews, normalizeDialogRoot]);

  const syncAdvancedDrafts = useCallback(
    (filterRoot: FilterGroup) => {
      // BRE keeps empty nested groups so Advanced JSON matches the editor/graph (root + child).
      const payload = toGenoraFilterPayload(filterRoot, {
        preserveEmptyGroups: usedInBusinessRule,
      });
      const emptyFallback = usedInBusinessRule
        ? {
            conditions: [],
            logicalOperator: 'and' as const,
            groups: [{ conditions: [], logicalOperator: 'and' as const }],
          }
        : { conditions: [], logicalOperator: 'and' as const };
      setJsonDraft(JSON.stringify(payload ?? emptyFallback, null, 2));
      setJsonStatus('idle');
      setJsonStatusMessage(null);
      const rootSchemaId = String(schema?.id ?? '').trim();
      if (rootSchemaId) {
        setYamlDraft(
          buildListQueryYamlString({
            rootSchemaId,
            filterGroup: filterRoot,
            sortConfig,
            groupConfig,
            pageSize,
            companyIds,
          }),
        );
      } else {
        setYamlDraft('');
      }
      setYamlStatus('idle');
      setYamlStatusMessage(null);
    },
    [schema?.id, sortConfig, groupConfig, pageSize, companyIds, usedInBusinessRule],
  );

  const toggleAdvancedEditor = useCallback(() => {
    setShowConditionGraph(false);
    setShowAdvancedJson((open) => {
      if (open) return false;
      syncAdvancedDrafts(root);
      setAdvancedTab('json');
      return true;
    });
  }, [root, syncAdvancedDrafts]);

  const toggleConditionGraph = useCallback(() => {
    setShowAdvancedJson(false);
    setShowConditionGraph((open) => !open);
  }, []);

  const systemFields = useMemo(
    () => getSystemFieldsList({ schema: schema ?? undefined, language, defaultLang }),
    [schema, language, defaultLang],
  );

  const systemSectionT = useCallback(
    (key: string, fallback: string, params?: Record<string, string>) => {
      let text = getT(key, language, defaultLang) || fallback;
      if (params && text) {
        text = Object.entries(params).reduce(
          (acc, [k, v]) => acc.replace(new RegExp(`\\{${k}\\}`, 'g'), v),
          text,
        );
      }
      return text;
    },
    [language, defaultLang],
  );

  const systemSectionConfigs = useMemo(() => {
    if (!schema) return [];
    return getSystemSectionFields(schema, SYSTEM_SECTION_BUILDER_PREVIEW_VALUES, {
      t: systemSectionT,
      getEntityDisplayName: (s) =>
        getSchemaTranslatedSingularName(s, language, s.singular_name || 'item'),
    });
  }, [schema, systemSectionT, language]);

  const systemSectionFieldOptions = useMemo(() => {
    if (!schema || systemSectionConfigs.length === 0) return [];
    return getSystemSectionFieldOptionsFromConfigs(
      systemSectionConfigs,
      schema,
      SYSTEM_SECTION_BUILDER_PREVIEW_VALUES,
    ).map((f) => ({ id: f.id, name: f.id, label: f.label }));
  }, [schema, systemSectionConfigs]);

  const fieldOptions = useMemo(() => {
    const systemSectionCategory =
      getT(TRANSLATION_KEYS.LIST_FILTER_GROUP_SYSTEM_SECTION, language, defaultLang) ||
      'System Section';
    const schemaFieldsCategory =
      getT(TRANSLATION_KEYS.LIST_FILTER_GROUP_SCHEMA_FIELDS, language, defaultLang) ||
      'Schema Fields';
    return buildFilterFieldOptions({
      schema,
      systemSectionFields: systemSectionFieldOptions,
      systemFields,
      systemSectionCategory,
      schemaFieldsCategory,
      language,
      defaultLang,
      excludedFieldIds,
    });
  }, [
    schema,
    systemFields,
    systemSectionFieldOptions,
    excludedFieldIds,
    language,
    defaultLang,
  ]);

  const getFieldByColumn = useCallback(
    (column: string): FormField | null => {
      const fromSchema = schema?.fields?.find(
        (f: { id: string; name?: string }) =>
          f.id === column || (f as { name?: string }).name === column,
      );
      if (fromSchema) return fromSchema as FormField;

      if (schema && systemSectionConfigs.length > 0) {
        for (const config of systemSectionConfigs) {
          if (!config.shouldShow(schema, SYSTEM_SECTION_BUILDER_PREVIEW_VALUES)) continue;
          const partial = config.getFieldConfig(schema, SYSTEM_SECTION_BUILDER_PREVIEW_VALUES);
          const name = String(partial.name || '').trim();
          const id = String(partial.id || '').trim();
          if (name === column || id === column || id === `system-${column}`) {
            return {
              ...partial,
              id: name || id || column,
              name: name || column,
              label: partial.label ?? name ?? column,
              sectionId: partial.sectionId || 'system-section',
            } as FormField;
          }
        }
      }

      const sys = systemFields.find((f) => f.id === column || f.name === column);
      if (!sys) return null;
      const base = { id: sys.id, name: sys.name, label: sys.label, sectionId: '' };
      const sg = schema?.statusGroup;
      const etg = schema?.entityTypeGroup;
      const hasStatus = Array.isArray(sg) && sg.length > 0;
      const statusGroupId = hasStatus ? sg[0]?.id : null;
      const entityTypeGroupId =
        Array.isArray(etg) && etg.length > 0 ? etg[0]?.id : null;
      switch (column) {
        case 'status':
          if (hasStatus) {
            return {
              ...base,
              component: 'picker',
              targetSchema: 'parameter-items',
              referenceSchema: 'parameter-groups',
              referenceRelationTypeId: 'HAS_PARAMETER_ITEM',
              referenceEntityId: statusGroupId
                ? String(statusGroupId)
                : '{{formSchema.statusGroup.[0].id}}',
              queryParams: { parameterType: 'status' },
              columnMap: {
                response: { data: ALL_RELATIONS_GROUPED_DATA_PATH },
                item: { id: 'id', label: 'label', icon: 'icon', color: 'color' },
              },
              metadata: { allowMultiselect: false },
            } as FormField;
          }
          break;
        case 'assignedTo':
          if (schema?.allowDataAssignedTo) {
            return {
              ...base,
              component: 'picker',
              targetSchema: 'users',
              metadata: { allowMultiselect: false },
            } as FormField;
          }
          break;
        case 'dueDate':
          if (schema?.allowDataDueDate) {
            return { ...base, component: 'date', role: 'duedate' } as FormField;
          }
          break;
        case 'startDate':
          if (schema?.allowDataStartDate) {
            return { ...base, component: 'date', role: 'startdate' } as FormField;
          }
          break;
        case 'entityType':
          if (entityTypeGroupId) {
            return {
              ...base,
              component: 'picker',
              targetSchema: 'parameter-items',
              referenceSchema: 'parameter-groups',
              referenceRelationTypeId: 'HAS_PARAMETER_ITEM',
              referenceEntityId: String(entityTypeGroupId),
              queryParams: { parameterType: 'entity-type' },
              columnMap: {
                response: { data: ALL_RELATIONS_GROUPED_DATA_PATH },
                item: {
                  id: 'id',
                  label: 'label',
                  icon: 'icon',
                  color: 'color',
                  shape: 'shape',
                },
              },
              metadata: { allowMultiselect: false },
            } as FormField;
          }
          break;
        case 'updatedAt':
        case 'createdAt':
          return { ...base, component: 'datetime' } as FormField;
        case 'updatedBy':
        case 'createdBy':
          return {
            ...base,
            component: 'picker',
            targetSchema: 'users',
            metadata: { allowMultiselect: false },
          } as FormField;
        case 'companyId':
          return {
            ...base,
            component: 'picker',
            targetSchema: 'companies',
            metadata: { allowMultiselect: false },
          } as FormField;
      }
      return { ...base, component: 'text' } as FormField;
    },
    [schema, systemFields, systemSectionConfigs],
  );

  const resolveJsonValidationMessage = useCallback(
    (reason: 'empty' | 'parse' | 'shape') => {
      if (reason === 'shape') {
        return getT(TRANSLATION_KEYS.LIST_FILTER_JSON_INVALID_SHAPE, language, defaultLang);
      }
      return getT(TRANSLATION_KEYS.MESSAGE_INVALID_JSON, language, defaultLang);
    },
    [language, defaultLang],
  );

  const runJsonValidation = useCallback(
    (raw: string, announceValid = true) => {
      const result = validateGenoraFilterJson(raw);
      if (result.ok) {
        setJsonStatus('valid');
        setJsonStatusMessage(
          announceValid
            ? getT(TRANSLATION_KEYS.LIST_FILTER_JSON_VALID, language, defaultLang)
            : null,
        );
        setValidationError(null);
        return result;
      }
      setJsonStatus('invalid');
      const message = resolveJsonValidationMessage(result.reason);
      setJsonStatusMessage(message);
      return result;
    },
    [language, defaultLang, resolveJsonValidationMessage],
  );

  const handleClearAll = useCallback(() => {
    const matchedView = findMatchingSchemaDefaultView(schema?.defaultViews, root);
    const empty: FilterGroup = {
      id: `group-${Date.now()}`,
      logicalOperator: 'and',
      conditions: [],
      groups: [],
    };
    setRoot(createEmptyDialogRoot());
    setValidationError(null);
    setInvalidIds(new Set());
    onChange(usedInBusinessRule ? createRootFilterGroupWithDefaultChildGroup() : empty);
    if (matchedView) {
      onClearSchemaDefaultView?.(matchedView);
    }
    onApply?.();
    onOpenChange(false);
  }, [
    root,
    schema?.defaultViews,
    onChange,
    onClearSchemaDefaultView,
    onApply,
    onOpenChange,
    createEmptyDialogRoot,
    usedInBusinessRule,
  ]);

  const resolveYamlValidationMessage = useCallback(
    (reason: 'empty' | 'parse' | 'shape', detail?: string) => {
      if (detail) return detail;
      if (reason === 'shape') {
        return getT(TRANSLATION_KEYS.LIST_FILTER_YAML_INVALID, language, defaultLang);
      }
      return getT(TRANSLATION_KEYS.MESSAGE_INVALID_JSON, language, defaultLang);
    },
    [language, defaultLang],
  );

  const runYamlValidation = useCallback(
    (raw: string, announceValid = true) => {
      const result = parseListQueryYaml(raw, {
        aclCompanyIds: companyIds,
        fallbackRootSchemaId: schema?.id,
      });
      if (result.ok) {
        setYamlStatus('valid');
        setYamlStatusMessage(
          announceValid
            ? getT(TRANSLATION_KEYS.LIST_FILTER_YAML_VALID, language, defaultLang)
            : null,
        );
        setValidationError(null);
        return result;
      }
      setYamlStatus('invalid');
      const message = resolveYamlValidationMessage(result.reason, result.message);
      setYamlStatusMessage(message);
      return result;
    },
    [
      companyIds,
      schema?.id,
      language,
      defaultLang,
      resolveYamlValidationMessage,
    ],
  );

  const handleApply = useCallback(() => {
    let workingRoot = root;

    if (showAdvancedJson) {
      if (advancedTab === 'yaml') {
        const result = runYamlValidation(yamlDraft, true);
        if (!result.ok) {
          setValidationError(resolveYamlValidationMessage(result.reason, result.message));
          return;
        }
        workingRoot = normalizeDialogRoot(result.parsed.filterGroup);
        setRoot(workingRoot);
        onSortChange?.(result.parsed.sortConfig);
        onGroupChange?.(result.parsed.groupConfig);
        if (result.parsed.pageSize != null) {
          onPageSizeChange?.(result.parsed.pageSize);
        }
        setShowAdvancedJson(false);
      } else {
        const result = runJsonValidation(jsonDraft, true);
        if (!result.ok) {
          setValidationError(resolveJsonValidationMessage(result.reason));
          return;
        }
        const next = fromGenoraFilterPayload(result.payload);
        workingRoot = normalizeDialogRoot(next);
        setRoot(workingRoot);
        setShowAdvancedJson(false);
      }
    }

    // Drop blank incomplete rows before validate
    const prune = (g: FilterGroup): FilterGroup => ({
      ...g,
      conditions: g.conditions.filter((c) => Boolean(c.column?.trim())),
      groups: g.groups
        .map(prune)
        .filter((ng) => ng.conditions.length > 0 || ng.groups.length > 0),
    });
    const cleaned = prune(workingRoot);
    const toSave = usedInBusinessRule ? ensureBusinessRuleDialogRoot(cleaned) : cleaned;
    const errors = validateFilterGroup(toSave);
    if (errors.length > 0) {
      setInvalidIds(new Set(errors));
      setValidationError(
        getT(TRANSLATION_KEYS.LIST_FILTER_VALIDATION_ERROR, language, defaultLang),
      );
      return;
    }
    setValidationError(null);
    setInvalidIds(new Set());
    onChange(toSave);
    onApply?.();
    onOpenChange(false);
  }, [
    root,
    showAdvancedJson,
    advancedTab,
    jsonDraft,
    yamlDraft,
    runJsonValidation,
    runYamlValidation,
    resolveJsonValidationMessage,
    resolveYamlValidationMessage,
    normalizeDialogRoot,
    usedInBusinessRule,
    onChange,
    onSortChange,
    onGroupChange,
    onPageSizeChange,
    onApply,
    onOpenChange,
    language,
    defaultLang,
  ]);

  const handleJsonDraftChange = useCallback(
    (next: string) => {
      setJsonDraft(next);
      if (!next.trim()) {
        setJsonStatus('idle');
        setJsonStatusMessage(null);
        return;
      }
      runJsonValidation(next, false);
    },
    [runJsonValidation],
  );

  const handleYamlDraftChange = useCallback(
    (next: string) => {
      setYamlDraft(next);
      if (!next.trim()) {
        setYamlStatus('idle');
        setYamlStatusMessage(null);
        return;
      }
      runYamlValidation(next, false);
    },
    [runYamlValidation],
  );

  const copyTextToClipboard = useCallback(
    async (text: string) => {
      try {
        if (navigator.clipboard && window.isSecureContext) {
          await navigator.clipboard.writeText(text);
        } else {
          const ta = document.createElement('textarea');
          ta.value = text;
          ta.style.position = 'fixed';
          ta.style.left = '-9999px';
          document.body.appendChild(ta);
          ta.select();
          document.execCommand('copy');
          document.body.removeChild(ta);
        }
        toast.success(getT(TRANSLATION_KEYS.MESSAGE_COPIED_TO_CLIPBOARD, language, defaultLang), {
          engine: 'sileo',
        });
      } catch {
        toast.error(getT(TRANSLATION_KEYS.MESSAGE_FAILED_TO_COPY, language, defaultLang), {
          engine: 'sileo',
        });
      }
    },
    [language, defaultLang],
  );

  const handleCopyJson = useCallback(async () => {
    await copyTextToClipboard(jsonDraft);
  }, [copyTextToClipboard, jsonDraft]);

  const handleCopyYaml = useCallback(async () => {
    await copyTextToClipboard(yamlDraft);
  }, [copyTextToClipboard, yamlDraft]);

  const handleSavePreset = useCallback(() => {
    if (!schema?.id || !presetName.trim()) return;
    const next = saveListFilterPreset(schema.id, presetName.trim(), root);
    setPresets(next);
    setPresetName('');
  }, [schema, presetName, root]);

  const schemaDefaultViews = useMemo(
    () => normalizeSchemaDefaultViews(schema?.defaultViews),
    [schema?.defaultViews],
  );

  const appliedSchemaView = useMemo(
    () => findMatchingSchemaDefaultView(schemaDefaultViews, root),
    [schemaDefaultViews, root],
  );

  const appliedSchemaViewLabel = useMemo(() => {
    if (!appliedSchemaView) return null;
    return (
      resolveDisplayLabel(appliedSchemaView.label, language, defaultLang) ||
      appliedSchemaView.name
    );
  }, [appliedSchemaView, language, defaultLang]);

  const loadSchemaDefaultView = useCallback(
    (view: SchemaDefaultView) => {
      const filter = getDefaultViewFilterGroup(view);
      const next = normalizeDialogRoot(filter);
      setRoot(next);
      setValidationError(null);
      setPresetPopoverOpen(false);
      onApplySchemaDefaultView?.(view);
    },
    [onApplySchemaDefaultView, normalizeDialogRoot],
  );

  const dialogTitle =
    title ??
    (usedInBusinessRule
      ? getT(TRANSLATION_KEYS.BUSINESS_RULE_LABEL_CONDITIONS, language, defaultLang) || 'Conditions'
      : getT(TRANSLATION_KEYS.LABEL_FILTERS, language, defaultLang));
  const applyLabel = getT(TRANSLATION_KEYS.BUTTON_APPLY, language, defaultLang);
  const cancelLabel = getT(TRANSLATION_KEYS.BUTTON_CANCEL, language, defaultLang);
  const clearAllLabel = getT(TRANSLATION_KEYS.BUTTON_CLEAR_ALL, language, defaultLang);

  const handleCancel = useCallback(() => {
    setRoot(cloneFilterGroup(initialRoot));
    setValidationError(null);
    onOpenChange(false);
  }, [initialRoot, onOpenChange]);

  const toolbarActions = (
    <div className="flex w-full min-w-0 items-center justify-between gap-2" dir={dir}>
      <div className="flex min-w-0 flex-1 items-center gap-2">
        {schema?.id ? (
          <Popover open={presetPopoverOpen} onOpenChange={setPresetPopoverOpen}>
            <PopoverTrigger asChild>
              <Button type="button" variant="outline" size="sm" className="h-8 shrink-0 gap-1.5">
                <Bookmark className="h-3.5 w-3.5 shrink-0" />
                {getT(TRANSLATION_KEYS.LIST_FILTER_PRESETS, language, defaultLang)}
              </Button>
            </PopoverTrigger>
            <PopoverContent
              className="w-[min(calc(100vw-2rem),22rem)] space-y-3 rounded-2xl border-slate-200/80 p-3.5 shadow-lg dark:border-slate-700/80"
              align="start"
              sideOffset={8}
              dir={dir}
            >
              {schemaDefaultViews.length > 0 ? (
                <div className="space-y-1.5">
                  <p className="px-0.5 text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                    {getT(TRANSLATION_KEYS.LIST_FILTER_SCHEMA_VIEWS, language, defaultLang)}
                  </p>
                  <div className="flex max-h-48 flex-col gap-1.5 overflow-y-auto">
                    {schemaDefaultViews.map((view) => {
                      const viewLabel =
                        resolveDisplayLabel(view.label, language, defaultLang) ||
                        view.name;
                      const summary = summarizeDefaultView(view);
                      const isApplied = appliedSchemaView?.id === view.id;
                      const metaParts = [
                        summary.filterCount > 0
                          ? `${getT(TRANSLATION_KEYS.LABEL_FILTERS, language, defaultLang)} ${summary.filterCount}`
                          : null,
                        summary.sortCount > 0
                          ? `${getT(TRANSLATION_KEYS.TITLE_SORT_DATA, language, defaultLang)} ${summary.sortCount}`
                          : null,
                        summary.groupCount > 0
                          ? `${getT(TRANSLATION_KEYS.TITLE_GROUP_BY, language, defaultLang)} ${summary.groupCount}`
                          : null,
                      ].filter(Boolean);

                      return (
                        <Button
                          key={view.id}
                          type="button"
                          variant="outline"
                          className={cn(
                            'h-auto w-full justify-start gap-2.5 rounded-xl border-slate-200 bg-white px-3 py-2.5 text-start shadow-none',
                            'hover:border-slate-300 hover:bg-slate-50',
                            'dark:border-slate-700 dark:bg-slate-950/60 dark:hover:border-slate-600 dark:hover:bg-slate-900',
                            view.isDefault &&
                              'border-violet-200/80 bg-violet-50/70 hover:border-violet-300 hover:bg-violet-50 dark:border-violet-800/50 dark:bg-violet-950/40 dark:hover:bg-violet-950/60',
                            isApplied &&
                              'border-transparent bg-slate-100 shadow-none hover:border-transparent hover:bg-slate-100 dark:bg-slate-800/80 dark:hover:bg-slate-800/80',
                          )}
                          onClick={() => loadSchemaDefaultView(view)}
                        >
                          <DefaultViewIcon icon={view.icon} color={view.color} size="sm" />
                          <span className="min-w-0 flex-1">
                            <span className="flex min-w-0 items-center gap-1.5">
                              <span className="truncate text-sm font-medium text-slate-900 dark:text-slate-100">
                                {viewLabel}
                              </span>
                              {view.isDefault ? (
                                <span className="shrink-0 rounded-md bg-violet-100 px-1.5 py-0.5 text-[10px] font-medium text-violet-700 dark:bg-violet-900/60 dark:text-violet-200">
                                  {getT(TRANSLATION_KEYS.FIELD_OPTION_DEFAULT, language, defaultLang)}
                                </span>
                              ) : null}
                              {isApplied ? (
                                <span className="shrink-0 rounded-md bg-slate-700/90 px-1.5 py-0.5 text-[10px] font-medium text-white dark:bg-slate-200 dark:text-slate-900">
                                  {getT(TRANSLATION_KEYS.LIST_FILTER_APPLIED_VIEW, language, defaultLang)}
                                </span>
                              ) : null}
                            </span>
                            {metaParts.length > 0 ? (
                              <span className="mt-0.5 block truncate text-[11px] font-normal text-slate-500 dark:text-slate-400">
                                {metaParts.join(' · ')}
                              </span>
                            ) : null}
                          </span>
                        </Button>
                      );
                    })}
                  </div>
                </div>
              ) : null}

              <div className="space-y-1.5">
                <p className="px-0.5 text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                  {getT(TRANSLATION_KEYS.LIST_FILTER_MY_PRESETS, language, defaultLang)}
                </p>
                <div className="flex gap-2">
                  <Input
                    value={presetName}
                    onChange={(e) => setPresetName(e.target.value)}
                    placeholder={getT(
                      TRANSLATION_KEYS.LIST_FILTER_PRESET_NAME,
                      language,
                      defaultLang,
                    )}
                    className="h-9 rounded-xl"
                    dir={dir}
                  />
                  <Button
                    type="button"
                    size="sm"
                    className="h-9 shrink-0 rounded-xl px-3"
                    onClick={handleSavePreset}
                    disabled={!presetName.trim()}
                  >
                    {getT(TRANSLATION_KEYS.LIST_FILTER_SAVE_PRESET, language, defaultLang)}
                  </Button>
                </div>
                {presets.length === 0 ? (
                  <p className="rounded-xl bg-slate-50 px-3 py-4 text-center text-sm text-muted-foreground dark:bg-slate-900/50">
                    {getT(TRANSLATION_KEYS.LIST_FILTER_NO_PRESETS, language, defaultLang)}
                  </p>
                ) : (
                  <ul className="max-h-52 space-y-1 overflow-y-auto">
                    {presets.map((p) => (
                      <li
                        key={p.id}
                        className="flex items-center gap-2 rounded-xl px-2.5 py-1.5 hover:bg-slate-100 dark:hover:bg-slate-800/80"
                      >
                        <span className="min-w-0 flex-1 truncate text-sm font-medium">{p.name}</span>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          className="h-8 px-2.5"
                          onClick={() => {
                            setRoot(cloneFilterGroup(p.group));
                            setPresetPopoverOpen(false);
                          }}
                        >
                          {getT(TRANSLATION_KEYS.LIST_FILTER_LOAD_PRESET, language, defaultLang)}
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          className="h-8 w-8 p-0 text-red-600"
                          onClick={() => {
                            if (!schema.id) return;
                            setPresets(deleteListFilterPreset(schema.id, p.id));
                          }}
                          aria-label={getT(
                            TRANSLATION_KEYS.LIST_FILTER_DELETE_PRESET,
                            language,
                            defaultLang,
                          )}
                        >
                          ×
                        </Button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </PopoverContent>
          </Popover>
        ) : null}
        {appliedSchemaViewLabel ? (
          <span
            className="inline-flex max-w-[min(100%,14rem)] items-center gap-1.5 truncate rounded-full bg-slate-100/90 px-2.5 py-1 text-xs font-medium text-slate-800 shadow-none dark:bg-slate-800/80 dark:text-slate-100"
            title={`${getT(TRANSLATION_KEYS.LIST_FILTER_APPLIED_VIEW, language, defaultLang)}: ${appliedSchemaViewLabel}`}
          >
            <DefaultViewIcon
              icon={appliedSchemaView?.icon}
              color={appliedSchemaView?.color}
              size="sm"
              className="h-5 w-5"
            />
            <span className="truncate">{appliedSchemaViewLabel}</span>
          </span>
        ) : null}
      </div>
      <div className="flex shrink-0 items-center gap-1.5">
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="h-8 shrink-0 gap-1.5"
          onClick={toggleAdvancedEditor}
        >
          <Code2 className="h-3.5 w-3.5 shrink-0" />
          {showAdvancedJson
            ? getT(TRANSLATION_KEYS.LIST_FILTER_HIDE_JSON, language, defaultLang)
            : getT(TRANSLATION_KEYS.LIST_FILTER_ADVANCED_JSON, language, defaultLang)}
        </Button>
        {usedInBusinessRule && renderConditionGraph ? (
          <Button
            type="button"
            variant="outline"
            size="sm"
            className={cn(
              'h-8 shrink-0 gap-1.5 rounded-full',
              showConditionGraph &&
                'border-violet-400 bg-violet-50 text-violet-800 hover:border-violet-500 hover:bg-violet-100 dark:border-violet-500 dark:bg-violet-950/50 dark:text-violet-200 dark:hover:bg-violet-900/60',
            )}
            onClick={toggleConditionGraph}
          >
            <Workflow className="h-3.5 w-3.5 shrink-0" />
            {showConditionGraph
              ? getT(TRANSLATION_KEYS.BUSINESS_RULE_ACTION_HIDE_GRAPH, language, defaultLang) ||
                'Hide graph'
              : getT(TRANSLATION_KEYS.BUSINESS_RULE_TAB_RULE_GRAPH, language, defaultLang) ||
                'Rule Graph'}
          </Button>
        ) : null}
      </div>
    </div>
  );

  return (
    <Modal
      isOpen={open}
      onClose={handleCancel}
      title={dialogTitle}
      enableMaximize
      fillBodyHeight
      responsiveFullScreen
      showCloseButton={false}
      closeOnOutsideClick={false}
      elevated={elevated}
      elevatedStack={elevatedStack}
      className="w-[min(100vw-1.5rem,56rem)] lg:max-w-4xl"
      actions={toolbarActions}
    >
      <div className="flex h-full min-h-0 w-full flex-col overflow-hidden" dir={dir}>
        <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-hidden px-2 pb-2 pt-2 sm:gap-3 sm:px-3 sm:pb-3">
          {showConditionGraph && renderConditionGraph ? (
            <div className="flex min-h-[28rem] flex-1 flex-col overflow-auto rounded-xl border border-violet-200/80 bg-violet-50/40 p-2 dark:border-violet-800/50 dark:bg-violet-950/30 sm:min-h-[30rem] sm:p-3">
              <div className="min-h-[26rem] w-full flex-1">
                {renderConditionGraph(root)}
              </div>
            </div>
          ) : showAdvancedJson ? (
            <div className="flex min-h-0 flex-1 flex-col gap-2 border border-slate-200/80 bg-slate-50/60 p-3 dark:border-slate-700/70 dark:bg-slate-900/40 sm:p-4">
              <Tabs
                value={advancedTab}
                onValueChange={(v) => setAdvancedTab(v === 'yaml' ? 'yaml' : 'json')}
                className="flex min-h-0 flex-1 flex-col"
                dir="ltr"
              >
                <TabsList className="w-fit shrink-0">
                  <TabsTrigger value="json">
                    {getT(TRANSLATION_KEYS.LIST_FILTER_TAB_JSON, language, defaultLang)}
                  </TabsTrigger>
                  <TabsTrigger value="yaml">
                    {getT(TRANSLATION_KEYS.LIST_FILTER_TAB_YAML, language, defaultLang)}
                  </TabsTrigger>
                </TabsList>
                <TabsContent
                  value="json"
                  className="mt-2 flex min-h-0 flex-1 flex-col gap-2 data-[state=inactive]:hidden"
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="h-8 gap-1.5"
                      onClick={() => void handleCopyJson()}
                    >
                      <Copy className="h-3.5 w-3.5 shrink-0" />
                      {getT(TRANSLATION_KEYS.LIST_FILTER_COPY_JSON, language, defaultLang)}
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="h-8 gap-1.5"
                      onClick={() => runJsonValidation(jsonDraft, true)}
                    >
                      <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
                      {getT(TRANSLATION_KEYS.LIST_FILTER_VALIDATE_JSON, language, defaultLang)}
                    </Button>
                    {jsonStatus === 'valid' && jsonStatusMessage ? (
                      <span className="inline-flex items-center gap-1 text-xs text-emerald-600 dark:text-emerald-400">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        {jsonStatusMessage}
                      </span>
                    ) : null}
                    {jsonStatus === 'invalid' && jsonStatusMessage ? (
                      <span className="text-xs text-red-600 dark:text-red-400">
                        {jsonStatusMessage}
                      </span>
                    ) : null}
                  </div>
                  <textarea
                    dir="ltr"
                    className={cn(
                      'min-h-0 flex-1 resize-y border bg-white p-3 font-mono text-xs shadow-inner dark:bg-slate-950',
                      jsonStatus === 'invalid'
                        ? 'border-red-400 dark:border-red-500'
                        : jsonStatus === 'valid'
                          ? 'border-emerald-400 dark:border-emerald-600'
                          : 'border-slate-200 dark:border-slate-700',
                    )}
                    value={jsonDraft}
                    onChange={(e) => handleJsonDraftChange(e.target.value)}
                    onBlur={() => {
                      if (jsonDraft.trim()) runJsonValidation(jsonDraft, true);
                    }}
                    spellCheck={false}
                  />
                </TabsContent>
                <TabsContent
                  value="yaml"
                  className="mt-2 flex min-h-0 flex-1 flex-col gap-2 data-[state=inactive]:hidden"
                >
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {getT(TRANSLATION_KEYS.LIST_FILTER_YAML_HINT, language, defaultLang)}
                  </p>
                  <div className="flex flex-wrap items-center gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="h-8 gap-1.5"
                      onClick={() => void handleCopyYaml()}
                    >
                      <Copy className="h-3.5 w-3.5 shrink-0" />
                      {getT(TRANSLATION_KEYS.LIST_FILTER_COPY_YAML, language, defaultLang)}
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="h-8 gap-1.5"
                      onClick={() => runYamlValidation(yamlDraft, true)}
                    >
                      <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
                      {getT(TRANSLATION_KEYS.LIST_FILTER_VALIDATE_YAML, language, defaultLang)}
                    </Button>
                    {yamlStatus === 'valid' && yamlStatusMessage ? (
                      <span className="inline-flex items-center gap-1 text-xs text-emerald-600 dark:text-emerald-400">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        {yamlStatusMessage}
                      </span>
                    ) : null}
                    {yamlStatus === 'invalid' && yamlStatusMessage ? (
                      <span className="text-xs text-red-600 dark:text-red-400">
                        {yamlStatusMessage}
                      </span>
                    ) : null}
                  </div>
                  <textarea
                    dir="ltr"
                    className={cn(
                      'min-h-0 flex-1 resize-y border bg-white p-3 font-mono text-xs shadow-inner dark:bg-slate-950',
                      yamlStatus === 'invalid'
                        ? 'border-red-400 dark:border-red-500'
                        : yamlStatus === 'valid'
                          ? 'border-emerald-400 dark:border-emerald-600'
                          : 'border-slate-200 dark:border-slate-700',
                    )}
                    value={yamlDraft}
                    onChange={(e) => handleYamlDraftChange(e.target.value)}
                    onBlur={() => {
                      if (yamlDraft.trim()) runYamlValidation(yamlDraft, true);
                    }}
                    spellCheck={false}
                  />
                </TabsContent>
              </Tabs>
            </div>
          ) : (
            <div className="min-h-0 min-w-0 flex-1 overflow-x-hidden overflow-y-auto p-0.5 sm:p-1">
              <FilterGroupEditor
                group={root}
                fieldOptions={fieldOptions}
                getFieldByColumn={getFieldByColumn}
                onChange={setRoot}
                invalidConditionIds={invalidIds}
                isRoot
                allowAddCondition={!usedInBusinessRule}
                enableDynamicDate
                schema={schema}
              />
            </div>
          )}

          {validationError ? (
            <p className="text-start text-xs text-red-600 dark:text-red-400">{validationError}</p>
          ) : null}
        </div>

        <div
          className={cn(
            'flex shrink-0 flex-col-reverse gap-2 border-t px-4 pb-3 pt-2 sm:flex-row sm:items-center sm:justify-between sm:px-6 sm:pb-4',
            DIALOG_SECTION_DIVIDER_CLASSES,
          )}
        >
          <Button
            variant="ghost"
            size="sm"
            onClick={handleClearAll}
            className="w-full text-slate-600 hover:text-red-600 dark:text-slate-400 dark:hover:text-red-400 sm:w-auto"
          >
            {clearAllLabel}
          </Button>
          <div className="flex w-full flex-col-reverse gap-2 sm:w-auto sm:flex-row">
            <Button variant="outline" onClick={handleCancel} className="w-full sm:w-auto">
              {cancelLabel}
            </Button>
            <Button
              onClick={handleApply}
              className={cn(
                'w-full sm:w-auto',
                usedInBusinessRule &&
                  'border-violet-500 bg-violet-600 text-white hover:border-violet-600 hover:bg-violet-700 dark:border-violet-400 dark:bg-violet-500 dark:hover:border-violet-300 dark:hover:bg-violet-400',
              )}
              disabled={
                showAdvancedJson &&
                ((advancedTab === 'json' && jsonStatus === 'invalid') ||
                  (advancedTab === 'yaml' && yamlStatus === 'invalid'))
              }
            >
              {applyLabel}
            </Button>
          </div>
        </div>
      </div>
    </Modal>
  );
}

DataFilterDialog.displayName = 'DataFilterDialog';
