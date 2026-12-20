import type { PrintPageSettings } from '@/gradian-ui/shared/types/print-management';
import type { FormSchema } from '@/gradian-ui/schema-manager/types/form-schema';
import { componentIsLetterTemplate } from '@/gradian-ui/schema-manager/utils/field-data-source-utils';

export function getSchemaPrintUrl(
  schemaId: string,
  dataId: string,
  options?: { pageSettings?: PrintPageSettings; includeLogo?: boolean; hideHeader?: boolean }
): string {
  const params = new URLSearchParams();

  if (options?.includeLogo === false) params.set('includeLogo', 'false');
  if (options?.hideHeader) params.set('hideHeader', 'true');

  const ps = options?.pageSettings;
  if (ps?.orientation) params.set('orientation', ps.orientation);
  if (ps?.pageSize) params.set('pageSize', ps.pageSize);
  if (ps?.margin != null) params.set('margin', String(ps.margin));
  if (ps?.margins?.top != null) params.set('marginTop', String(ps.margins.top));
  if (ps?.margins?.right != null) params.set('marginRight', String(ps.margins.right));
  if (ps?.margins?.bottom != null) params.set('marginBottom', String(ps.margins.bottom));
  if (ps?.margins?.left != null) params.set('marginLeft', String(ps.margins.left));
  if (ps?.scale != null) params.set('scale', String(ps.scale));

  const qs = params.toString();
  return `/render/print/${schemaId}/${encodeURIComponent(String(dataId))}${qs ? `?${qs}` : ''}`;
}

/** Responsive letter print page (filled letter body + key-value lists such as the copy list). */
export function getLetterPrintUrl(schemaId: string, dataId: string): string {
  return `/render/letter/${schemaId}/${encodeURIComponent(String(dataId))}`;
}

/** True when the schema has an active letter-template field. */
export function schemaHasLetterTemplateField(
  schema: Pick<FormSchema, 'fields'> | null | undefined
): boolean {
  return (schema?.fields ?? []).some(
    (field) => field.inactive !== true && componentIsLetterTemplate(field.component)
  );
}

/**
 * Print URL for an entity: letter schemas open the letter print page, everything else
 * uses the generic schema print page.
 */
export function getEntityPrintUrl(
  schema: Pick<FormSchema, 'id' | 'fields'>,
  dataId: string,
  options?: Parameters<typeof getSchemaPrintUrl>[2]
): string {
  if (schemaHasLetterTemplateField(schema)) {
    return getLetterPrintUrl(schema.id, dataId);
  }
  return getSchemaPrintUrl(schema.id, dataId, options);
}
