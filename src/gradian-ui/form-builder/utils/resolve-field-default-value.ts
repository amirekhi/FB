import { getAppContext } from '@/gradian-ui/shared/utils/app-context.util';
import {
  isDynamicDefaultTemplate,
  replaceDynamicContext,
  type DynamicContextData,
} from './dynamic-context-replacer';

const PICKER_LIKE_COMPONENTS = new Set([
  'picker',
  'popup-picker',
  'multi-select',
  'multiselect',
  'select',
  'badge-selector',
  'checkbox-list',
  'radio',
  'toggle-group',
]);

function normalizeComponent(component: string | undefined): string {
  return (component ?? '').trim().toLowerCase().replace(/_/g, '-');
}

function displayLabelFromUser(user: Record<string, unknown> | undefined, fallbackId: string): string {
  if (!user) return fallbackId;
  for (const key of ['name', 'username', 'email'] as const) {
    const raw = user[key];
    if (typeof raw === 'string' && raw.trim()) return raw.trim();
  }
  return fallbackId;
}

/**
 * After template resolution, coerce bare ids into picker option arrays so
 * defaults like `{{appContext.currentUser}}` work without an extra click.
 */
export function coerceResolvedDefaultForField(
  component: string | undefined,
  originalDefault: unknown,
  resolved: unknown,
  context?: DynamicContextData,
): unknown {
  if (!isDynamicDefaultTemplate(originalDefault)) {
    return resolved;
  }
  if (typeof resolved !== 'string') {
    return resolved;
  }
  const id = resolved.trim();
  if (!id || id.includes('{{')) {
    return resolved;
  }

  if (!PICKER_LIKE_COMPONENTS.has(normalizeComponent(component))) {
    return resolved;
  }

  const original = String(originalDefault).trim();
  if (
    original === '{{appContext.currentUser}}' ||
    original === '{{appContext.user}}' ||
    original === '{{appContext.currentUserId}}' ||
    original === '{{appContext.userId}}'
  ) {
    const app = context?.appContext ?? getAppContext();
    const user = (app.currentUser ?? app.user) as Record<string, unknown> | undefined;
    const label = displayLabelFromUser(user, id);
    return [{ id, label, value: id }];
  }

  return [{ id, value: id }];
}

/**
 * Resolve a schema field `defaultValue`, including dynamic templates
 * (`{{now}}`, `{{now+1H}}`, `{{appContext.currentUser}}`, …).
 */
/** True when the schema field defines a usable default (not missing/null). */
export function hasDefinedFieldDefaultValue(defaultValue: unknown): boolean {
  return defaultValue !== undefined && defaultValue !== null;
}

export function resolveFieldDefaultValue(
  field: { component?: string; defaultValue?: unknown },
  context?: DynamicContextData,
  options?: { now?: Date },
): unknown {
  const raw = field.defaultValue;
  // Genora may persist cleared defaults as JSON null — treat as "no default".
  if (!hasDefinedFieldDefaultValue(raw)) {
    return undefined;
  }
  if (typeof raw !== 'string') {
    return raw;
  }
  const resolved = replaceDynamicContext(raw, context, { now: options?.now });
  return coerceResolvedDefaultForField(field.component, raw, resolved, context);
}
