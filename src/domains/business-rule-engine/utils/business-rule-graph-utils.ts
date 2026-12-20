import type { BusinessRule, Condition, ConditionGroup } from '../types';
import type { GraphEdgeData, GraphNodeData } from '@/domains/graph-designer/types';
import type {
  GraphViewerNodeType,
  GraphViewerRelationType,
  GraphViewerSchema,
} from '@/domains/graph-designer/types/viewer-legend';
import { operatorRequiresValue } from './operator-utils';
import { parseDynamicDateExpression } from './business-rule-dynamic-calculations';

export type RuleGraphValidationState = 'valid' | 'invalid' | 'unknown';

export interface BusinessRuleGraphValidationMap {
  groups?: Record<string, { isValid: boolean }>;
  conditions?: Record<string, { isValid: boolean; formValue?: unknown; ruleValue?: unknown }>;
}

export interface BusinessRuleGraphData {
  nodes: GraphNodeData[];
  edges: GraphEdgeData[];
  nodeTypes: GraphViewerNodeType[];
  relationTypes: GraphViewerRelationType[];
  schemas: GraphViewerSchema[];
  layout: 'dagre-lr';
}

/** Viewer-schema ids: badge text comes from schema label when not in single-schema entity-type badge mode. */
const RULE_GROUP_SCHEMA_ID = 'business-rule-group';
const RULE_ROOT_SCHEMA_ID = 'business-rule';
const RULE_CONDITION_SCHEMA_ID = 'business-rule-condition';
const RELATION_CONTAINS = 'contains';
const RELATION_NESTED = 'nested-group';

