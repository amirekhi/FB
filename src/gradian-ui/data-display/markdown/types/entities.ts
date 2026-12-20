export type MarkdownViewMode = 'preview' | 'editor' | 'raw' | 'entities' | 'diff';

export interface ExtractedEntity {
  id: string;
  type: string;
  label: string;
  confidence: number;
  page: number | null;
  headingId: string | null;
  start: number;
  end: number;
}

export interface GlinerRawEntity {
  text: string;
  label: string;
  start: number;
  end: number;
  score: number;
}

export const DEFAULT_ENTITY_THRESHOLD = 0.3;

export const DEFAULT_ENTITY_LABELS = [
  'product',
  'material',
  'equipment',
  'company',
  'person',
  'document',
  'method',
  'dosage',
] as const;

export const MARKDOWN_PAGE_BREAK_PATTERN = /<!--\s*PAGE_BREAK\s*-->/gi;
