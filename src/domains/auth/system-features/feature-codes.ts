/** Canonical system feature ids (must match seeded `system-features` rows). */
export const CANONICAL_FEATURE_CODES = [
  'BUILDER',
  'NOTIFICATIONS',
  'SIGN_UP',
  'SCHEMA_BUILDER',
  'GRAPH_DESIGNER',
  'PROCESS_FLOW',
  /** Builder/management UI + nav. Not required to run agents from schema quick actions. */
  'AI_AGENT_BUILDER',
  'AI_AGENT_MANAGER',
  'AI_PLATFORM',
  'BUSINESS_RULE_BUILDER',
  'DEV_TOOLS',
  'GRADIAN_HUB_ADMIN',
  'CHAT',
  'INTEGRATIONS',
  'HEALTH_MONITORING',
  'BARCODE_SCANNER',
  'DASHBOARD_BUILDER',
  'DATA_MODELS',
  'WEBSOCKETS',
  'EMAIL_TEMPLATES',
  'APP_VERSIONS',
  'ANALYTICS',
  'TEST_MANAGEMENT',
  'CFR_PART_11',
  'PRODUCTION_EBPR',
] as const;

export type FeatureCode = (typeof CANONICAL_FEATURE_CODES)[number];

const CANONICAL_SET = new Set<string>(CANONICAL_FEATURE_CODES);

export function isCanonicalFeatureId(id: string | undefined | null): id is FeatureCode {
  return typeof id === 'string' && CANONICAL_SET.has(id);
}

export function filterCanonicalFeatureIds(ids: Iterable<string>): string[] {
  const out: string[] = [];
  for (const id of ids) {
    if (isCanonicalFeatureId(id)) out.push(id);
  }
  return out;
}

