'use client';

import { useEffect, useMemo, useState } from 'react';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { TextInput, Switch, PopupPicker, IconInput } from '@/gradian-ui/form-builder/form-elements';
import { ComponentConfigEditor } from './ComponentConfigEditor';
import { FieldThresholdBuilder } from './FieldThresholdBuilder';
import {
  readFieldThresholdRange,
  readFieldThresholds,
} from '@/gradian-ui/form-builder/form-elements/utils/field-threshold-utils';
import type { FormField } from '../types/form-schema';
import { cn } from '@/gradian-ui/shared/utils';
import { BookOpen, Database } from 'lucide-react';
import {
  componentSupportsDataSource,
  componentSupportsMultiselectMetadata,
  componentSupportsReferenceConfig,
  componentSupportsReferenceEntityId,
  componentSupportsTargetTypeTabs,
  componentIsKeyValueInput,
  componentIsLetterTemplate,
  isLetterTemplateFromEntityType,
  DEFAULT_KEY_VALUE_TARGET_SCHEMA,
  DEFAULT_LETTER_TEMPLATE_TARGET_SCHEMA,
  DEFAULT_FIELD_MORE_INFO_ICON,
} from '../utils/field-data-source-utils';
import { DynamicContextTutorialDialog } from './DynamicContextTutorialDialog';
import {
  getT,
  getDefaultLanguage,
  isTranslationArray,
} from '@/gradian-ui/shared/utils/translation-utils';
import { useLanguageStore } from '@/stores/language.store';
import { TRANSLATION_KEYS } from '@/gradian-ui/shared/translations';
import { API_ENDPOINTS } from '@/gradian-ui/shared/constants';

function patchMoreInfo(
  current: FormField['moreInfo'] | undefined,
  updates: Partial<NonNullable<FormField['moreInfo']>>,
): FormField['moreInfo'] | undefined {
  const next = {
    url: current?.url ?? '',
    label: current?.label,
    icon: current?.icon,
    embedded: current?.embedded,
    ...updates,
  };
  const url = typeof next.url === 'string' ? next.url.trim() : '';
  const hasLabel =
    (typeof next.label === 'string' && next.label.trim().length > 0) ||
    (Array.isArray(next.label) && next.label.length > 0);
  const icon = typeof next.icon === 'string' ? next.icon.trim() : '';
  if (!url && !hasLabel && !icon) return undefined;
  return {
    url,
    ...(hasLabel ? { label: next.label } : {}),
    ...(icon ? { icon } : {}),
    // Default true when omitted; persist explicit false when switched off.
    embedded: next.embedded !== false,
  };
}

const TARGET_TYPE_OPTIONS = [
  { value: 'parameter', label: 'Parameter' },
  { value: 'lookup', label: 'Lookup' },
  { value: 'source-url', label: 'Source URL' },
  { value: 'free', label: 'Free Mode' },
] as const;

type TargetType = (typeof TARGET_TYPE_OPTIONS)[number]['value'];

function inferTargetType(field: Partial<FormField>): TargetType {
  if (field.sourceUrl?.trim()) return 'source-url';
  if (
    field.targetSchema === 'parameter-items' &&
    (field.referenceEntityId ||
      (field.referenceSchema === 'parameter-groups' &&
        field.referenceRelationTypeId === 'HAS_PARAMETER_ITEM'))
  ) {
    return 'parameter';
  }
  if (field.targetSchema === 'lookups') return 'lookup';
  return 'free';
}

function buildTargetTypePreset(type: TargetType): Partial<FormField> {
  switch (type) {
    case 'parameter':
      return {
        targetSchema: 'parameter-items',
        referenceSchema: 'parameter-groups',
        referenceRelationTypeId: 'HAS_PARAMETER_ITEM',
        sourceUrl: undefined,
      };
    case 'lookup':
      return {
        targetSchema: 'lookups',
        referenceSchema: undefined,
        referenceRelationTypeId: undefined,
        sourceUrl: undefined,
      };
    case 'source-url':
      return {
        targetSchema: undefined,
        referenceSchema: undefined,
        referenceRelationTypeId: undefined,
        referenceEntityId: undefined,
      };
    default:
      return {};
  }
}

