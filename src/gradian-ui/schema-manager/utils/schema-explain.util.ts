/**
 * Compact schema explain model for LLM preloads (YAML via /api/schemas/:id/explain).
 */

import type { FormField, FormSchema, FormSection } from '@/gradian-ui/schema-manager/types/form-schema';
import { getSystemSectionFields } from '@/gradian-ui/form-builder/configs/system-section-fields';
import { SYSTEM_SECTION_BUILDER_PREVIEW_VALUES } from '@/gradian-ui/form-builder/utils/required-system-section-fields.util';
import { getColorPickerExplainOptions } from '@/gradian-ui/form-builder/form-elements/utils/color-picker-options';
import { getDefaultLanguage, resolveDisplayLabel } from '@/gradian-ui/shared/utils/translation-utils';
import { dumpChartExportYaml } from '@/gradian-ui/analytics/charts/shared/utils/dump-chart-export-yaml';

export type SchemaExplainOption = {
  id: string;
  label: string;
  color?: string;
  icon?: string;
};

export type SchemaExplainField = {
  name: string;
  label: string;
  component: string;
  required?: boolean;
  role?: string;
  description?: string;
  minLength?: number;
  maxLength?: number;
  min?: number | string;
  max?: number | string;
  /** Slider step size (linear) or ignored when stepType is twoPowers. */
  step?: number | string;
  /** e.g. default | twoPowers — for twoPowers, min/max are exponents; stored value is 2^n. */
  stepType?: string;
  /** Rating max (e.g. confidence 1–5). */
  maxValue?: number;
  defaultValue?: number | string | boolean;
  /** Formula expression for formula components (do not invent this value). */
  formula?: string;
  /** Human hint for constrained numeric domains (esp. twoPowers). */
  valueHint?: string;
  pattern?: string;
  options?: SchemaExplainOption[];
  /** Hint for dynamic pickers (options not inlined). */
  source?: string;
  targetSchema?: string;
};

export type SchemaExplainSection = {
  id: string;
  title: string;
  description?: string;
  isRepeatingSection?: boolean;
  targetSchema?: string;
  relationTypeId?: string;
  minItems?: number;
  maxItems?: number;
  fields: SchemaExplainField[];
};

export type SchemaExplainModel = {
  id: string;
  singular_name?: string;
  plural_name?: string;
  icon?: string;
  sections: SchemaExplainSection[];
  system: SchemaExplainField[];
};

export type BuildSchemaExplainOptions = {
  language?: string;
  /** Resolve parameter-group options (status / entityType / entityCategory). */
  resolveParameterGroupOptions?: (groupId: string) => SchemaExplainOption[];
};

function pickLabel(value: unknown, language: string, fallback: string): string {
  const resolved = resolveDisplayLabel(value, language, getDefaultLanguage());
  return resolved.trim() || fallback;
}

