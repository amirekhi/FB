import type { BusinessRule, ConditionGroup } from '../types';
import { createEmptyGroup } from './rule-operations';

function normalizeGroup(group: unknown): ConditionGroup | null {
  if (!group || typeof group !== 'object') return null;
  const g = group as Record<string, unknown>;
  const rawGroups = Array.isArray(g.groups) ? g.groups : [];
  const id = typeof g.id === 'string' && g.id.trim().length > 0 ? g.id : crypto.randomUUID();
  const logicalOperator =
    g.logicalOperator === 'and' || g.logicalOperator === 'or' || g.logicalOperator === 'not'
      ? g.logicalOperator
      : 'and';
  return {
    id,
    logicalOperator,
    conditions: Array.isArray(g.conditions) ? g.conditions : [],
    groups: rawGroups
      .map((item) => normalizeGroup(item))
      .filter((item): item is ConditionGroup => item !== null),
  };
}

export function entityToBusinessRule(entity: Record<string, unknown>): BusinessRule {
  const legacy = entity.businessRuleJson as Record<string, unknown> | undefined;
  const jsonPart =
    (typeof entity.json === 'object' && entity.json !== null
      ? entity.json
      : legacy) as Record<string, unknown> | undefined;

  const label = typeof entity.label === 'string' ? entity.label : undefined;
  const descriptionField = typeof entity.description === 'string' ? entity.description : undefined;
  const defaultRootGroup = () => {
    const root = createEmptyGroup('and');
    root.groups = [createEmptyGroup('and')];
    return root;
  };
  const normalizedRootGroup = normalizeGroup(
    jsonPart && typeof jsonPart === 'object' ? jsonPart.rootGroup : undefined,
  );

  const safeRootGroup = normalizedRootGroup ?? defaultRootGroup();

  return {
    ...((jsonPart && typeof jsonPart === 'object' ? jsonPart : {}) as Partial<BusinessRule>),
    rootGroup: safeRootGroup,
    name:
      label ??
      (typeof legacy === 'object' && legacy && typeof legacy.name === 'string' ? legacy.name : undefined),
    description:
      descriptionField ??
      (typeof legacy === 'object' && legacy && typeof legacy.description === 'string'
        ? legacy.description
        : undefined),
  };
}

export function businessRuleToPersistPayload(rule: BusinessRule, schemaId: string | null) {
  const { name, description, ...jsonBody } = rule;
  const rootGroup = (jsonBody as Record<string, unknown>).rootGroup as Record<string, unknown> | undefined;
  const normalizedJsonBody: Record<string, unknown> = { ...jsonBody } as Record<string, unknown>;

  if (
    rootGroup &&
    typeof rootGroup === 'object' &&
    Array.isArray(rootGroup.conditions) &&
    rootGroup.conditions.length === 0
  ) {
    const { conditions: _conditions, ...restRoot } = rootGroup;
    normalizedJsonBody.rootGroup = restRoot;
  }

  return {
    label: typeof name === 'string' ? name.trim() : '',
    description: typeof description === 'string' ? description.trim() : '',
    json: normalizedJsonBody,
    schemaId: schemaId?.trim() ? schemaId.trim() : '',
  };
}

export function persistedSchemaIdFromEntity(entity: Record<string, unknown>): string | null {
  const v = entity.schemaId;
  return typeof v === 'string' && v.trim().length > 0 ? v.trim() : null;
}
