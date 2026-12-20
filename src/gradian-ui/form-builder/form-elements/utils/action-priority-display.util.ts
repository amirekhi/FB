import type { ActionPriority } from './calculate-action-priority';
import { TRANSLATION_KEYS } from '@/gradian-ui/shared/translations';
import { getT } from '@/gradian-ui/shared/utils/translation-utils';

export const ACTION_PRIORITY_BADGE: Record<
  ActionPriority,
  { color: string; variant: 'danger' | 'warning' | 'success' }
> = {
  High: { color: 'rose', variant: 'danger' },
  Medium: { color: 'amber', variant: 'warning' },
  Low: { color: 'emerald', variant: 'success' },
};

/** Normalize stored / display values to High | Medium | Low. */
export function normalizeActionPriority(value: unknown): ActionPriority | null {
  if (value == null || value === '') return null;

  let raw: unknown = value;
  if (Array.isArray(value)) {
    raw = value[0];
  }
  if (raw && typeof raw === 'object') {
    const obj = raw as Record<string, unknown>;
    raw = obj.id ?? obj.value ?? obj.label ?? obj.name ?? obj.actionPriority;
  }

  const text = String(raw ?? '')
    .trim()
    .toLowerCase();
  if (!text) return null;

  if (text === 'high' || text === 'h' || text === 'بالا') return 'High';
  if (text === 'medium' || text === 'med' || text === 'm' || text === 'متوسط') return 'Medium';
  if (text === 'low' || text === 'l' || text === 'پایین') return 'Low';
  return null;
}

export function getActionPriorityLabel(
  priority: ActionPriority,
  language: string,
  defaultLang: string,
): string {
  const key =
    priority === 'High'
      ? TRANSLATION_KEYS.SCHEMA_ACTION_PRIORITY_HIGH
      : priority === 'Medium'
        ? TRANSLATION_KEYS.SCHEMA_ACTION_PRIORITY_MEDIUM
        : TRANSLATION_KEYS.SCHEMA_ACTION_PRIORITY_LOW;
  return getT(key, language, defaultLang) || priority;
}

export function isRiskActionPriorityField(field: {
  component?: unknown;
  name?: unknown;
  id?: unknown;
} | null | undefined): boolean {
  if (!field) return false;
  const component = String(field.component ?? '')
    .trim()
    .toLowerCase();
  if (component === 'risk-action-priority' || component === 'riskactionpriority') {
    return true;
  }
  const name = String(field.name ?? '')
    .trim()
    .toLowerCase();
  const id = String(field.id ?? '')
    .trim()
    .toLowerCase();
  return (
    name === 'riskactionpriority' ||
    name === 'risk-action-priority' ||
    id === 'risk-action-priority' ||
    id === 'riskactionpriority'
  );
}
