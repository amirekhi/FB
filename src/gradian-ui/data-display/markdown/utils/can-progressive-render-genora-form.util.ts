import {
  importSchemaFromGenora,
  looksLikeSchemaDsl,
  parseGenoraFormFenceMeta,
  splitGenoraFormBody,
} from '@/gradian-ui/schema-manager/utils/genora';

/**
 * True when incomplete streaming genora-form content is already valid enough to mount
 * the inline form (fence may still be open — temporary ``` close + marker).
 *
 * Mode A (`schemaId=` meta): mount as soon as the fence opens — values can arrive later.
 * Mode B (inline DSL): mount once `importSchemaFromGenora` succeeds.
 */
export function canProgressiveRenderGenoraForm(
  source: string,
  fenceMeta?: string,
): boolean {
  const meta = parseGenoraFormFenceMeta(fenceMeta);
  if (meta.schemaId) return true;

  const trimmed = source.trim();
  if (!trimmed) return false;

  try {
    const { dsl } = splitGenoraFormBody(trimmed);
    if (!looksLikeSchemaDsl(dsl)) return false;
    const parsed = importSchemaFromGenora(dsl);
    return Boolean(parsed.ok && parsed.data);
  } catch {
    return false;
  }
}
