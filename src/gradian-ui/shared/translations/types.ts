/**
 * Shared types for app-wide translation entries.
 * Format: { key, translations: Array<Record<langCode, string>> }
 */

export const TRANSLATION_MODULE_IDS = [
  'common',
  'data',
  'schemas',
  'details',
  'dashboards',
  'charts',
  'profiles',
  'auth',
  'chats',
  'ai',
  'integrations',
  'engagements',
  'barcodes',
  'process-flow',
  'rate-limit',
  'scm',
  'eqms',
  'template-designer',
] as const;

export type TranslationModuleId = (typeof TRANSLATION_MODULE_IDS)[number];

// Keep key typing broad to avoid TS union explosion on very large translation catalogs.
export type TranslationKey = string;

export interface TranslationEntry {
  key: string;
  translations: Array<Record<string, string>>;
}
