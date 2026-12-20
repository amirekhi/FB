// Hook to manage business rule state

import { useState, useCallback, useRef, useEffect } from 'react';
import {
  BusinessRule,
  Condition,
  ConditionGroup,
  RuleValidationError,
} from '../types';
import {
  createEmptyCondition,
  createEmptyGroup,
  validateRule,
  findConditionById,
  findGroupById,
  removeCondition,
  removeGroup,
  cloneCondition,
  cloneGroup,
  generateRulePreview,
} from '../utils/rule-operations';

function appendConditionToGroup(
  group: ConditionGroup,
  groupId: string,
  condition: Condition,
): { group: ConditionGroup; added: boolean } {
  if (group.id === groupId) {
    // Leaf-only rule: groups with nested groups cannot accept direct conditions.
    if (group.groups.length > 0) {
      return { group, added: false };
    }
    const exists = group.conditions.some((c) => c.id === condition.id);
    if (exists) return { group, added: false };
    return {
      group: { ...group, conditions: [...group.conditions, condition] },
      added: true,
    };
  }

  let added = false;
  const nextGroups = group.groups.map((nested) => {
    const result = appendConditionToGroup(nested, groupId, condition);
    if (result.added) added = true;
    return result.group;
  });

  if (!added) return { group, added: false };
  return { group: { ...group, groups: nextGroups }, added: true };
}

function appendNestedGroup(
  group: ConditionGroup,
  parentGroupId: string,
  nestedGroup: ConditionGroup,
): { group: ConditionGroup; added: boolean } {
  if (group.id === parentGroupId) {
    // Leaf-only rule: groups with conditions cannot accept nested groups.
    if (group.conditions.length > 0) {
      return { group, added: false };
    }
    const exists = group.groups.some((g) => g.id === nestedGroup.id);
    if (exists) return { group, added: false };
    return {
      group: { ...group, groups: [...group.groups, nestedGroup] },
      added: true,
    };
  }

  let added = false;
  const nextGroups = group.groups.map((childGroup) => {
    const result = appendNestedGroup(childGroup, parentGroupId, nestedGroup);
    if (result.added) added = true;
    return result.group;
  });

  if (!added) return { group, added: false };
  return { group: { ...group, groups: nextGroups }, added: true };
}

