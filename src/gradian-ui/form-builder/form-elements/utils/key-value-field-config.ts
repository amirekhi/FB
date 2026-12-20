import { normalizeChecklistInstances } from './list-input-checklist-utils';

export function resolveKeyValueAllowReorder(
  allowReorder: boolean | undefined,
  validationConfig: Record<string, unknown>,
  config: { allowReorder?: boolean; enableReordering?: boolean } | undefined,
  defaultWhenUnset = false,
): boolean {
  if (allowReorder !== undefined) return allowReorder;
  if (validationConfig.allowReorder !== undefined) return Boolean(validationConfig.allowReorder);
  if (validationConfig.enableReordering !== undefined) {
    return Boolean(validationConfig.enableReordering);
  }
  if (config?.allowReorder !== undefined) return Boolean(config.allowReorder);
  if (config?.enableReordering !== undefined) return Boolean(config.enableReordering);
  return defaultWhenUnset;
}

export function getKeyValueValidationConfig(field: unknown): Record<string, unknown> {
  const validation = (field as { validation?: unknown } | null)?.validation;
  return validation && typeof validation === 'object' ? (validation as Record<string, unknown>) : {};
}

export function isKeyValueRepeatingField(field: unknown): boolean {
  const validationConfig = getKeyValueValidationConfig(field);
  const f = field as { isRepeating?: boolean } | null;
  return Boolean(validationConfig.isRepeating ?? f?.isRepeating);
}

/**
 * Key-value fields that persist row definitions (design-time schema), not captured data instances.
 * Example: `checklist-groups.checklist` stores `KeyValueInputItem[]` with `key` / `componentType`.
 */
export function isKeyValueDefinitionStorageField(field: unknown): boolean {
  const props = resolveKeyValueInputFieldProps(field);
  if (props.isRepeating || String(props.referenceEntityId ?? '').trim()) {
    return false;
  }
  return props.defaultViewMode === 'edit' || props.defaultViewMode === 'free-mode';
}

export function buildKeyValueInputConfigFromField(field: unknown) {
  const f = field as Record<string, unknown> | null;
  const validationConfig = getKeyValueValidationConfig(field);
  return {
    ...f,
    name: f?.name,
    label: f?.label,
    placeholder: f?.placeholder,
    validation: validationConfig,
  };
}

export function resolveKeyValueUseRandomKey(
  validationConfig: Record<string, unknown>,
  field?: Record<string, unknown> | null,
): boolean {
  return Boolean(
    validationConfig.useRandomKey ??
      validationConfig.userRandomKey ??
      field?.useRandomKey ??
      field?.userRandomKey,
  );
}

/**
 * Design-mode component picker allowlist.
 * `validation.allowedComponentTypes` may be a string array or a comma-separated string.
 * Empty / omitted means every registered component stays available.
 */
export function resolveKeyValueAllowedComponentTypes(
  validationConfig: Record<string, unknown>,
  field?: Record<string, unknown> | null,
): string[] | undefined {
  const raw = validationConfig.allowedComponentTypes ?? field?.allowedComponentTypes;
  if (raw == null || raw === '') return undefined;
  const items = Array.isArray(raw) ? raw : typeof raw === 'string' ? raw.split(',') : [];
  const normalized = items
    .map((item) => String(item).trim().toLowerCase())
    .filter(Boolean);
  return normalized.length > 0 ? normalized : undefined;
}

export function filterKeyValueDesignComponents<T extends { value: string }>(
  components: T[],
  allowed: string[] | undefined,
): T[] {
  if (!allowed || allowed.length === 0) return components;
  const allow = new Set(allowed);
  return components.filter((component) => allow.has(String(component.value).trim().toLowerCase()));
}

/** Keep a saved type visible, then fall back to text or the first allowed type. */
export function coerceKeyValueComponentType(componentType: string, allowed?: string[]): string {
  const normalized = componentType.trim().toLowerCase() || 'text';
  if (!allowed || allowed.length === 0 || allowed.includes(normalized)) return normalized;
  return allowed.includes('text') ? 'text' : allowed[0];
}

export type KeyValueInputResolvedFieldProps = {
  referenceEntityId?: string;
  targetSchema?: string;
  isRepeating: boolean;
  allowReorder: boolean;
  defaultViewMode: string;
  enableChangeMode: boolean;
  /** Design mode: auto-generate row keys and keep them read-only. */
  useRandomKey: boolean;
  /** Design mode: component types offered in the row picker. Omitted means all types. */
  allowedComponentTypes?: string[];
  checklistGroupField?: string;
  persistChecklistAsInstance?: boolean;
  /** When true, user must add at least one record or mark the field as Not Applicable. */
  showNotApplicable?: boolean;
};

export function resolveKeyValueInputFieldProps(field: unknown): KeyValueInputResolvedFieldProps {
  const validationConfig = getKeyValueValidationConfig(field);
  const f = field as Record<string, unknown> | null;
  const config = f as { allowReorder?: boolean; enableReordering?: boolean } | undefined;

  return {
    referenceEntityId:
      (validationConfig.referenceEntityId as string | undefined) ??
      (f?.referenceEntityId as string | undefined),
    targetSchema:
      (validationConfig.targetSchema as string | undefined) ?? (f?.targetSchema as string | undefined),
    isRepeating: Boolean(validationConfig.isRepeating ?? f?.isRepeating ?? false),
    allowReorder: resolveKeyValueAllowReorder(undefined, validationConfig, config),
    defaultViewMode:
      (validationConfig.defaultViewMode as string | undefined) ??
      (f?.defaultViewMode as string | undefined) ??
      'data-entry',
    enableChangeMode: Boolean(
      validationConfig.enableChangeMode ?? f?.enableChangeMode ?? false,
    ),
    useRandomKey: resolveKeyValueUseRandomKey(validationConfig, f),
    allowedComponentTypes: resolveKeyValueAllowedComponentTypes(validationConfig, f),
    checklistGroupField:
      (validationConfig.checklistGroupField as string | undefined) ??
      (f?.checklistGroupField as string | undefined),
    persistChecklistAsInstance:
      (validationConfig.persistChecklistAsInstance as boolean | undefined) ??
      (f?.persistChecklistAsInstance as boolean | undefined),
    showNotApplicable:
      validationConfig.showNotApplicable === true ||
      (f?.showNotApplicable as boolean | undefined) === true,
  };
}

/** Short label for repeating key-value cells (instance count). */
export function getKeyValueRepeatingPreviewLabel(raw: unknown): string | null {
  const instances = normalizeChecklistInstances(raw);
  if (instances.length === 0) return null;
  return instances.length === 1 ? '1 entry' : `${instances.length} entries`;
}
