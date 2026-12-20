import type {
  FormSchema,
  FormSection,
  FormWizard,
  RepeatingTableRendererConfig,
} from '@/gradian-ui/schema-manager/types/form-schema';
import { isDetailAutoTableExcludedSchema } from '@/gradian-ui/data-display/constants/detail-auto-table-excluded-schemas';

export interface PrintSectionItem {
  section: FormSection;
  isRepeating: boolean;
  tableConfig?: RepeatingTableRendererConfig;
}

function getEffectiveWizards(schema: FormSchema): FormWizard[] {
  if (schema.wizards && schema.wizards.length > 0) {
    return [...schema.wizards].sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
  }
  return [{ id: '__default__', title: [{ en: 'Form' }], order: 0 }];
}

function buildTableConfig(schema: FormSchema, section: FormSection): RepeatingTableRendererConfig {
  const isRelationBased = Boolean(
    section.repeatingConfig?.targetSchema && section.repeatingConfig?.relationTypeId
  );
  return {
    id: `print-table-${section.id}`,
    schemaId: schema.id,
    sectionId: section.id,
    ...(isRelationBased && section.repeatingConfig
      ? {
          targetSchema: section.repeatingConfig.targetSchema,
          relationTypeId: section.repeatingConfig.relationTypeId,
        }
      : {}),
  };
}

/**
 * Returns active form sections in wizard order (all steps flattened).
 * Skips relation repeating sections whose target schema is excluded from detail/print tables.
 */
export function getPrintSections(schema: FormSchema): PrintSectionItem[] {
  const activeSections = (schema.sections ?? []).filter((s) => s.inactive !== true);
  const wizards = getEffectiveWizards(schema);
  const firstWizardId = wizards[0]?.id;

  const sectionsByWizard = new Map<string, FormSection[]>();
  for (const section of activeSections) {
    const wizardId =
      section.wizardId && wizards.some((w) => w.id === section.wizardId)
        ? section.wizardId
        : firstWizardId;
    const list = sectionsByWizard.get(wizardId) ?? [];
    list.push(section);
    sectionsByWizard.set(wizardId, list);
  }

  const ordered: FormSection[] = [];
  for (const wizard of wizards) {
    const list = sectionsByWizard.get(wizard.id);
    if (list?.length) ordered.push(...list);
  }

  return ordered
    .filter((section) => {
      if (!section.isRepeatingSection) return true;
      return !isDetailAutoTableExcludedSchema(section.repeatingConfig?.targetSchema, {
        sourceSchemaId: schema.id,
      });
    })
    .map((section) => ({
      section,
      isRepeating: Boolean(section.isRepeatingSection),
      tableConfig: section.isRepeatingSection ? buildTableConfig(schema, section) : undefined,
    }));
}
