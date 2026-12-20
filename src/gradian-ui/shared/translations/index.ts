/**
 * Aggregated app-wide translations (domain modules).
 */

import type { TranslationEntry } from './types';
import { commonTranslations, dataTranslations, schemasTranslations, detailsTranslations, dashboardsTranslations, chartsTranslations, profilesTranslations, authTranslations, chatsTranslations, aiTranslations, integrationsTranslations, engagementsTranslations, barcodesTranslations, barcodeBatchTranslations, processFlowTranslations, rateLimitTranslations, scmTranslations, eqmsTranslations, templateDesignerTranslations } from './index-modules-translations';
import { TRANSLATION_KEYS, TRANSLATION_KEY_MODULE } from './keys';
import { assertTranslationsValid } from './validate-translations';

/** Last entry wins — matches getAppTranslationsMap() behavior for legacy duplicate keys. */
function dedupeTranslationEntries(entries: TranslationEntry[]): TranslationEntry[] {
  const byKey = new Map<string, TranslationEntry>();
  for (const entry of entries) {
    byKey.set(entry.key, entry);
  }
  return Array.from(byKey.values());
}

export type { TranslationEntry, TranslationKey, TranslationModuleId } from './types';
export { TRANSLATION_MODULE_IDS } from './types';
export { classifyTranslationKey, TRANSLATION_KEY_OVERRIDES } from './classify-key';
export { TRANSLATION_KEYS, TRANSLATION_KEY_MODULE } from './keys';
export { commonTranslationKeys, dataTranslationKeys, schemasTranslationKeys, detailsTranslationKeys, dashboardsTranslationKeys, chartsTranslationKeys, profilesTranslationKeys, authTranslationKeys, chatsTranslationKeys, aiTranslationKeys, integrationsTranslationKeys, engagementsTranslationKeys, barcodesTranslationKeys, barcodeBatchTranslationKeys, processFlowTranslationKeys, rateLimitTranslationKeys, scmTranslationKeys, eqmsTranslationKeys, templateDesignerTranslationKeys } from './index-modules';
export { commonTranslations, dataTranslations, schemasTranslations, detailsTranslations, dashboardsTranslations, chartsTranslations, profilesTranslations, authTranslations, chatsTranslations, aiTranslations, integrationsTranslations, engagementsTranslations, barcodesTranslations, barcodeBatchTranslations, processFlowTranslations, rateLimitTranslations, scmTranslations, eqmsTranslations, templateDesignerTranslations } from './index-modules-translations';

export const TRANSLATIONS: TranslationEntry[] = dedupeTranslationEntries([
  ...commonTranslations,
  ...dataTranslations,
  ...schemasTranslations,
  ...detailsTranslations,
  ...dashboardsTranslations,
  ...chartsTranslations,
  ...profilesTranslations,
  ...authTranslations,
  ...chatsTranslations,
  ...aiTranslations,
  ...integrationsTranslations,
  ...engagementsTranslations,
  ...barcodesTranslations,
  ...barcodeBatchTranslations,
  ...processFlowTranslations,
  ...rateLimitTranslations,
  ...scmTranslations,
  ...eqmsTranslations,
  ...templateDesignerTranslations,
]);

if (typeof process !== 'undefined' && process.env.NODE_ENV !== 'production') {
  assertTranslationsValid(TRANSLATION_KEYS, TRANSLATIONS, TRANSLATION_KEY_MODULE);
}