function compactOption(raw: unknown, language: string): SchemaExplainOption | null {
  if (raw == null) return null;
  if (typeof raw === 'string' || typeof raw === 'number') {
    const id = String(raw).trim();
    if (!id) return null;
    return { id, label: id };
  }
  if (typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const idRaw = obj.id ?? obj.value;
  if (idRaw == null || String(idRaw).trim() === '') return null;
  const id = String(idRaw);
  const label = pickLabel(obj.label ?? obj.name ?? obj.title, language, id);
  const option: SchemaExplainOption = { id, label };
  if (obj.color != null && String(obj.color).trim() !== '') {
    option.color = String(obj.color);
  }
  if (obj.icon != null && String(obj.icon).trim() !== '') {
    option.icon = String(obj.icon);
  }
  return option;
}

function compactStaticOptions(
  options: FormField['options'] | undefined,
  language: string,
): SchemaExplainOption[] | undefined {
  if (!Array.isArray(options) || options.length === 0) return undefined;
  const out: SchemaExplainOption[] = [];
  const seen = new Set<string>();
  for (const opt of options) {
    const compact = compactOption(opt, language);
    if (!compact || seen.has(compact.id)) continue;
    seen.add(compact.id);
    out.push(compact);
  }
  return out.length > 0 ? out : undefined;
}

function firstGroupId(group: unknown): string | null {
  if (!Array.isArray(group) || group.length === 0) return null;
  const first = group[0];
  if (first == null) return null;
  if (typeof first === 'string' || typeof first === 'number') {
    const id = String(first).trim();
    return id || null;
  }
  if (typeof first === 'object' && first !== null && 'id' in first) {
    const id = (first as { id?: unknown }).id;
    if (id != null && String(id).trim() !== '') return String(id);
  }
  return null;
}

function twoPowersValueHint(minExp: number, maxExp: number): string {
  const lo = Math.min(minExp, maxExp);
  const hi = Math.max(minExp, maxExp);
  const samples: number[] = [];
  for (let e = lo; e <= hi && samples.length < 8; e += 1) {
    samples.push(2 ** e);
  }
  const more = hi - lo + 1 > samples.length ? ', …' : '';
  return `stepType twoPowers: emit stored value as 2^n for integer n in [${lo}, ${hi}]; examples: ${samples.join(', ')}${more}. Do not emit arbitrary integers.`;
}

function explainFieldFromFormField(
  field: FormField,
  language: string,
  resolveParameterGroupOptions?: (groupId: string) => SchemaExplainOption[],
): SchemaExplainField {
  const label = pickLabel(field.label ?? field.translations, language, field.name);
  const required = field.validation?.required === true;
  const explained: SchemaExplainField = {
    name: field.name,
    label,
    component: String(field.component || 'text'),
  };
  if (required) explained.required = true;
  if (field.role) explained.role = field.role;
  if (field.description) {
    const desc = pickLabel(field.description, language, '');
    if (desc) explained.description = desc;
  }
  const v = field.validation;
  if (v?.minLength != null) explained.minLength = v.minLength;
  if (v?.maxLength != null) explained.maxLength = v.maxLength;
  if (v?.pattern != null) explained.pattern = String(v.pattern);

  // Field-level numeric/slider/rating bounds (product-roadmap reach/impact/effort use these).
  const fieldExt = field as FormField & {
    min?: number | string;
    max?: number | string;
    step?: number | string;
    stepType?: string;
    maxValue?: number;
    formula?: string;
  };

  const min =
    fieldExt.min != null
      ? fieldExt.min
      : v?.min != null
        ? v.min
        : undefined;
  const max =
    fieldExt.max != null
      ? fieldExt.max
      : v?.max != null
        ? v.max
        : fieldExt.maxValue != null
          ? fieldExt.maxValue
          : undefined;
  if (min != null) explained.min = min;
  if (max != null) explained.max = max;
  if (fieldExt.step != null) explained.step = fieldExt.step;
  if (fieldExt.stepType != null && String(fieldExt.stepType).trim() !== '') {
    explained.stepType = String(fieldExt.stepType);
  }
  if (fieldExt.maxValue != null) explained.maxValue = fieldExt.maxValue;
  if (field.defaultValue != null && field.defaultValue !== '') {
    const dv = field.defaultValue;
    if (typeof dv === 'string' || typeof dv === 'number' || typeof dv === 'boolean') {
      explained.defaultValue = dv;
    }
  }
  if (fieldExt.formula != null && String(fieldExt.formula).trim() !== '') {
    explained.formula = String(fieldExt.formula);
  }

  if (
    explained.stepType === 'twoPowers' &&
    typeof min === 'number' &&
    typeof max === 'number' &&
    Number.isFinite(min) &&
    Number.isFinite(max)
  ) {
    explained.valueHint = twoPowersValueHint(min, max);
  } else if (
    String(field.component) === 'rating' &&
    explained.min != null &&
    explained.max != null
  ) {
    explained.valueHint = `Integer rating from ${explained.min} to ${explained.max}.`;
  }

  const staticOptions = compactStaticOptions(field.options, language);
  if (staticOptions) {
    explained.options = staticOptions;
  } else if (String(field.component) === 'color-picker') {
    explained.options = getColorPickerExplainOptions();
    explained.description = [
      explained.description,
      'Use ColorPicker option id only (e.g. teal). Never teal-500, bg-teal-500, or hex.',
    ]
      .filter(Boolean)
      .join(' ');
  } else if (String(field.component) === 'icon') {
    explained.description = [
      explained.description,
      'Lucide icon PascalCase name only (e.g. ShieldCheck, Zap). Not kebab-case or lucide/… paths.',
    ]
      .filter(Boolean)
      .join(' ');
  } else if (
    field.referenceSchema === 'parameter-groups' &&
    field.referenceEntityId &&
    !String(field.referenceEntityId).includes('{{') &&
    resolveParameterGroupOptions
  ) {
    const opts = resolveParameterGroupOptions(String(field.referenceEntityId));
    if (opts.length > 0) explained.options = opts;
  } else if (field.sourceUrl || field.targetSchema) {
    if (field.targetSchema) explained.targetSchema = field.targetSchema;
    if (field.sourceUrl && !String(field.sourceUrl).includes('{{')) {
      explained.source = String(field.sourceUrl);
    } else if (field.targetSchema) {
      explained.source = `/api/data/${field.targetSchema}`;
    }
  }

  return explained;
}

function explainSystemFields(
  schema: FormSchema,
  language: string,
  resolveParameterGroupOptions?: (groupId: string) => SchemaExplainOption[],
): SchemaExplainField[] {
  const previewValues = SYSTEM_SECTION_BUILDER_PREVIEW_VALUES;
  const configs = getSystemSectionFields(schema, previewValues);
  const out: SchemaExplainField[] = [];

  for (const config of configs) {
    if (!config.shouldShow(schema, previewValues)) continue;
    const field = {
      ...config.field,
      ...config.getFieldConfig(schema, previewValues),
    } as FormField;
    if (!field.name) continue;

    // Skip noisy switch-only chrome unless useful to the model (inactive / force).
    const explained = explainFieldFromFormField(field, language, resolveParameterGroupOptions);

    // Ensure parameter-group options for status / entityType / entityCategory even if
    // referenceEntityId used a template that was already resolved in getFieldConfig.
    if (!explained.options && resolveParameterGroupOptions) {
      let groupId: string | null = null;
      if (field.name === 'status') {
        groupId = firstGroupId(schema.statusTargetSchema) || firstGroupId(schema.statusGroup);
      } else if (field.name === 'entityType') {
        groupId =
          firstGroupId(schema.entityTypeTargetSchema) || firstGroupId(schema.entityTypeGroup);
      } else if (field.name === 'entityCategory') {
        groupId =
          firstGroupId(schema.entityCategoryTargetSchema) ||
          firstGroupId(schema.entityCategoryGroup);
      }
      if (groupId) {
        const opts = resolveParameterGroupOptions(groupId);
        if (opts.length > 0) explained.options = opts;
      }
    }

    out.push(explained);
  }

  return out;
}

function sectionTitle(section: FormSection, language: string): string {
  return pickLabel(section.title, language, section.id);
}

/**
 * Build a compact explain object for LLM context.
 */
export function buildSchemaExplainModel(
  schema: FormSchema,
  options?: BuildSchemaExplainOptions,
): SchemaExplainModel {
  const language = options?.language ?? getDefaultLanguage();
  const resolveOpts = options?.resolveParameterGroupOptions;
  const fields = Array.isArray(schema.fields) ? schema.fields : [];
  const sections = Array.isArray(schema.sections) ? schema.sections : [];

  const explainedSections: SchemaExplainSection[] = sections
    .filter((s) => s && s.id && s.id !== 'system-section')
    .map((section) => {
      const sectionFields = fields
        .filter(
          (f) =>
            f &&
            f.sectionId === section.id &&
            f.hidden !== true &&
            f.inactive !== true &&
            !String(f.name || '').startsWith('__'),
        )
        .sort((a, b) => (a.order ?? 999) - (b.order ?? 999))
        .map((f) => explainFieldFromFormField(f, language, resolveOpts));

      const explained: SchemaExplainSection = {
        id: section.id,
        title: sectionTitle(section, language),
        fields: sectionFields,
      };

      if (section.description) {
        const desc = pickLabel(section.description, language, '');
        if (desc) explained.description = desc;
      }

      if (section.isRepeatingSection) {
        explained.isRepeatingSection = true;
        const rc = section.repeatingConfig;
        if (rc?.targetSchema) explained.targetSchema = rc.targetSchema;
        if (rc?.relationTypeId) explained.relationTypeId = rc.relationTypeId;
        if (rc?.minItems != null) explained.minItems = rc.minItems;
        if (rc?.maxItems != null) explained.maxItems = rc.maxItems;
      }

      return explained;
    });

  return {
    id: schema.id,
    singular_name: schema.singular_name,
    plural_name: schema.plural_name,
    icon: schema.icon,
    sections: explainedSections,
    system: explainSystemFields(schema, language, resolveOpts),
  };
}

/** Serialize explain model to YAML string. */
export function dumpSchemaExplainYaml(
  schema: FormSchema,
  options?: BuildSchemaExplainOptions,
): string {
  const model = buildSchemaExplainModel(schema, options);
  return dumpChartExportYaml(model).trimEnd() + '\n';
}
