/**
 * Flags that default to on unless the stored value is an explicit off.
 * Shared by the catalog row mapper and the agent editor so menu visibility
 * and organizational RAG stay aligned.
 */
function isExplicitlyDisabled(value: unknown): boolean {
  return value === false || value === 'false' || value === 0 || value === '0';
}

/** Legacy agents stored `markdown`; canonical value is `string`. */
export function normalizeRequiredOutputFormat(value: unknown): string | undefined {
  if (value == null) return undefined;
  const trimmed = String(value).trim();
  if (!trimmed) return undefined;
  if (trimmed.toLowerCase() === 'markdown') return 'string';
  return trimmed;
}

export function normalizeAiAgentDefaults<T extends Record<string, unknown>>(
  agent: T,
): T & { passOrganizationalRag: boolean; showInAgentMenu: boolean } {
  const rawPass = agent.passOrganizationalRag ?? agent.pass_organizational_rag;
  const rawMenu = agent.showInAgentMenu ?? agent.show_in_agent_menu;
  const next: Record<string, unknown> = { ...agent };
  delete next.pass_organizational_rag;
  delete next.show_in_agent_menu;
  next.passOrganizationalRag = !isExplicitlyDisabled(rawPass);
  next.showInAgentMenu = !isExplicitlyDisabled(rawMenu);
  const format =
    normalizeRequiredOutputFormat(agent.requiredOutputFormat) ??
    normalizeRequiredOutputFormat(agent.required_output_format);
  if (format !== undefined) {
    next.requiredOutputFormat = format;
  }
  delete next.required_output_format;
  return next as T & { passOrganizationalRag: boolean; showInAgentMenu: boolean };
}
