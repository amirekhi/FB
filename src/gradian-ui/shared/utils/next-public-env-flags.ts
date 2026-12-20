/**
 * Next.js exposes public env vars as strings. Treat common truthy spellings as enabled.
 */
export function isTruthyPublicEnv(value: string | undefined): boolean {
  if (value == null || value === '') return false;
  const s = value.toLowerCase().trim();
  return s === '1' || s === 'true' || s === 'yes' || s === 'on';
}

export function isNextPublicDebugFormModalEnabled(): boolean {
  return isTruthyPublicEnv(process.env.NEXT_PUBLIC_DEBUG_FORM_MODAL);
}

/** Force ENV_LOG diagnostics on the client (inlined at build time). */
export function isNextPublicEnableEnvLogEnabled(): boolean {
  return isTruthyPublicEnv(process.env.NEXT_PUBLIC_ENABLE_ENV_LOG);
}
