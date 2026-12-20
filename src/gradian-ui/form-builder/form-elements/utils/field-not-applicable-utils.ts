/**
 * Field-level Not Applicable for Select / Picker.
 * Stores sentinel `-1` on the field value so no schema shape change is required
 * (unlike section/key-value `{ isNA: true }` wrappers).
 */

export const NOT_APPLICABLE_FIELD_VALUE = -1 as const;

export type NotApplicableFieldValue = typeof NOT_APPLICABLE_FIELD_VALUE;

export function createNotApplicableFieldValue(): NotApplicableFieldValue {
  return NOT_APPLICABLE_FIELD_VALUE;
}

/** True when the stored field value is the N/A sentinel (-1 / "-1"). */
export function isNotApplicableFieldValue(value: unknown): boolean {
  if (value === NOT_APPLICABLE_FIELD_VALUE || value === '-1') return true;
  if (typeof value === 'number' && Number.isFinite(value) && value === -1) return true;
  if (typeof value === 'string' && value.trim() === '-1') return true;
  if (Array.isArray(value) && value.length === 1) {
    return isNotApplicableFieldValue(value[0]);
  }
  if (value && typeof value === 'object' && !Array.isArray(value)) {
    const id = (value as { id?: unknown }).id;
    if (id !== undefined) return isNotApplicableFieldValue(id);
  }
  return false;
}

/**
 * Resolve `allowNotApplicable` from an explicit prop or field/config
 * without requiring a FormSchema type change.
 */
export function resolveAllowNotApplicable(
  source: unknown,
  explicit?: boolean,
): boolean {
  if (explicit === true) return true;
  if (!source || typeof source !== 'object') return false;
  const record = source as Record<string, unknown>;
  if (record.allowNotApplicable === true) return true;
  const validation = record.validation;
  if (validation && typeof validation === 'object' && !Array.isArray(validation)) {
    return (validation as { allowNotApplicable?: unknown }).allowNotApplicable === true;
  }
  return false;
}

/**
 * Show N/A switch when `allowNotApplicable` is enabled.
 * When the field is also required, sentinel `-1` satisfies required validation.
 */
export function shouldShowFieldNotApplicableSwitch(
  allowNotApplicable: boolean,
  _required?: boolean,
): boolean {
  return allowNotApplicable === true;
}
