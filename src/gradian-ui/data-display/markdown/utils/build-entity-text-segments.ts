import type { ExtractedEntity } from '../types/entities';

export type EntityTextSegment =
  | { kind: 'text'; text: string; key: string }
  | { kind: 'entity'; entity: ExtractedEntity; key: string };

/** Drop overlapping spans; keep higher confidence, then longer span. */
export function dedupeOverlappingEntities(entities: ExtractedEntity[]): ExtractedEntity[] {
  const valid = entities.filter((e) => e.end > e.start && e.start >= 0);
  const sorted = [...valid].sort((a, b) => {
    if (a.start !== b.start) return a.start - b.start;
    const lenA = a.end - a.start;
    const lenB = b.end - b.start;
    if (lenB !== lenA) return lenB - lenA;
    return b.confidence - a.confidence;
  });

  const kept: ExtractedEntity[] = [];
  let cursor = 0;

  for (const entity of sorted) {
    if (entity.start < cursor) {
      continue;
    }
    kept.push(entity);
    cursor = entity.end;
  }

  return kept;
}

export function buildEntityTextSegments(
  source: string,
  entities: ExtractedEntity[],
): EntityTextSegment[] {
  if (!source) {
    return [];
  }

  const unique = dedupeOverlappingEntities(entities);
  if (unique.length === 0) {
    return [{ kind: 'text', text: source, key: 'text-only' }];
  }

  const segments: EntityTextSegment[] = [];
  let cursor = 0;

  for (const entity of unique) {
    const start = Math.max(0, Math.min(entity.start, source.length));
    const end = Math.max(start, Math.min(entity.end, source.length));

    if (start > cursor) {
      segments.push({
        kind: 'text',
        text: source.slice(cursor, start),
        key: `text-${cursor}-${start}`,
      });
    }

    if (end > start) {
      segments.push({
        kind: 'entity',
        entity: {
          ...entity,
          start,
          end,
          label: source.slice(start, end),
        },
        key: entity.id,
      });
    }

    cursor = Math.max(cursor, end);
  }

  if (cursor < source.length) {
    segments.push({
      kind: 'text',
      text: source.slice(cursor),
      key: `text-${cursor}-end`,
    });
  }

  return segments;
}
