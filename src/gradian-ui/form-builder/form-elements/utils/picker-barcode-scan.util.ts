import { parseGradianPayload } from '@/gradian-ui/barcode-management/gradian-payload/utils/gradian-payload';
import type { NormalizedOption } from './option-normalizer';

export interface ResolveScannedPickerIdsResult {
  /** Deduplicated entity ids accepted for the target schema. */
  entityIds: string[];
  /** Human-readable rejection messages (schema mismatch, invalid payload). */
  rejections: string[];
}

/**
 * Parse scanned barcode labels (`gradian:<schemaId>:<entityId>`) and return ids
 * that match the picker's expected target schema.
 */
export function resolveScannedPickerIds(
  rawLabels: string[],
  expectedTargetSchemaId: string,
): ResolveScannedPickerIdsResult {
  const expected = expectedTargetSchemaId.trim();
  const entityIds: string[] = [];
  const rejections: string[] = [];
  const seen = new Set<string>();

  for (const raw of rawLabels) {
    const trimmed = String(raw ?? '').trim();
    if (!trimmed) continue;

    const parsed = parseGradianPayload(trimmed);
    if (!parsed) {
      rejections.push(`Invalid barcode format: "${trimmed}"`);
      continue;
    }

    if (parsed.schemaId !== expected) {
      rejections.push(
        `Schema mismatch: expected "${expected}", got "${parsed.schemaId}" (${trimmed})`,
      );
      continue;
    }

    if (!seen.has(parsed.entityId)) {
      seen.add(parsed.entityId);
      entityIds.push(parsed.entityId);
    }
  }

  return { entityIds, rejections };
}

/** Map resolved entity ids to minimal picker options (hydration fills labels). */
export function entityIdsToPickerOptions(entityIds: string[]): NormalizedOption[] {
  return entityIds.map((id) => ({ id, label: id }));
}