function summarizeCondition(condition: Condition): string {
  const getDisplayFromObject = (value: Record<string, unknown>): string => {
    const candidates = [
      value.label,
      value.name,
      value.title,
      value.value,
      value.id,
    ];
    for (const candidate of candidates) {
      if (candidate === null || candidate === undefined) continue;
      const asString = String(candidate).trim();
      if (asString.length > 0 && asString !== '[object Object]') return asString;
    }
    return '[Object]';
  };

  const summarizeAnyValue = (value: unknown): string => {
    if (value === null || value === undefined) return '?';
    if (Array.isArray(value)) {
      if (value.length === 0) return '[]';
      return value
        .map((item) =>
          typeof item === 'object' && item !== null
            ? getDisplayFromObject(item as Record<string, unknown>)
            : String(item)
        )
        .join(', ');
    }
    if (typeof value === 'object') {
      return getDisplayFromObject(value as Record<string, unknown>);
    }
    return String(value);
  };

  const propertyLabel =
    condition.property?.name ||
    condition.property?.path ||
    condition.property?.schemaName ||
    'Property';
  const rawSymbol = String(condition.operator?.symbol || '').trim();
  const symbolLooksLikeIconName =
    /^[A-Z][A-Za-z0-9]+$/.test(rawSymbol) && !/[=<>!]/.test(rawSymbol);
  const operatorLabel =
    condition.operator?.title ||
    (!symbolLooksLikeIconName && rawSymbol ? rawSymbol : '') ||
    condition.operator?.name ||
    'Operator';
  const needsValue = operatorRequiresValue(condition.operator);

  let valueLabel = '?';
  if (condition.valueType === 'fixed') {
    valueLabel = summarizeAnyValue(condition.fixedValue);
  } else if (condition.valueType === 'property') {
    valueLabel =
      condition.propertyReference?.name ||
      condition.propertyReference?.path ||
      condition.propertyReference?.schemaName ||
      'Property';
  } else if (condition.valueType === 'dynamic') {
    const parsedDynamic = parseDynamicDateExpression(condition.fixedValue);
    if (!parsedDynamic.isDynamic) {
      valueLabel = 'Today +/- X';
    } else if (parsedDynamic.kind === 'dayOfMonth') {
      valueLabel = `DOM ${parsedDynamic.calendar} ${parsedDynamic.minDay}-${parsedDynamic.maxDay}`;
    } else {
      {
        const unitLabel = parsedDynamic.unit === 'months' ? 'months' : 'days';
        valueLabel = `Today ${parsedDynamic.direction === 'minus' ? '-' : '+'} ${parsedDynamic.offset} ${unitLabel}`;
      }
    }
  }

  if (!needsValue) {
    return `[${propertyLabel}] ${operatorLabel}`;
  }

  const escapedValueLabel = String(valueLabel).replace(/'/g, "\\'");
  return `[${propertyLabel}] ${operatorLabel} '${escapedValueLabel}'`;
}

function buildGroupNode(
  group: ConditionGroup,
  options?: {
    isRoot?: boolean;
    ruleName?: string;
    validationState?: RuleGraphValidationState;
  }
): GraphNodeData {
  const isRoot = options?.isRoot === true;
  const rootTitle = options?.ruleName?.trim() || 'Business Rule';
  const validationState = options?.validationState ?? 'unknown';
  const nodeColor = validationState === 'valid' ? 'emerald' : validationState === 'invalid' ? 'red' : undefined;
  return {
    id: group.id,
    schemaId: isRoot ? RULE_ROOT_SCHEMA_ID : RULE_GROUP_SCHEMA_ID,
    nodeId: group.id,
    title: isRoot ? rootTitle : `Group (${group.logicalOperator.toUpperCase()})`,
    incomplete: group.conditions.length === 0 && group.groups.length === 0,
    payload: {
      entityType: [
        {
          id: isRoot ? 'BUSINESS_RULE' : 'RULE_GROUP',
          label: isRoot ? 'Business Rule' : 'Rule Group',
          icon: isRoot ? 'Workflow' : 'Group',
          color: nodeColor || (isRoot ? 'indigo' : 'violet'),
          shape: isRoot ? 'diamond' : 'round-rectangle',
        },
      ],
      logicalOperator: group.logicalOperator,
      conditionsCount: group.conditions.length,
      groupsCount: group.groups.length,
      validationState,
    },
  };
}

function buildConditionNode(
  condition: Condition,
  validationState: RuleGraphValidationState = 'unknown',
  options?: {
    formValue?: unknown;
    ruleValue?: unknown;
  }
): GraphNodeData {
  const needsValue = operatorRequiresValue(condition.operator);
  const hasFixedValue =
    condition.fixedValue !== null &&
    condition.fixedValue !== undefined &&
    !(typeof condition.fixedValue === 'string' && condition.fixedValue.trim() === '');
  const hasPropertyRef = Boolean(condition.propertyReference);
  const hasDynamicValue = parseDynamicDateExpression(condition.fixedValue).isDynamic;
  const hasRequiredValue = !needsValue
    ? true
    : condition.valueType === 'fixed'
      ? hasFixedValue
      : condition.valueType === 'property'
        ? hasPropertyRef
        : hasDynamicValue;
  return {
    id: condition.id,
    schemaId: RULE_CONDITION_SCHEMA_ID,
    nodeId: condition.id,
    title: summarizeCondition(condition),
    incomplete: !condition.property || !condition.operator || !hasRequiredValue,
    payload: {
      entityType: [
        {
          id: 'RULE_CONDITION',
          label: 'Rule Condition',
          icon: 'GitBranch',
          color: validationState === 'valid' ? 'emerald' : validationState === 'invalid' ? 'red' : 'cyan',
        },
      ],
      condition,
      validationState,
      formValue: options?.formValue,
      ruleValue: options?.ruleValue,
      isValid: validationState === 'valid',
    },
  };
}

function buildEdge(
  id: string,
  source: string,
  target: string,
  relationTypeId: string,
  sourceSchemaId: string,
  targetSchemaId: string,
): GraphEdgeData {
  return {
    id,
    source,
    target,
    sourceSchema: sourceSchemaId,
    sourceId: source,
    targetSchema: targetSchemaId,
    targetId: target,
    relationTypeId,
    optional: false,
  };
}

export function buildBusinessRuleGraph(
  rule: BusinessRule,
  validationMap?: BusinessRuleGraphValidationMap
): BusinessRuleGraphData {
  const nodes: GraphNodeData[] = [];
  const edges: GraphEdgeData[] = [];
  let edgeIndex = 0;

  const visitGroup = (
    group: ConditionGroup,
    parent?: { id: string; schemaId: string },
    options?: { isRoot?: boolean }
  ) => {
    const isRoot = options?.isRoot === true;
    const currentSchemaId = isRoot ? RULE_ROOT_SCHEMA_ID : RULE_GROUP_SCHEMA_ID;
    const groupValidation = validationMap?.groups?.[group.id];
    const groupValidationState: RuleGraphValidationState =
      groupValidation == null ? 'unknown' : groupValidation.isValid ? 'valid' : 'invalid';

    nodes.push(
      buildGroupNode(group, {
        isRoot,
        ruleName: rule.name,
        validationState: groupValidationState,
      })
    );

    if (parent) {
      edges.push(
        buildEdge(
          `edge-${edgeIndex++}`,
          parent.id,
          group.id,
          RELATION_NESTED,
          parent.schemaId,
          currentSchemaId,
        ),
      );
    }

    group.conditions.forEach((condition) => {
      const conditionValidation = validationMap?.conditions?.[condition.id];
      const conditionValidationState: RuleGraphValidationState =
        conditionValidation == null ? 'unknown' : conditionValidation.isValid ? 'valid' : 'invalid';
      nodes.push(
        buildConditionNode(condition, conditionValidationState, {
          formValue: conditionValidation?.formValue,
          ruleValue: conditionValidation?.ruleValue,
        })
      );
      edges.push(
        buildEdge(
          `edge-${edgeIndex++}`,
          group.id,
          condition.id,
          RELATION_CONTAINS,
          currentSchemaId,
          RULE_CONDITION_SCHEMA_ID,
        ),
      );
    });

    group.groups.forEach((nestedGroup) =>
      visitGroup(nestedGroup, { id: group.id, schemaId: currentSchemaId })
    );
  };

  visitGroup(rule.rootGroup, undefined, { isRoot: true });

  return {
    nodes,
    edges,
    layout: 'dagre-lr',
    nodeTypes: [
      { id: 'BUSINESS_RULE', label: 'Business Rule', color: 'indigo', icon: 'Workflow' },
      { id: 'RULE_GROUP', label: 'Rule Group', color: 'violet', icon: 'Group' },
      { id: 'RULE_CONDITION', label: 'Rule Condition', color: 'cyan', icon: 'GitBranch' },
    ],
    relationTypes: [
      { id: RELATION_CONTAINS, label: 'Contains', color: 'blue', icon: 'ArrowRight' },
      { id: RELATION_NESTED, label: 'Nested Group', color: 'amber', icon: 'Workflow' },
    ],
    schemas: [
      { id: RULE_ROOT_SCHEMA_ID, label: 'Business Rule', color: 'indigo', icon: 'Workflow' },
      { id: RULE_GROUP_SCHEMA_ID, label: 'Rule Group', color: 'violet', icon: 'Group' },
      { id: RULE_CONDITION_SCHEMA_ID, label: 'Rule Condition', color: 'cyan', icon: 'GitBranch' },
    ],
  };
}

