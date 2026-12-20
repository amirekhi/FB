/**
 * User-roles parent/child hierarchy helpers for Security ACL
 * (`applyToHierarchy` on schema/dashboard mappings and agents).
 * Pure — safe for client and server.
 */

export type RoleParentLink = {
  id: string;
  parentId: string | null;
};

export type FlattenedUserRoleRow = {
  id: string;
  parent?: unknown;
  addMembersAutomatically?: unknown;
};

/**
 * Flatten a Genora/Octa user-roles hierarchy forest into parent-linked rows.
 * Nested `children` without an explicit `parent` inherit the forest edge parent.
 */
export function flattenUserRoleHierarchyForest(nodes: unknown[]): FlattenedUserRoleRow[] {
  const out: FlattenedUserRoleRow[] = [];
  const walk = (list: unknown[], parentIdFromTree: string | null) => {
    for (const node of list) {
      if (!node || typeof node !== 'object') continue;
      const n = node as Record<string, unknown>;
      const entity =
        n.entity && typeof n.entity === 'object'
          ? (n.entity as Record<string, unknown>)
          : n;
      const id = entity.id != null ? String(entity.id).trim() : '';
      if (id) {
        const explicitParent =
          entity.parent ?? (n.parentId != null ? n.parentId : undefined);
        const parent =
          explicitParent ??
          (parentIdFromTree ? [{ id: parentIdFromTree }] : undefined);
        out.push({
          id,
          parent,
          addMembersAutomatically: entity.addMembersAutomatically,
        });
      }
      const children = n.children;
      if (Array.isArray(children) && children.length > 0) {
        walk(children, id || parentIdFromTree);
      }
    }
  };
  walk(nodes, null);
  return out;
}

/**
 * Build parentId → child role ids from a flat list of roles with `parent` links.
 */
export function buildRoleChildrenByParentId(
  roles: Array<{ id?: unknown; parent?: unknown } | null | undefined>,
): Map<string, string[]> {
  const children = new Map<string, string[]>();
  for (const role of roles) {
    if (!role) continue;
    const id = role.id != null ? String(role.id).trim() : '';
    if (!id) continue;
    const parentId = extractParentId(role.parent);
    if (!parentId || parentId === id) continue;
    const list = children.get(parentId) ?? [];
    if (!list.includes(id)) list.push(id);
    children.set(parentId, list);
  }
  return children;
}

export function extractParentId(parent: unknown): string | null {
  if (parent == null) return null;
  if (typeof parent === 'string' || typeof parent === 'number') {
    const t = String(parent).trim();
    return t || null;
  }
  if (Array.isArray(parent)) {
    for (const entry of parent) {
      const id = extractParentId(entry);
      if (id) return id;
    }
    return null;
  }
  if (typeof parent === 'object') {
    const obj = parent as Record<string, unknown>;
    if (obj.id != null) {
      const id = String(obj.id).trim();
      return id || null;
    }
  }
  return null;
}

/**
 * Expand selected role ids to include all descendants (not ancestors).
 * Selected ids are always included.
 */
export function expandRoleIdsWithDescendants(
  roleIds: string[],
  childrenByParentId: Map<string, string[]> | null | undefined,
): string[] {
  if (!childrenByParentId || childrenByParentId.size === 0) {
    return [...new Set(roleIds.map((id) => String(id).trim()).filter(Boolean))];
  }

  const out = new Set<string>();
  const stack = roleIds.map((id) => String(id).trim()).filter(Boolean);
  for (const id of stack) out.add(id);

  while (stack.length > 0) {
    const current = stack.pop()!;
    const kids = childrenByParentId.get(current);
    if (!kids?.length) continue;
    for (const child of kids) {
      const cid = String(child).trim();
      if (!cid || out.has(cid)) continue;
      out.add(cid);
      stack.push(cid);
    }
  }
  return [...out];
}

/**
 * Roles with `addMembersAutomatically: true` act as virtual membership for
 * every authenticated user in Security ACL (schemas / dashboards / agents).
 * At most one such role should exist in CRM data.
 */
export function collectAutomaticMemberRoleIds(
  roles: Array<{ id?: unknown; addMembersAutomatically?: unknown } | null | undefined>,
): string[] {
  const out: string[] = [];
  for (const role of roles) {
    if (!role) continue;
    if (!coerceRoleBoolean(role.addMembersAutomatically)) continue;
    const id = role.id != null ? String(role.id).trim() : '';
    if (id && !out.includes(id)) out.push(id);
  }
  return out;
}

/**
 * Deduped union of catch-all role id lists (order preserved: first wins).
 * Sources should come from Genora `addMembersAutomatically` discovery (tenant-
 * unique), not hardcoded platform ULIDs.
 */
export function mergeAutomaticMemberRoleIds(
  ...sources: Array<Iterable<string> | null | undefined>
): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  for (const source of sources) {
    if (!source) continue;
    for (const raw of source) {
      const id = String(raw ?? '').trim();
      if (!id || seen.has(id)) continue;
      seen.add(id);
      out.push(id);
    }
  }
  return out;
}

function coerceRoleBoolean(raw: unknown): boolean {
  if (raw === true || raw === 1) return true;
  if (raw === false || raw === 0 || raw == null) return false;
  if (typeof raw === 'string') {
    const t = raw.trim().toLowerCase();
    return t === 'true' || t === '1' || t === 'yes' || t === 'on';
  }
  if (Array.isArray(raw) && raw.length > 0) {
    return coerceRoleBoolean(raw[0]);
  }
  if (typeof raw === 'object') {
    const obj = raw as Record<string, unknown>;
    if ('value' in obj) return coerceRoleBoolean(obj.value);
    if ('checked' in obj) return coerceRoleBoolean(obj.checked);
  }
  return false;
}

/**
 * Merge real HAS_MEMBER role ids with automatic-member role ids so ACL treats
 * every logged-in user as a member of those catch-all roles (e.g. Our Users).
 */
export function withAutomaticMemberRoleIds(
  userRoleIds: string[] | null | undefined,
  automaticMemberRoleIds?: string[] | null,
): string[] {
  const out = new Set(
    (userRoleIds ?? []).map((id) => String(id).trim()).filter(Boolean),
  );
  for (const id of automaticMemberRoleIds ?? []) {
    const t = String(id).trim();
    if (t) out.add(t);
  }
  return [...out];
}

/**
 * True when any user role id intersects mapped roles, optionally including
 * descendants of mapped roles that opted into hierarchy.
 * Pass `automaticMemberRoleIds` so catch-all roles match any authenticated user.
 */
export function roleIdsIntersectWithOptionalHierarchy(options: {
  userRoleIds: string[];
  mappedRoleIds: string[];
  applyToHierarchy?: boolean;
  childrenByParentId?: Map<string, string[]> | null;
  automaticMemberRoleIds?: string[] | null;
}): boolean {
  const userSet = new Set(
    withAutomaticMemberRoleIds(options.userRoleIds, options.automaticMemberRoleIds),
  );
  if (userSet.size === 0) return false;

  const mapped = options.applyToHierarchy
    ? expandRoleIdsWithDescendants(options.mappedRoleIds, options.childrenByParentId)
    : options.mappedRoleIds.map((id) => String(id).trim()).filter(Boolean);

  return mapped.some((id) => userSet.has(id));
}
