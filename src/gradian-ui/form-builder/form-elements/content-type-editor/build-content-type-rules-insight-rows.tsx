import React from 'react';
import type {
  ContentTypeRule,
  FormSchema,
  SchemaContentType,
} from '@/gradian-ui/schema-manager/types/form-schema';
import { resolveFromTranslationsArray, resolveDisplayLabel } from '@/gradian-ui/shared/utils/translation-utils';
import { getEffectiveWizards } from '@/gradian-ui/form-builder/utils/content-type-rule-renderer';
import { getSystemSectionFields } from '@/gradian-ui/form-builder/configs/system-section-fields';
import { formatFieldValue } from '@/gradian-ui/data-display/table/utils/field-formatters';
import type { RulesInsightRow } from './RulesInsightDialog';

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

export function buildContentTypeRulesInsightRows(params: {
  schema: FormSchema;
  contentType: SchemaContentType;
  language: string;
  defaultLang: string;
  requiredInheritLabel: string;
  requiredYesLabel: string;
  requiredNoLabel: string;
  requiredSendOnlyLabel?: string;
}): RulesInsightRow[] {
  const {
    schema,
    contentType,
    language,
    defaultLang,
    requiredInheritLabel,
    requiredYesLabel,
    requiredNoLabel,
    requiredSendOnlyLabel,
  } = params;

  const formatRequiredText = (rule: ContentTypeRule): string => {
    if (rule.required === undefined) return requiredInheritLabel;
    if (!rule.required) return requiredNoLabel;
    if (rule.requiredWhen === 'sendOnly') {
      return requiredSendOnlyLabel || requiredYesLabel;
    }
    return requiredYesLabel;
  };

  const wizardsById = new Map(
    (schema.wizards ?? []).map((wizard) => [
      wizard.id,
      resolveFromTranslationsArray(wizard.title, language, defaultLang) || wizard.id,
    ]),
  );

  const firstWizardId = getEffectiveWizards(schema)[0]?.id ?? null;
  const sectionsById = new Map(
    (schema.sections ?? []).map((section) => [
      section.id,
      {
        label:
          resolveFromTranslationsArray(section.titleTranslations ?? [], language, defaultLang) ||
          section.title ||
          section.id,
        wizardId: section.wizardId ?? null,
      },
    ]),
  );
  sectionsById.set('system-section', {
    label: 'System Section',
    wizardId: firstWizardId,
  });

  const fieldPairs: Array<
    [
      string,
      {
        label: string;
        sectionId: string;
      },
    ]
  > = (schema.fields ?? []).map((field) => [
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
  const fieldsById = new Map(fieldPairs);

  const objectTypeWeight: Record<ContentTypeRule['objectType'], number> = {
    wizard: 0,
    section: 1,
    field: 2,
  };

  return [...(contentType.rules ?? [])]
    .sort(
      (a, b) =>
        objectTypeWeight[a.objectType] - objectTypeWeight[b.objectType] || a.objectId.localeCompare(b.objectId),
    )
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
        requiredText: formatRequiredText(rule),
        defaultValueNode:
          rule.objectType === 'field'
            ? renderDefaultValue(
                rule,
                (() => {
                  const schemaField = schema.fields?.find((f) => f.id === rule.objectId);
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
}
