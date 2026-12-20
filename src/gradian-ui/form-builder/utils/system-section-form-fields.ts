import { getSystemSectionFields } from '@/gradian-ui/form-builder/configs/system-section-fields';
import type { FormData, FormSchema } from '@/gradian-ui/schema-manager/types/form-schema';

/**
 * Field names owned by {@link FormSystemSection}. Same names must not also render
 * from `schema.fields` in accordion sections (avoids duplicate / leaked inputs).
 *
 * Always reserves names for registered system fields — even when the system
 * section is content-type hidden or a control is temporarily not shown (e.g.
 * Force dueDate while isForce is false). Otherwise virtual schema fields can
 * leak into the first business section.
 */
export function getSystemSectionFieldNamesShownInForm(
  schema: FormSchema,
  values: FormData,
  _activeContentTypeId?: string | null,
): ReadonlySet<string> {
  const configs = getSystemSectionFields(schema, values);
  if (configs.length === 0) {
    return new Set();
  }

  const names = new Set<string>();

  for (const config of configs) {
    const fieldPartial = config.getFieldConfig(schema, values);
    const fieldName = String(fieldPartial.name || '').trim();
    if (!fieldName) continue;

    names.add(fieldName);
  }

  return names;
}