export function useBusinessRule(initialRule?: BusinessRule) {
  const areValidationErrorsEqual = (
    prev: RuleValidationError[],
    next: RuleValidationError[]
  ): boolean => {
    if (prev.length !== next.length) return false;
    return prev.every((error, index) => {
      const nextError = next[index];
      return (
        error.field === nextError.field &&
        error.message === nextError.message &&
        error.conditionId === nextError.conditionId &&
        error.groupId === nextError.groupId
      );
    });
  };

  const createRootGroupWithDefaultChild = (): ConditionGroup => {
    const root = createEmptyGroup('and');
    root.groups = [createEmptyGroup('and')];
    return root;
  };

  const [rule, setRule] = useState<BusinessRule>(
    initialRule || {
      rootGroup: createRootGroupWithDefaultChild(),
    }
  );
  const [validationErrors, setValidationErrors] = useState<RuleValidationError[]>([]);
  const lastAddTimeRef = useRef<{ [groupId: string]: number }>({});
  const isAddingRef = useRef<{ [groupId: string]: boolean }>({});

  // Validate rule
  const validate = useCallback(() => {
    const errors = validateRule(rule);
    setValidationErrors(errors);
    return errors.length === 0;
  }, [rule]);

  useEffect(() => {
    if (validationErrors.length === 0) return;
    const nextErrors = validateRule(rule);
    if (!areValidationErrorsEqual(validationErrors, nextErrors)) {
      setValidationErrors(nextErrors);
    }
  }, [rule, validationErrors]);

  // Update rule
  const updateRule = useCallback((updates: Partial<BusinessRule>) => {
    setRule((prev) => ({ ...prev, ...updates }));
  }, []);

  // Update root group
  const updateRootGroup = useCallback((updates: Partial<ConditionGroup>) => {
    setRule((prev) => ({
      ...prev,
      rootGroup: { ...prev.rootGroup, ...updates },
    }));
  }, []);

  // Add condition to group
  const addCondition = useCallback((groupId: string, condition?: Condition) => {
    // Synchronous check - prevent duplicate calls immediately
    if (isAddingRef.current[groupId]) {
      return null;
    }
    
    // Set lock immediately
    isAddingRef.current[groupId] = true;
    const now = Date.now();
    const lastAddTime = lastAddTimeRef.current[groupId] || 0;
    
    // Also check timestamp as additional protection
    if (now - lastAddTime < 1500) {
      isAddingRef.current[groupId] = false;
      return null;
    }
    
    lastAddTimeRef.current[groupId] = now;

    const newCondition = condition || createEmptyCondition();
    const newConditionId: string | null = newCondition.id;
    setRule((prev) => {
      const result = appendConditionToGroup(prev.rootGroup, groupId, newCondition);
      if (!result.added) {
        return prev;
      }
      return {
        ...prev,
        rootGroup: result.group,
      };
    });
    
    // Release lock after state update
    setTimeout(() => {
      isAddingRef.current[groupId] = false;
    }, 1500);
    
    return newConditionId;
  }, []);

  // Update condition
  const updateCondition = useCallback(
    (conditionId: string, updates: Partial<Condition>) => {
      setRule((prev) => {
        const newRule = { ...prev };
        const result = findConditionById(newRule.rootGroup, conditionId);
        if (result) {
          Object.assign(result.condition, updates);
        }
        return newRule;
      });
    },
    []
  );

  // Remove condition
  const deleteCondition = useCallback((conditionId: string) => {
    setRule((prev) => {
      const newRule = { ...prev };
      removeCondition(newRule.rootGroup, conditionId);
      return newRule;
    });
  }, []);

  // Duplicate condition
  const duplicateCondition = useCallback((conditionId: string) => {
    setRule((prev) => {
      const newRule = { ...prev };
      const result = findConditionById(newRule.rootGroup, conditionId);
      if (result) {
        const cloned = cloneCondition(result.condition);
        result.group.conditions.push(cloned);
      }
      return newRule;
    });
  }, []);

  // Add nested group
  const addGroup = useCallback(
    (parentGroupId: string, logicalOperator: 'and' | 'or' = 'and') => {
      const newNestedGroup = createEmptyGroup(logicalOperator);
      setRule((prev) => {
        const result = appendNestedGroup(prev.rootGroup, parentGroupId, newNestedGroup);
        if (!result.added) {
          return prev;
        }
        return {
          ...prev,
          rootGroup: result.group,
        };
      });
    },
    []
  );

  // Update group
  const updateGroup = useCallback(
    (groupId: string, updates: Partial<ConditionGroup>) => {
      setRule((prev) => {
        const newRule = { ...prev };
        const group = findGroupById(newRule.rootGroup, groupId);
        if (group) {
          Object.assign(group, updates);
        }
        return newRule;
      });
    },
    []
  );

  // Remove group
  const deleteGroup = useCallback((groupId: string) => {
    setRule((prev) => {
      const newRule = { ...prev };
      // If removing root group, reset it
      if (newRule.rootGroup.id === groupId) {
        newRule.rootGroup = createEmptyGroup('and');
      } else {
        removeGroup(newRule.rootGroup, groupId);
      }
      return newRule;
    });
  }, []);

  // Duplicate group
  const duplicateGroup = useCallback((groupId: string) => {
    setRule((prev) => {
      const duplicateNestedGroup = (
        current: ConditionGroup
      ): { group: ConditionGroup; duplicated: boolean } => {
        let duplicated = false;
        const nextGroups: ConditionGroup[] = [];

        for (const child of current.groups) {
          nextGroups.push(child);

          if (child.id === groupId) {
            nextGroups.push(cloneGroup(child));
            duplicated = true;
            continue;
          }

          const nestedResult = duplicateNestedGroup(child);
          if (nestedResult.duplicated) {
            duplicated = true;
            nextGroups[nextGroups.length - 1] = nestedResult.group;
          }
        }

        if (!duplicated) {
          return { group: current, duplicated: false };
        }

        return {
          group: { ...current, groups: nextGroups },
          duplicated: true,
        };
      };

      const result = duplicateNestedGroup(prev.rootGroup);
      if (!result.duplicated) {
        return prev;
      }

      return {
        ...prev,
        rootGroup: result.group,
      };
    });
  }, []);

  // Get rule preview
  const getPreview = useCallback(() => {
    return generateRulePreview(rule.rootGroup);
  }, [rule]);

  // Reset rule
  const resetRule = useCallback(() => {
    setRule({
      rootGroup: createRootGroupWithDefaultChild(),
    });
    setValidationErrors([]);
  }, []);

  const replaceRule = useCallback((nextRule: BusinessRule) => {
    setRule(nextRule);
    setValidationErrors([]);
  }, []);

  return {
    rule,
    validationErrors,
    validate,
    updateRule,
    updateRootGroup,
    addCondition,
    updateCondition,
    deleteCondition,
    duplicateCondition,
    addGroup,
    updateGroup,
    deleteGroup,
    duplicateGroup,
    getPreview,
    resetRule,
    replaceRule,
  };
}

