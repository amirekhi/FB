/** Reference to an `ai-roles` business-schema record on an agent or todo. */
export type AiRoleRef = {
  id: string;
  label?: string | Array<Record<string, string>>;
  avatarUrl?: string;
};

export type AiRoleToneRef = {
  id: string;
  label?: string | Array<Record<string, string>>;
  title?: string;
  icon?: string;
  color?: string;
};

export type AiRoleRecord = AiRoleRef & {
  title?: string;
  description?: string;
  skills?: string[];
  avatarUrl?: string;
  /** Picker value(s) from `parameter-items` (tone of voice). */
  toneOfVoice?: AiRoleToneRef | AiRoleToneRef[];
  /** Hierarchical parent role id (when schema allows parents). */
  parent?: string | AiRoleRef;
};
