import type { FormSchema } from '@/gradian-ui/schema-manager/types/form-schema';
import type { FieldContentTypeDisplayState } from '@/gradian-ui/form-builder/utils/content-type-rule-renderer';
import { resolveFieldById } from '@/gradian-ui/form-builder/form-elements/utils/field-resolver';

export type ContentTypeOverlaySection = {
  id: string;
  fieldIds: string[];
};

/**
 * Drops sections marked hidden by content-type overlays and removes hidden fields.
 * Sections with no remaining fieldIds are omitted.
 */
export function applyContentTypeOverlaysToSections<T extends ContentTypeOverlaySection>(
  sections: T[],
  schema: FormSchema,
  fieldUi: Record<string, FieldContentTypeDisplayState> | undefined,
  sectionHidden: Record<string, boolean> | undefined,
): T[] {
  if (!fieldUi && !sectionHidden) return sections;

  const out: T[] = [];
  for (const section of sections) {
    if (sectionHidden?.[section.id] === true) continue;

    const nextFieldIds = (section.fieldIds || []).filter((fieldId) => {
      if (!fieldUi) return true;
      const field = resolveFieldById(schema, fieldId);
      const name = typeof field?.name === 'string' ? field.name : String(fieldId);
      return fieldUi[name]?.hidden !== true;
    });

    if (nextFieldIds.length === 0) continue;
    if (nextFieldIds.length === section.fieldIds.length) {
      out.push(section);
    } else {
      out.push({ ...section, fieldIds: nextFieldIds });
    }
  }
  return out;
}

/**
 * True when a print/form section should be omitted due to content-type section hide.
 */
export function isSectionHiddenByContentTypeOverlay(
  sectionId: string,
  sectionHidden: Record<string, boolean> | undefined,
): boolean {
  return sectionHidden?.[sectionId] === true;
}

/**
 * True when a field should be omitted on view/print due to content-type hide.
 */
export function isFieldHiddenByContentTypeOverlay(
  fieldName: string,
  fieldUi: Record<string, FieldContentTypeDisplayState> | undefined,
): boolean {
  if (!fieldUi) return false;
  return fieldUi[fieldName]?.hidden === true;
}
