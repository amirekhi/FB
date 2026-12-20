/** Parse common truthy/falsy env strings (true, 1, yes, on). */
export function isEnvTruthy(value: string | undefined | null): boolean {
  if (value === undefined || value === null) return false;
  const normalized = String(value).trim().toLowerCase();
  if (!normalized) return false;
  return ['true', '1', 'yes', 'on'].includes(normalized);
}
