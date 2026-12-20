import type { DynamicContextKey } from '@/gradian-ui/form-builder/utils/dynamic-context-replacer';
import type { FormField, FormSchema } from '@/gradian-ui/schema-manager/types/form-schema';
import { sortFieldsByWizardSectionColumnOrder } from '@/gradian-ui/form-builder/utils/content-type-rule-renderer';
import { isKeyValueFieldComponent } from '@/gradian-ui/form-builder/form-elements/utils/key-value-aggregation.utils';
import { componentSupportsDataSource } from '@/gradian-ui/schema-manager/utils/field-data-source-utils';
import { getDefaultLanguage, resolveSchemaFieldLabel } from '@/gradian-ui/shared/utils/translation-utils';

export const FORMULA_ADVANCED_CONTEXTS: Array<{
  key: DynamicContextKey;
  label: string;
  description: string;
  examplePath?: string;
}> = [
  { key: 'formSchema', label: 'Form schema', description: 'Schema metadata', examplePath: 'id' },
  { key: 'userData', label: 'User', description: 'Current user data', examplePath: 'email' },
  { key: 'pageData', label: 'Page', description: 'URL and query params', examplePath: 'query.id' },
  {
    key: 'appContext',
    label: 'App context',
    description: 'Tenant, company, and signed-in user',
    examplePath: 'selectedCompanyId',
  },
  { key: 'threshold', label: 'Threshold', description: 'Threshold band values', examplePath: 'from' },
  { key: 'nodeData', label: 'Graph node', description: 'Active graph node context', examplePath: 'id' },
  { key: 'referenceData', label: 'Reference data', description: 'Preloaded reference entity', examplePath: 'id' },
  { key: 'kvData', label: 'KV readings', description: 'Parametric matrix values by parameter code', examplePath: 'vcd' },
  { key: 'kvSection', label: 'KV section', description: 'Cross-section readings', examplePath: 'fedbatch.vcd' },
  { key: 'specification', label: 'Specification', description: 'LSL/USL/target for active parameter', examplePath: 'lsl' },
  { key: 'parameter', label: 'Parameter catalog', description: 'Production parameter metadata', examplePath: 'measurementUnit' },
];

export type FormulaPaletteFieldItem = {
  id: string;
  name: string;
  label: string;
  component: string;
  isKeyValue: boolean;
  isPicker: boolean;
  referenceEntityId?: string;
  targetSchema?: string;
};

/** Catalog entries for production-parameters.calculationFormula authoring. */
export function buildProductionParameterPaletteItems(
  parameters: Array<{ parameterCode?: string; title?: unknown }>,
): FormulaPaletteFieldItem[] {
  return parameters
    .filter((p) => p.parameterCode)
    .map((p) => ({
      id: String(p.parameterCode),
      name: String(p.parameterCode),
      label: String(p.parameterCode),
      component: 'kvData',
      isKeyValue: true,
      isPicker: false,
    }));
}

export function buildFormFieldPaletteItems(
  allSchemaFields: FormField[],
  excludeFieldId?: string,
  excludeFieldName?: string,
  layoutSchema?: Pick<FormSchema, 'fields' | 'sections' | 'wizards'>,
): FormulaPaletteFieldItem[] {
  const filtered = allSchemaFields.filter((f) => {
    if (f.inactive || f.hidden) return false;
    if (excludeFieldId && f.id === excludeFieldId) return false;
    if (excludeFieldName && f.name === excludeFieldName) return false;
    return true;
  });

  const ordered = layoutSchema
    ? sortFieldsByWizardSectionColumnOrder(
        {
          ...layoutSchema,
          fields: layoutSchema.fields?.length ? layoutSchema.fields : allSchemaFields,
        } as FormSchema,
        filtered,
      )
    : filtered;

  const defaultLang = getDefaultLanguage();

  return ordered.map((f) => {
      const component = String(f.component ?? '').toLowerCase().replace(/_/g, '-');
      const isKeyValue = isKeyValueFieldComponent(f);
      const isPicker = component === 'picker' || component === 'popup-picker';
      const validation = f.validation as Record<string, unknown> | undefined;
      const referenceEntityId =
        (validation?.referenceEntityId as string | undefined) ??
        (f as { referenceEntityId?: string }).referenceEntityId;
      return {
        id: f.id ?? f.name,
        name: f.name,
        label: resolveSchemaFieldLabel(f, defaultLang, defaultLang) || f.name,
        component,
        isKeyValue,
        isPicker,
        referenceEntityId,
        targetSchema: f.targetSchema,
      };
    });
}

export function isPickerField(field: FormField | FormulaPaletteFieldItem): boolean {
  const component = String('component' in field ? field.component : '').toLowerCase().replace(/_/g, '-');
  return component === 'picker' || component === 'popup-picker' || componentSupportsDataSource(component);
}
