import { readFieldThresholds } from '@/gradian-ui/form-builder/form-elements/utils/field-threshold-utils';

const LIVE_FORM_CONTEXT_COMPONENTS = new Set([
  'survey-response',
  'yaml-with-ai',
  'ai-response',
  'ai-response-summary',
  'formula',
  'risk-action-priority',
]);

/**
 * Plain inputs must not subscribe to live Zustand `formData` — that re-renders
 * every field on every keystroke. Only formula/threshold/AI viewers need it.
 */
export function fieldNeedsLiveFormContext(
  config: { component?: string; type?: string; validation?: unknown } | null | undefined,
): boolean {
  if (!config) return false;
  const component = String(config.component || config.type || '').toLowerCase();
  if (LIVE_FORM_CONTEXT_COMPONENTS.has(component)) return true;
  if (config.validation && typeof config.validation === 'object') {
    return readFieldThresholds(config.validation as Record<string, unknown>).length > 0;
  }
  return false;
}