export interface FieldConfigurationPanelProps {
  field: Partial<FormField>;
  componentType: string;
  onChange: (updates: Partial<FormField>) => void;
  readOnly?: boolean;
  className?: string;
}

export function FieldConfigurationPanel({
  field,
  componentType,
  onChange,
  readOnly = false,
  className,
}: FieldConfigurationPanelProps) {
  const language = useLanguageStore((s) => s.language) || getDefaultLanguage();
  const defaultLang = getDefaultLanguage();

  const labelTargetSchema = getT(TRANSLATION_KEYS.SECTION_LABEL_TARGET_SCHEMA, language, defaultLang);
  const placeholderTargetSchema = getT(
    TRANSLATION_KEYS.SECTION_PLACEHOLDER_SELECT_TARGET_SCHEMA,
    language,
    defaultLang,
  );
  const titleSelectTarget = getT(TRANSLATION_KEYS.FIELD_TITLE_SELECT_TARGET_SCHEMA, language, defaultLang);
  const descSelectTarget = getT(TRANSLATION_KEYS.FIELD_DESC_SELECT_TARGET_SCHEMA, language, defaultLang);
  const labelRelationType = getT(TRANSLATION_KEYS.SECTION_LABEL_RELATION_TYPE, language, defaultLang);
  const placeholderRelationType = getT(
    TRANSLATION_KEYS.SECTION_PLACEHOLDER_SELECT_RELATION_TYPE,
    language,
    defaultLang,
  );
  const titleSelectRelation = getT(TRANSLATION_KEYS.SECTION_TITLE_SELECT_RELATION_TYPE, language, defaultLang);
  const descSelectRelation = getT(TRANSLATION_KEYS.SECTION_DESC_SELECT_RELATION_TYPE, language, defaultLang);

  const [isTargetSchemaPickerOpen, setIsTargetSchemaPickerOpen] = useState(false);
  const [isReferenceSchemaPickerOpen, setIsReferenceSchemaPickerOpen] = useState(false);
  const [isRelationTypePickerOpen, setIsRelationTypePickerOpen] = useState(false);
  const [isLetterTemplatePickerOpen, setIsLetterTemplatePickerOpen] = useState(false);
  const [tutorialOpen, setTutorialOpen] = useState(false);
  const showTargetTypeToggle = componentSupportsTargetTypeTabs(componentType);
  const [targetType, setTargetType] = useState<TargetType>(() => inferTargetType(field));

  useEffect(() => {
    setTargetType(inferTargetType(field));
  }, [field.id, componentType]);

  // Key-value fields should default to checklist-groups when no target is set yet.
  useEffect(() => {
    if (readOnly) return;
    if (!componentIsKeyValueInput(componentType)) return;
    if (String(field.targetSchema ?? '').trim()) return;
    onChange({ targetSchema: DEFAULT_KEY_VALUE_TARGET_SCHEMA });
  }, [componentType, field.targetSchema, onChange, readOnly]);

  // Letter-template fields default to letter-templates library schema.
  useEffect(() => {
    if (readOnly) return;
    if (!componentIsLetterTemplate(componentType)) return;
    if (String(field.targetSchema ?? '').trim()) return;
    onChange({ targetSchema: DEFAULT_LETTER_TEMPLATE_TARGET_SCHEMA });
  }, [componentType, field.targetSchema, onChange, readOnly]);

  const showTargetSchemaField = !showTargetTypeToggle || targetType === 'free';
  const showReferenceSchemaField = !showTargetTypeToggle || targetType === 'free';
  const showRelationTypeField = !showTargetTypeToggle || targetType === 'free';
  const showReferenceEntityIdField =
    !showTargetTypeToggle ||
    targetType === 'parameter' ||
    targetType === 'lookup' ||
    targetType === 'free';
  const showSourceUrlField =
    !showTargetTypeToggle || targetType === 'source-url' || targetType === 'free';
  // queryParams apply to lookups (SpecificationID/CompanyUID), parameters, source URLs, and free mode
  const showQueryParamsField =
    !showTargetTypeToggle ||
    targetType === 'parameter' ||
    targetType === 'lookup' ||
    targetType === 'source-url' ||
    targetType === 'free';

  const showPanel = componentSupportsDataSource(componentType);
  const showReferenceFields = componentSupportsReferenceConfig(componentType);
  const showReferenceEntityId = componentSupportsReferenceEntityId(componentType);
  const showMultiselect = componentSupportsMultiselectMetadata(componentType);
  const isKeyValue = componentIsKeyValueInput(componentType);
  const isLetterTemplate = componentIsLetterTemplate(componentType);
  const letterFromEntityType = isLetterTemplate && isLetterTemplateFromEntityType(field);
  const isGraph = (componentType || '').toLowerCase().replace(/_/g, '-') === 'graph';
  const letterTemplateTargetSchema =
    String(field.targetSchema ?? '').trim() || DEFAULT_LETTER_TEMPLATE_TARGET_SCHEMA;
  const letterTemplateRefId =
    field.referenceEntityId || (field.validation?.referenceEntityId as string) || '';
  const isRepeating =
    field.validation?.isRepeating === true || (field as { isRepeating?: boolean }).isRepeating === true;
  const allowReorder =
    field.validation?.allowReorder === true ||
    field.validation?.enableReordering === true ||
    (field as { allowReorder?: boolean }).allowReorder === true;

  const queryParamsJson = useMemo(() => {
    if (!field.queryParams || Object.keys(field.queryParams).length === 0) return '';
    try {
      return JSON.stringify(field.queryParams, null, 2);
    } catch {
      return '';
    }
  }, [field.queryParams]);

  const moreInfoLabelValue = useMemo(() => {
    const label = field.moreInfo?.label;
    if (isTranslationArray(label)) return label;
    if (typeof label === 'string') return label;
    return '';
  }, [field.moreInfo?.label]);

  const patch = (updates: Partial<FormField>) => {
    if (!readOnly) onChange(updates);
  };

  const moreInfoFields = (
    <div className="space-y-3 rounded-xl border border-slate-200/80 bg-white/60 p-3 dark:border-slate-700 dark:bg-slate-900/40">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <Label className="mb-1 block text-xs font-semibold text-slate-800 dark:text-slate-100">
            More info modal
          </Label>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Optional URL opened as an iframe modal from the field label. Use{' '}
            <code className="rounded bg-slate-100 px-1 dark:bg-slate-800">{'{{field.value}}'}</code>
            {' '}(or <code className="rounded bg-slate-100 px-1 dark:bg-slate-800">{'{{form.value}}'}</code>)
            {' '}for the current value (comma-separated IDs for picker/select). Also supports{' '}
            <code className="rounded bg-slate-100 px-1 dark:bg-slate-800">{'{{formData.*}}'}</code>
            {' / '}
            <code className="rounded bg-slate-100 px-1 dark:bg-slate-800">{'{{appContext.*}}'}</code>.
          </p>
        </div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="shrink-0 gap-1.5"
          onClick={() => setTutorialOpen(true)}
        >
          <BookOpen className="h-3.5 w-3.5" />
          Template tutorial
        </Button>
      </div>
      <TextInput
        config={{
          name: 'more-info-url',
          label: 'More info URL',
          placeholder: '/business/scm/parts/{{field.value}}',
        }}
        value={field.moreInfo?.url || ''}
        onChange={(value) => {
          const url = typeof value === 'string' ? value : '';
          patch({ moreInfo: patchMoreInfo(field.moreInfo, { url }) });
        }}
        disabled={readOnly}
      />
      <p className="text-xs text-slate-500 dark:text-slate-400 -mt-1">
        Example resolves to{' '}
        <code className="rounded bg-slate-100 px-1 dark:bg-slate-800">
          /business/scm/parts/000002772
        </code>
        . Embedded mode appends <code className="rounded bg-slate-100 px-1 dark:bg-slate-800">?embedded=true</code>{' '}
        automatically.
      </p>
      <TextInput
        config={{
          name: 'more-info-label',
          label: 'More info label',
          placeholder: 'Details',
        }}
        value={moreInfoLabelValue}
        onChange={(value) => {
          if (isTranslationArray(value)) {
            patch({ moreInfo: patchMoreInfo(field.moreInfo, { label: value }) });
            return;
          }
          if (typeof value === 'string') {
            patch({
              moreInfo: patchMoreInfo(field.moreInfo, {
                label: value.trim() ? value : undefined,
              }),
            });
          }
        }}
        allowTranslation
        language={language}
        defaultLanguage={defaultLang}
        disabled={readOnly}
      />
      <IconInput
        config={{
          name: 'more-info-icon',
          label: `More info icon (default: ${DEFAULT_FIELD_MORE_INFO_ICON})`,
        }}
        value={field.moreInfo?.icon || DEFAULT_FIELD_MORE_INFO_ICON}
        onChange={(value) => {
          const icon = typeof value === 'string' ? value.trim() : '';
          patch({
            moreInfo: patchMoreInfo(field.moreInfo, {
              icon:
                !icon || icon === DEFAULT_FIELD_MORE_INFO_ICON ? undefined : icon,
            }),
          });
        }}
        disabled={readOnly}
      />
      <Switch
        config={{
          name: 'more-info-embedded',
          label: 'Embedded mode',
          helper: 'Hide app header and sidebar inside the modal (appends embedded=true).',
        }}
        checked={field.moreInfo?.embedded !== false}
        onChange={(checked) =>
          patch({ moreInfo: patchMoreInfo(field.moreInfo, { embedded: checked }) })
        }
        disabled={readOnly || !String(field.moreInfo?.url ?? '').trim()}
      />
    </div>
  );

  const tutorialDialog = (
    <DynamicContextTutorialDialog
      open={tutorialOpen}
      onOpenChange={setTutorialOpen}
      component={componentType}
    />
  );

  if (!showPanel) {
    return (
      <>
        <section
          className={cn(
            'space-y-4 rounded-2xl border border-blue-200/60 bg-blue-50/30 p-3 dark:border-blue-900/40 dark:bg-blue-950/20',
            className,
          )}
        >
          {moreInfoFields}
        </section>
        {tutorialDialog}
      </>
    );
  }

  const handleTargetTypeChange = (nextType: TargetType) => {
    setTargetType(nextType);
    const preset = buildTargetTypePreset(nextType);
    if (Object.keys(preset).length > 0) {
      patch(preset);
    }
  };

  return (
    <>
    <section
      className={cn(
        'space-y-4 rounded-2xl border border-blue-200/60 bg-blue-50/30 p-3 dark:border-blue-900/40 dark:bg-blue-950/20',
        className,
      )}
    >
      <div className="flex items-start gap-3">
        <div className="rounded-xl bg-white/80 p-2 shadow-sm ring-1 ring-blue-100 dark:bg-slate-950/80 dark:ring-blue-900/50">
          <Database className="h-4 w-4 text-blue-600 dark:text-blue-300" />
        </div>
        <div>
          <Label className="mb-1 block text-sm font-semibold text-slate-900 dark:text-slate-100">
            Data source & references
          </Label>
          <p className="text-xs text-slate-600 dark:text-slate-400">
            Configure where options are loaded from (target schema) and optional relation-based filters.
          </p>
        </div>
      </div>

      {showTargetTypeToggle && (
        <div className="space-y-2">
          <Label className="text-xs font-medium text-slate-700 dark:text-slate-300">Target Type</Label>
          <ToggleGroup
            type="single"
            value={targetType}
            onValueChange={(value) => {
              if (!value) return;
              handleTargetTypeChange(value as TargetType);
            }}
            disabled={readOnly}
            className="flex h-auto w-full flex-wrap justify-start gap-1 rounded-xl border border-slate-200 bg-slate-50 p-1 dark:border-slate-700 dark:bg-slate-800"
          >
            {TARGET_TYPE_OPTIONS.map((option) => (
              <ToggleGroupItem
                key={option.value}
                value={option.value}
                className="h-8 flex-1 min-w-[5.5rem] px-2 text-xs data-[state=on]:bg-white data-[state=on]:text-violet-700 dark:data-[state=on]:bg-slate-900 dark:data-[state=on]:text-violet-300"
              >
                {option.label}
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
        </div>
      )}

      {showTargetSchemaField && (
      <div className="space-y-2">
        <Label className="text-xs font-medium text-slate-700 dark:text-slate-300">
          {labelTargetSchema} <span className="text-red-500">*</span>
        </Label>
        <Button
          type="button"
          variant="outline"
          disabled={readOnly}
          className="h-10 w-full justify-between border-slate-200 bg-white/90 dark:border-slate-600 dark:bg-slate-900/60"
          onClick={() => setIsTargetSchemaPickerOpen(true)}
        >
          <span className="truncate">
            {field.targetSchema ||
              (isGraph
                ? (field as { graphSourceSchema?: string }).graphSourceSchema ||
                  (field as { graph_source_schema?: string }).graph_source_schema
                : undefined) ||
              placeholderTargetSchema}
          </span>
        </Button>
        <PopupPicker
          isOpen={isTargetSchemaPickerOpen}
          onClose={() => setIsTargetSchemaPickerOpen(false)}
          sourceUrl={API_ENDPOINTS.SCHEMAS_SUMMARY}
          selectedIds={
            field.targetSchema
              ? [field.targetSchema]
              : isGraph
                ? [
                    ((field as { graphSourceSchema?: string }).graphSourceSchema ||
                      (field as { graph_source_schema?: string }).graph_source_schema ||
                      '') as string,
                  ].filter(Boolean)
                : []
          }
          onSelect={async (selections, rawItems) => {
            const selectedId =
              String(selections[0]?.id ?? '').trim() ||
              String(rawItems?.[0]?.id ?? '').trim() ||
              undefined;
            if (selectedId) {
              patch({
                targetSchema: selectedId,
                ...(isGraph
                  ? { graphSourceSchema: undefined, graph_source_schema: undefined }
                  : {}),
              });
            } else {
              patch({
                targetSchema: undefined,
                ...(isGraph
                  ? { graphSourceSchema: undefined, graph_source_schema: undefined }
                  : {}),
              });
            }
            setIsTargetSchemaPickerOpen(false);
          }}
          title={titleSelectTarget}
          description={descSelectTarget}
          allowMultiselect={false}
          columnMap={{
            response: { data: 'data' },
            item: {
              id: 'id',
              title: 'singular_name',
              icon: 'icon',
            },
          }}
          sourceColumnRoles={[
            { column: 'singular_name', role: 'title' },
            { column: 'description', role: 'description' },
            { column: 'icon', role: 'icon' },
          ]}
          sortType="ASC"
        />
      </div>
      )}

      {showReferenceEntityId && !showReferenceFields && isKeyValue && (
        <div className="space-y-1">
          <TextInput
            config={{
              name: 'reference-entity-id',
              label: 'Reference entity ID (checklist group)',
              placeholder: 'e.g. 01KSHNPBJ6V7SVYX7QKAZBGMBA or {{formData.checklistGroup.id}}',
            }}
            value={field.referenceEntityId || (field.validation?.referenceEntityId as string) || ''}
            onChange={(value) => {
              const next =
                typeof value === 'string' && value.trim() ? value.trim() : undefined;
              patch({
                referenceEntityId: next,
                validation: {
                  ...field.validation,
                  referenceEntityId: next,
                },
              });
            }}
            disabled={readOnly}
          />
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Checklist group ULID used when this key-value field runs in repeating checklist mode.
          </p>
        </div>
      )}

      {showReferenceEntityId && !showReferenceFields && isLetterTemplate && (
        <div className="space-y-2">
          <Switch
            config={{
              name: 'letter-template-get-from-entity-type',
              label: 'Get template from entity type',
              helper:
                'The template is the record’s selected entity type (set the schema’s entity type target to letter-templates). The form changes the template when the entity type changes.',
            }}
            checked={letterFromEntityType}
            onChange={(checked) =>
              patch({
                getFromEntityType: checked ? true : undefined,
                // A fixed template would fight the entity type, so drop it when enabling.
                ...(checked ? { referenceEntityId: undefined } : {}),
                validation: {
                  ...field.validation,
                  getFromEntityType: checked ? true : undefined,
                  ...(checked ? { referenceEntityId: undefined } : {}),
                },
              })
            }
            disabled={readOnly}
          />
          {!letterFromEntityType && (
          <>
          <Label className="text-xs font-medium text-slate-700 dark:text-slate-300">
            Letter template <span className="text-red-500">*</span>
          </Label>
          <Button
            type="button"
            variant="outline"
            disabled={readOnly}
            className="h-10 w-full justify-between border-slate-200 bg-white/90 dark:border-slate-600 dark:bg-slate-900/60"
            onClick={() => setIsLetterTemplatePickerOpen(true)}
          >
            <span className="truncate">
              {letterTemplateRefId || 'Select a letter template…'}
            </span>
          </Button>
          <PopupPicker
            isOpen={isLetterTemplatePickerOpen}
            onClose={() => setIsLetterTemplatePickerOpen(false)}
            schemaId={letterTemplateTargetSchema}
            selectedIds={letterTemplateRefId ? [letterTemplateRefId] : []}
            onSelect={async (selections) => {
              const next =
                selections.length > 0 && selections[0].id
                  ? String(selections[0].id).trim()
                  : undefined;
              patch({
                targetSchema: letterTemplateTargetSchema,
                referenceEntityId: next,
                validation: {
                  ...field.validation,
                  referenceEntityId: next,
                },
              });
              setIsLetterTemplatePickerOpen(false);
            }}
            title="Select letter template"
            description="Reusable letter body from the letter-templates library. Runtime fills parameters only."
            allowMultiselect={false}
            columnMap={{
              response: { data: 'data' },
              item: {
                id: 'id',
                title: 'name',
                label: 'name',
              },
            }}
            sourceColumnRoles={[
              { column: 'name', role: 'title' },
            ]}
            sortType="ASC"
          />
          <TextInput
            config={{
              name: 'letter-template-reference-entity-id',
              label: 'Or paste template ID / dynamic template',
              placeholder: 'e.g. 01LETTER… or {{formData.offerLetterTemplate.id}}',
            }}
            value={letterTemplateRefId}
            onChange={(value) => {
              const next =
                typeof value === 'string' && value.trim() ? value.trim() : undefined;
              patch({
                targetSchema: letterTemplateTargetSchema,
                referenceEntityId: next,
                validation: {
                  ...field.validation,
                  referenceEntityId: next,
                },
              });
            }}
            disabled={readOnly}
          />
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Saved as <code className="rounded bg-slate-100 px-1 dark:bg-slate-800">targetSchema</code>
            {' = '}
            <code className="rounded bg-slate-100 px-1 dark:bg-slate-800">letter-templates</code>
            {' + '}
            <code className="rounded bg-slate-100 px-1 dark:bg-slate-800">referenceEntityId</code>
            {' (template id). Form values store filled parameters only.'}
          </p>
          </>
          )}
        </div>
      )}

      {showReferenceFields && (
        <>
          {(showReferenceSchemaField || showRelationTypeField) && (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {showReferenceSchemaField && (
            <div className="space-y-2">
              <Label className="text-xs font-medium text-slate-700 dark:text-slate-300">Reference schema</Label>
              <Button
                type="button"
                variant="outline"
                disabled={readOnly}
                className="h-10 w-full justify-between border-slate-200 bg-white/90 dark:border-slate-600 dark:bg-slate-900/60"
                onClick={() => setIsReferenceSchemaPickerOpen(true)}
              >
                <span className="truncate">{field.referenceSchema || placeholderTargetSchema}</span>
              </Button>
              <PopupPicker
                isOpen={isReferenceSchemaPickerOpen}
                onClose={() => setIsReferenceSchemaPickerOpen(false)}
                sourceUrl={API_ENDPOINTS.SCHEMAS_SUMMARY}
                selectedIds={field.referenceSchema ? [field.referenceSchema] : []}
                onSelect={async (selections) => {
                  patch({
                    referenceSchema: selections.length > 0 ? selections[0].id || undefined : undefined,
                  });
                  setIsReferenceSchemaPickerOpen(false);
                }}
                title="Select reference schema"
                description="Parent schema used to resolve relation-based option URLs."
                allowMultiselect={false}
                columnMap={{
                  response: { data: 'data' },
                  item: {
                    id: 'id',
                    title: 'singular_name',
                    icon: 'icon',
                  },
                }}
                sourceColumnRoles={[
                  { column: 'singular_name', role: 'title' },
                  { column: 'description', role: 'description' },
                  { column: 'icon', role: 'icon' },
                ]}
                sortType="ASC"
              />
            </div>
            )}

            {showRelationTypeField && (
            <div className="space-y-2">
              <Label className="text-xs font-medium text-slate-700 dark:text-slate-300">{labelRelationType}</Label>
              <Button
                type="button"
                variant="outline"
                disabled={readOnly}
                className="h-10 w-full justify-between border-slate-200 bg-white/90 dark:border-slate-600 dark:bg-slate-900/60"
                onClick={() => setIsRelationTypePickerOpen(true)}
              >
                <span className="truncate">{field.referenceRelationTypeId || placeholderRelationType}</span>
              </Button>
              <PopupPicker
                isOpen={isRelationTypePickerOpen}
                onClose={() => setIsRelationTypePickerOpen(false)}
                schemaId="relation-types"
                selectedIds={field.referenceRelationTypeId ? [field.referenceRelationTypeId] : []}
                onSelect={async (selections) => {
                  patch({
                    referenceRelationTypeId:
                      selections.length > 0 ? selections[0].id || undefined : undefined,
                  });
                  setIsRelationTypePickerOpen(false);
                }}
                title={titleSelectRelation}
                description={descSelectRelation}
                allowMultiselect={false}
                columnMap={{
                  response: { data: 'data' },
                  item: {
                    id: 'id',
                    label: 'label',
                    title: 'label',
                  },
                }}
                sortType="ASC"
              />
            </div>
            )}
          </div>
          )}

          {showReferenceEntityIdField && (
          <div className="space-y-1">
            <TextInput
              config={{
                name: 'reference-entity-id',
                label: 'Reference entity ID',
                placeholder: 'e.g. 01KUSRRTYPESGRP00000000001 or {{formSchema.statusGroup.[0].id}}',
              }}
              value={field.referenceEntityId || ''}
              onChange={(value) =>
                patch({ referenceEntityId: typeof value === 'string' && value.trim() ? value : undefined })
              }
              disabled={readOnly}
            />
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Static ULID or dynamic template resolved at runtime from form/schema context.
            </p>
          </div>
          )}

          {showSourceUrlField && (
          <div className="space-y-1">
            <TextInput
              config={{
                name: 'source-url',
                label: 'Source URL (optional)',
                placeholder: '/api/all-relations/... or /api/data/...',
              }}
              value={field.sourceUrl || ''}
              onChange={(value) =>
                patch({ sourceUrl: typeof value === 'string' && value.trim() ? value : undefined })
              }
              disabled={readOnly}
            />
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Overrides auto-built relation URL when set. Leave empty to derive from reference fields.
            </p>
          </div>
          )}

          {showQueryParamsField && (
          <div className="space-y-1.5">
            <Label className="text-xs font-medium text-slate-700 dark:text-slate-300">Query params (JSON)</Label>
            <textarea
              className="min-h-[72px] w-full rounded-lg border border-slate-200 bg-white px-3 py-2 font-mono text-xs dark:border-slate-600 dark:bg-slate-900/60"
              value={queryParamsJson}
              disabled={readOnly}
              placeholder='{"SpecificationID": "16", "CompanyUID": "{{appContext.selectedCompanyId}}"}'
              onChange={(e) => {
                const raw = e.target.value.trim();
                if (!raw) {
                  patch({ queryParams: undefined });
                  return;
                }
                try {
                  const parsed = JSON.parse(raw) as Record<string, string | number | boolean | null>;
                  patch({ queryParams: parsed });
                } catch {
                  // ignore invalid JSON while typing
                }
              }}
            />
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Optional filters for picker/select lookups and parameters. Supports templates like{' '}
              <code className="rounded bg-slate-100 px-1 dark:bg-slate-800">{'{{appContext.selectedCompanyId}}'}</code>.
            </p>
          </div>
          )}

          {moreInfoFields}
        </>
      )}

      {!showReferenceFields && moreInfoFields}

      {showMultiselect && (
        <>
          <Switch
            config={{ name: 'allow-multiselect', label: 'Allow multiselect' }}
            checked={field.metadata?.allowMultiselect === true}
            onChange={(checked) =>
              patch({
                metadata: {
                  ...field.metadata,
                  allowMultiselect: checked ? true : undefined,
                },
              })
            }
            disabled={readOnly}
          />
          <Switch
            config={{
              name: 'enable-barcode-scanner',
              label: 'Enable barcode scanner',
              helper: 'Show barcode scan action on this picker to look up records by barcode.',
            }}
            checked={field.metadata?.enableBarcodeScanner === true}
            onChange={(checked) =>
              patch({
                metadata: {
                  ...field.metadata,
                  enableBarcodeScanner: checked ? true : undefined,
                },
              })
            }
            disabled={readOnly}
          />
        </>
      )}

      {isKeyValue && (
        <>
          <Switch
            config={{
              name: 'is-repeating',
              label: 'Repeating list mode',
              helper: 'Renders as a checklist or annotation list instead of a key-value map.',
            }}
            checked={isRepeating}
            onChange={(checked) =>
              patch({
                validation: {
                  ...field.validation,
                  isRepeating: checked,
                  ...(checked ? {} : { allowReorder: undefined, enableReordering: undefined }),
                },
              })
            }
            disabled={readOnly}
          />
          <Switch
            config={{
              name: 'show-ai-generate',
              label: 'Generate with AI',
              helper: 'Show the “Generate with AI” button in data-entry mode for this field.',
            }}
            checked={field.validation?.showAiGenerate === true}
            onChange={(checked) =>
              patch({
                validation: {
                  ...field.validation,
                  showAiGenerate: checked ? true : undefined,
                },
              })
            }
            disabled={readOnly}
          />
        </>
      )}

      {isKeyValue && isRepeating && (
        <Switch
          config={{
            name: 'allow-reorder',
            label: 'Allow reorder',
            helper: 'Enable drag handles to reorder rows or checklist instances.',
          }}
          checked={allowReorder}
          onChange={(checked) =>
            patch({
              validation: {
                ...field.validation,
                allowReorder: checked,
                enableReordering: undefined,
              },
            })
          }
          disabled={readOnly}
        />
      )}

      <FieldThresholdBuilder
        thresholds={readFieldThresholds(field.validation as Record<string, unknown> | undefined)}
        overallMin={readFieldThresholdRange(field.validation as Record<string, unknown> | undefined).min}
        overallMax={readFieldThresholdRange(field.validation as Record<string, unknown> | undefined).max}
        onOverallRangeChange={(range) => {
          if (readOnly) return;
          patch({
            validation: {
              ...field.validation,
              thresholdRange: range,
            },
          });
        }}
        onChange={(next) => {
          if (readOnly) return;
          patch({
            validation: {
              ...field.validation,
              thresholds: next.length > 0 ? next : undefined,
            },
          });
        }}
        readOnly={readOnly}
      />

      {componentType && (
        <ComponentConfigEditor
          componentType={componentType}
          config={field.validation as Record<string, unknown> | undefined}
          onChange={(newConfig) => {
            if (!readOnly) onChange({ validation: { ...field.validation, ...newConfig } });
          }}
        />
      )}
    </section>
    {tutorialDialog}
    </>
  );
}
