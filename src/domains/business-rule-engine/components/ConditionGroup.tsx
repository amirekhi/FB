'use client';

import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { ConditionGroup as ConditionGroupType, Condition } from '../types';
import type { LogicalOperator } from '../types';
import { ConditionForm } from './ConditionForm';
import { ConditionItem } from './ConditionItem';
import { createEmptyCondition, createEmptyGroup, validateCondition } from '../utils/rule-operations';
import { Button } from '@/components/ui/button';
import {
  Plus,
  Trash2,
  Copy,
  ChevronDown,
  ChevronRight,
  Save,
  ShieldCheck,
  CheckCircle,
  Loader2,
  RefreshCw,
  Upload,
  AlertTriangle,
  GripVertical,
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { ButtonMinimal } from '@/gradian-ui/form-builder/form-elements/components/ButtonMinimal';
import { toast } from '@/components/ui/sonner';
import { Badge } from '@/components/ui/badge';
import { Select } from '@/gradian-ui/form-builder/form-elements/components/Select';
import { ConfirmationMessage } from '@/gradian-ui/form-builder/form-elements/components/ConfirmationMessage';
import { useLanguageStore } from '@/stores/language.store';
import { TRANSLATION_KEYS } from '@/gradian-ui/shared/translations';
import { getDefaultLanguage, getT } from '@/gradian-ui/shared/utils/translation-utils';

interface RootGroupActions {
  onReset: () => void;
  onOpenImportJsonDialog: () => void;
  onTest: () => void;
  onSave: () => void;
  isSaving: boolean;
  isTesting: boolean;
  testResult?: 'success' | 'error' | null;
  hasValidationErrors: boolean;
}

interface ConditionGroupProps {
  group: ConditionGroupType;
  properties: any[];
  operators: any[];
  onUpdateGroup: (updates: Partial<ConditionGroupType>) => void;
  onAddCondition: () => string | null; // Returns the new condition ID
  onUpdateCondition: (conditionId: string, updates: Partial<Condition>) => void;
  onDeleteCondition: (conditionId: string) => void;
  onDuplicateCondition: (conditionId: string) => void;
  onAddNestedGroup: () => void;
  onDeleteGroup?: () => void;
  onDuplicateGroup?: (groupId: string) => void;
  errors?: any[];
  level?: number;
  isRoot?: boolean;
  rootGroupActions?: RootGroupActions;
  readOnly?: boolean;
  lockedSchemaId?: string;
  onMoveCondition?: (conditionId: string, targetGroupId: string, targetIndex: number) => boolean;
  onMoveGroup?: (groupId: string, targetGroupId: string, targetIndex: number) => boolean;
}

type DragPayload = {
  type: 'condition' | 'group';
  id: string;
};

export function ConditionGroup({
  group,
  properties,
  operators,
  onUpdateGroup,
  onAddCondition,
  onUpdateCondition,
  onDeleteCondition,
  onDuplicateCondition,
  onAddNestedGroup,
  onDeleteGroup,
  onDuplicateGroup,
  errors = [],
  level = 0,
  isRoot = false,
  rootGroupActions,
  readOnly = false,
  lockedSchemaId,
  onMoveCondition,
  onMoveGroup,
}: ConditionGroupProps) {
  const selectedLanguage = useLanguageStore((state) => state.language);
  const defaultLanguage = getDefaultLanguage();
  const cannotAddConditionToNonLeafTitle = getT(
    TRANSLATION_KEYS.BUSINESS_RULE_TOAST_CANNOT_ADD_CONDITION_NON_LEAF_TITLE,
    selectedLanguage,
    defaultLanguage
  );
  const cannotAddConditionToNonLeafDescription = getT(
    TRANSLATION_KEYS.BUSINESS_RULE_TOAST_CANNOT_ADD_CONDITION_NON_LEAF_DESCRIPTION,
    selectedLanguage,
    defaultLanguage
  );
  const cannotAddGroupWithConditionsTitle = getT(
    TRANSLATION_KEYS.BUSINESS_RULE_TOAST_CANNOT_ADD_GROUP_WITH_CONDITIONS_TITLE,
    selectedLanguage,
    defaultLanguage
  );
  const cannotAddGroupWithConditionsDescription = getT(
    TRANSLATION_KEYS.BUSINESS_RULE_TOAST_CANNOT_ADD_GROUP_WITH_CONDITIONS_DESCRIPTION,
    selectedLanguage,
    defaultLanguage
  );
  const deleteGroupConfirmTitle = getT(
    TRANSLATION_KEYS.BUSINESS_RULE_DELETE_GROUP_CONFIRM_TITLE,
    selectedLanguage,
    defaultLanguage
  );
  const deleteGroupConfirmSubtitle = getT(
    TRANSLATION_KEYS.BUSINESS_RULE_DELETE_GROUP_CONFIRM_SUBTITLE,
    selectedLanguage,
    defaultLanguage
  );
  const deleteGroupConfirmMessage = getT(
    TRANSLATION_KEYS.BUSINESS_RULE_DELETE_GROUP_CONFIRM_MESSAGE,
    selectedLanguage,
    defaultLanguage
  );
  const cancelLabel = getT(TRANSLATION_KEYS.BUTTON_CANCEL, selectedLanguage, defaultLanguage);
  const deleteGroupActionLabel = getT(
    TRANSLATION_KEYS.BUSINESS_RULE_DELETE_GROUP_ACTION_LABEL,
    selectedLanguage,
    defaultLanguage
  );
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [editingConditionId, setEditingConditionId] = useState<string | null>(null);
  const [isAdding, setIsAdding] = useState(false);
  const [isConfirmDeleteGroupOpen, setIsConfirmDeleteGroupOpen] = useState(false);
  const [hoveredConditionTargetId, setHoveredConditionTargetId] = useState<string | null>(null);
  const [hoveredGroupTargetId, setHoveredGroupTargetId] = useState<string | null>(null);
  const isAddingRef = useRef(false);
  const lastAddedTimeRef = useRef<number>(0);
  const previousConditionCountRef = useRef<number>(group.conditions.length);
  const dragPreviewRef = useRef<HTMLElement | null>(null);
  const editSnapshotsRef = useRef<Record<string, Condition>>({});

  const cloneConditionForSnapshot = (condition: Condition): Condition => {
    if (typeof structuredClone === 'function') {
      return structuredClone(condition);
    }
    return JSON.parse(JSON.stringify(condition)) as Condition;
  };

  // Clear editingConditionId if the condition no longer exists
  useEffect(() => {
    if (editingConditionId) {
      const conditionExists = group.conditions.some(c => c.id === editingConditionId);
      if (!conditionExists) {
        setEditingConditionId(null);
      }
    }
    // Update previous count
    previousConditionCountRef.current = group.conditions.length;
  }, [group.conditions, editingConditionId]);

  useEffect(() => {
    if (!editingConditionId) return;
    const current = group.conditions.find((c) => c.id === editingConditionId);
    if (!current) return;
    if (!editSnapshotsRef.current[editingConditionId]) {
      editSnapshotsRef.current[editingConditionId] = cloneConditionForSnapshot(current);
    }
  }, [editingConditionId, group.conditions]);

  // Handle adding condition - auto-enter edit mode
  const handleAddCondition = useCallback((e?: React.MouseEvent) => {
    // Prevent event propagation and default behavior
    if (e) {
      e.preventDefault();
      e.stopPropagation();
    }
    
    // Synchronous check - must happen before any async operations
    if (isAddingRef.current) {
      return;
    }
    
    // Set ref immediately to prevent any duplicate calls
    isAddingRef.current = true;
    const now = Date.now();
    lastAddedTimeRef.current = now;
    
    // Update state for UI feedback
    setIsAdding(true);
    
    try {
      const newConditionId = onAddCondition();
      if (newConditionId) {
        setEditingConditionId(newConditionId);
      }
    } finally {
      // Reset after a delay to prevent rapid clicks
      setTimeout(() => {
        isAddingRef.current = false;
        setIsAdding(false);
      }, 1500);
    }
  }, [onAddCondition]);

  const totalItems = group.conditions.length + group.groups.length;
  const indentClass = level > 0 ? `ms-${Math.min(level * 2, 6)}` : '';
  const nestedGroupBgClasses = [
    'bg-sky-50 dark:bg-sky-950/20',
    'bg-emerald-50 dark:bg-emerald-950/20',
    'bg-amber-50 dark:bg-amber-950/20',
    'bg-fuchsia-50 dark:bg-fuchsia-950/20',
  ];
  const nestedBgClass =
    level > 0 ? nestedGroupBgClasses[(level - 1) % nestedGroupBgClasses.length] : '';
  const hasIssuesInGroup = useMemo(
    () => errors.some((error) => error?.groupId === group.id),
    [errors, group.id]
  );

  const handleEditCondition = (conditionId: string) => {
    if (readOnly) return;
    setEditingConditionId(conditionId);
  };

  const handleSaveCondition = (conditionId: string) => {
    // Find the condition being saved
    const condition = group.conditions.find(c => c.id === conditionId);
    if (!condition) {
      return;
    }

    // Validate the condition
    const validationErrors = validateCondition(condition);
    
    // If there are validation errors, don't save (errors will be displayed in the form)
    if (validationErrors.length > 0) {
      const errorMessages = validationErrors.map(e => e.message).join(', ');
      toast.error('Please fix validation errors', {
        description: errorMessages,
      });
      return;
    }

    // Validation passed, exit edit mode
    delete editSnapshotsRef.current[conditionId];
    setEditingConditionId(null);
    toast.success('Condition saved');
  };

  const handleCancelConditionEdit = (conditionId: string) => {
    const snapshot = editSnapshotsRef.current[conditionId];
    if (snapshot) {
      onUpdateCondition(conditionId, snapshot);
      delete editSnapshotsRef.current[conditionId];
    }
    setEditingConditionId(null);
  };

  const handleConfirmDeleteGroup = () => {
    onDeleteGroup?.();
    setIsConfirmDeleteGroupOpen(false);
  };

  const parseDragPayload = (event: React.DragEvent): DragPayload | null => {
    const raw = event.dataTransfer.getData('application/x-business-rule-item');
    if (!raw) return null;
    try {
      const parsed = JSON.parse(raw) as DragPayload;
      if ((parsed.type === 'condition' || parsed.type === 'group') && typeof parsed.id === 'string') {
        return parsed;
      }
      return null;
    } catch {
      return null;
    }
  };

  const setDragPreviewFromElement = (event: React.DragEvent, sourceEl: HTMLElement | null) => {
    if (!sourceEl) return;
    const clone = sourceEl.cloneNode(true) as HTMLElement;
    clone.style.position = 'fixed';
    clone.style.top = '-9999px';
    clone.style.left = '-9999px';
    clone.style.width = `${sourceEl.getBoundingClientRect().width}px`;
    clone.style.pointerEvents = 'none';
    clone.style.opacity = '0.95';
    clone.style.transform = 'scale(0.98)';
    clone.style.boxShadow = '0 10px 30px rgba(0,0,0,0.22)';
    clone.style.zIndex = '9999';
    document.body.appendChild(clone);
    dragPreviewRef.current = clone;
    event.dataTransfer.setDragImage(clone, 24, 24);
  };

  const clearDragPreview = () => {
    if (!dragPreviewRef.current) return;
    dragPreviewRef.current.remove();
    dragPreviewRef.current = null;
  };

  return (
    <div className={`space-y-4 ${indentClass}`}>
      <Card
        className={`border-2 shadow-xs ${
          hasIssuesInGroup
            ? 'border-red-300 bg-red-50/60 dark:border-red-700 dark:bg-red-950/20'
            : isRoot
            ? 'bg-violet-50/60 dark:bg-violet-950/20 border-violet-300 dark:border-violet-700'
            : level > 0
              ? `${nestedBgClass} border-slate-300 dark:border-slate-600`
              : 'border-slate-300 dark:border-slate-700'
        }`}
      >
        <CardHeader className={`pb-3 ${isRoot ? 'bg-violet-100/60 dark:bg-violet-900/20 rounded-t-lg' : ''}`}>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex min-w-0 items-center gap-2">
              {!isRoot && !readOnly && onMoveGroup && (
                <button
                  type="button"
                  aria-label="Drag group"
                  className="inline-flex h-6 w-6 items-center justify-center rounded border border-slate-200 bg-white text-slate-500 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
                  draggable
                  onDragStart={(event) => {
                    const payload: DragPayload = { type: 'group', id: group.id };
                    event.dataTransfer.setData('application/x-business-rule-item', JSON.stringify(payload));
                    event.dataTransfer.setData('text/plain', `group:${group.id}`);
                    event.dataTransfer.effectAllowed = 'move';
                    const previewSource = (event.currentTarget as HTMLElement).closest('[data-dnd-group-card]') as HTMLElement | null;
                    setDragPreviewFromElement(event, previewSource);
                  }}
                  onDragEnd={() => {
                    clearDragPreview();
                    setHoveredGroupTargetId(null);
                    setHoveredConditionTargetId(null);
                  }}
                >
                  <GripVertical className="h-4 w-4" />
                </button>
              )}
              {totalItems > 0 && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setIsCollapsed(!isCollapsed)}
                  className="h-6 w-6 p-0"
                >
                  {isCollapsed ? (
                    <ChevronRight className="h-4 w-4" />
                  ) : (
                    <ChevronDown className="h-4 w-4" />
                  )}
                </Button>
              )}
              <CardTitle className="text-base truncate">
                {isRoot ? 'Root Group' : `Group (${group.logicalOperator.toUpperCase()})`}
              </CardTitle>
            </div>
            {isRoot && rootGroupActions ? (
              <div className="grid w-full grid-cols-1 gap-2 sm:w-auto sm:grid-cols-4">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={rootGroupActions.onReset}
                  className="w-full gap-2"
                >
                  <RefreshCw className="h-4 w-4" />
                  Reset
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={rootGroupActions.onOpenImportJsonDialog}
                  className="w-full gap-2"
                >
                  <Upload className="h-4 w-4" />
                  Import JSON
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={rootGroupActions.onTest}
                  disabled={rootGroupActions.isTesting || rootGroupActions.hasValidationErrors}
                  className="w-full gap-2"
                >
                  {rootGroupActions.isTesting ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : rootGroupActions.testResult === 'success' ? (
                    <CheckCircle className="h-4 w-4 text-green-600" />
                  ) : (
                    <ShieldCheck className="h-4 w-4" />
                  )}
                  {rootGroupActions.isTesting ? 'Validating...' : 'Validate'}
                </Button>
                <Button
                  size="sm"
                  onClick={rootGroupActions.onSave}
                  disabled={rootGroupActions.isSaving || rootGroupActions.hasValidationErrors}
                  className="w-full gap-2"
                >
                  <Save className="h-4 w-4" />
                  {rootGroupActions.isSaving ? 'Saving...' : 'Save Rule'}
                </Button>
              </div>
            ) : !isRoot && !readOnly && (onDeleteGroup || onDuplicateGroup) ? (
              <div className="flex items-center gap-1 self-end sm:self-auto">
                {onDuplicateGroup && (
                  <ButtonMinimal
                    icon={Copy}
                    title="Duplicate group"
                    color="gray"
                    size="sm"
                    onClick={() => onDuplicateGroup(group.id)}
                  />
                )}
                {onDeleteGroup && (
                  <ButtonMinimal
                    icon={Trash2}
                    title="Delete group"
                    color="red"
                    size="sm"
                    onClick={() => setIsConfirmDeleteGroupOpen(true)}
                  />
                )}
              </div>
            ) : null}
          </div>
        </CardHeader>
        {!isCollapsed && (
          <CardContent className="space-y-4">
            <div className="flex flex-row items-center gap-2">
              {totalItems > 0 && (
                <Badge variant="outline" className="order-1 shrink-0 text-[11px] font-medium">
                  {totalItems} {totalItems === 1 ? 'item' : 'items'}
                </Badge>
              )}
              <Select
                options={[
                  { id: 'and', value: 'and', label: 'AND' },
                  { id: 'or', value: 'or', label: 'OR' },
                  { id: 'not', value: 'not', label: 'NOT' },
                ]}
                allowClear={false}
                value={group.logicalOperator}
                onValueChange={(op) => onUpdateGroup({ logicalOperator: op as LogicalOperator })}
                placeholder="Operator"
                config={{ name: `group-operator-${group.id}`, label: '' }}
                size="sm"
                className="order-2 w-[120px] shrink-0"
                disabled={readOnly}
              />
            </div>

            {/* Conditions */}
            <div
              className={`space-y-3 rounded-xl border border-transparent p-1 transition-colors ${
                hoveredConditionTargetId === `${group.id}:conditions`
                  ? 'border-2 border-dashed border-violet-500 bg-violet-50/80 dark:border-violet-400 dark:bg-violet-900/30'
                  : ''
              }`}
              onDragOver={(event) => {
                if (readOnly || !onMoveCondition) return;
                event.preventDefault();
                const payload = parseDragPayload(event);
                if (!payload || payload.type !== 'condition') return;
                setHoveredConditionTargetId(`${group.id}:conditions`);
              }}
              onDrop={(event) => {
                if (readOnly || !onMoveCondition) return;
                event.preventDefault();
                event.stopPropagation();
                const payload = parseDragPayload(event);
                if (!payload || payload.type !== 'condition') return;
                onMoveCondition(payload.id, group.id, group.conditions.length);
                setHoveredConditionTargetId(null);
              }}
              onDragLeave={() => {
                if (hoveredConditionTargetId === `${group.id}:conditions`) {
                  setHoveredConditionTargetId(null);
                }
              }}
            >
              {group.conditions.map((condition) => {
                const conditionErrors = errors.filter(
                  (e) => e.conditionId === condition.id
                );
                const isEditing = editingConditionId === condition.id;
                const currentConditionIndex = group.conditions.findIndex((c) => c.id === condition.id);
                const previousConditionWithSchema = currentConditionIndex > 0
                  ? [...group.conditions]
                      .slice(0, currentConditionIndex)
                      .reverse()
                      .find((c) => Boolean(c.property?.schemaId))
                  : undefined;
                const defaultSchemaId =
                  lockedSchemaId ||
                  condition.property?.schemaId ||
                  previousConditionWithSchema?.property?.schemaId;

                return isEditing ? (
                  <ConditionForm
                    key={condition.id}
                    condition={condition}
                    properties={properties}
                    operators={operators}
                    onChange={(updates) => onUpdateCondition(condition.id, updates)}
                    onCancel={() => handleCancelConditionEdit(condition.id)}
                    onSave={() => handleSaveCondition(condition.id)}
                    errors={conditionErrors}
                    showDelete={true}
                    compact={true}
                    defaultSchemaId={defaultSchemaId}
                    lockedSchemaId={lockedSchemaId}
                  />
                ) : (
                  <div
                    key={condition.id}
                    className={`relative rounded-xl border border-transparent p-0.5 transition-colors ${
                      hoveredConditionTargetId === condition.id
                        ? 'border-2 border-dashed border-violet-500 bg-violet-50/80 dark:border-violet-400 dark:bg-violet-900/30'
                        : conditionErrors.length > 0
                          ? 'border-red-300 bg-red-50/50 dark:border-red-700 dark:bg-red-950/20'
                        : ''
                    }`}
                    data-dnd-condition-card
                    onDragOver={(event) => {
                      if (readOnly) return;
                      event.preventDefault();
                      const payload = parseDragPayload(event);
                      if (!payload || payload.type !== 'condition') return;
                      setHoveredConditionTargetId(condition.id);
                    }}
                    onDrop={(event) => {
                      if (readOnly || !onMoveCondition) return;
                      event.preventDefault();
                      event.stopPropagation();
                      const payload = parseDragPayload(event);
                      if (!payload || payload.type !== 'condition') return;
                      const targetIndex = group.conditions.findIndex((c) => c.id === condition.id);
                      if (targetIndex < 0) return;
                      onMoveCondition(payload.id, group.id, targetIndex);
                      setHoveredConditionTargetId(null);
                    }}
                    onDragLeave={() => {
                      if (hoveredConditionTargetId === condition.id) {
                        setHoveredConditionTargetId(null);
                      }
                    }}
                  >
                    <ConditionItem
                      condition={condition}
                      onEdit={readOnly ? undefined : () => handleEditCondition(condition.id)}
                      onDelete={readOnly ? undefined : () => onDeleteCondition(condition.id)}
                      onDuplicate={readOnly ? undefined : () => onDuplicateCondition(condition.id)}
                      showActions={!readOnly}
                      leadingContent={
                        !readOnly && onMoveCondition ? (
                          <button
                            type="button"
                            aria-label="Drag condition"
                            title="Drag condition"
                            className="inline-flex h-5 w-5 cursor-grab items-center justify-center rounded text-slate-400 hover:text-slate-600 active:cursor-grabbing dark:text-slate-500 dark:hover:text-slate-300"
                            draggable
                            onDragStart={(event) => {
                              const payload: DragPayload = { type: 'condition', id: condition.id };
                              event.dataTransfer.setData('application/x-business-rule-item', JSON.stringify(payload));
                              event.dataTransfer.setData('text/plain', `condition:${condition.id}`);
                              event.dataTransfer.effectAllowed = 'move';
                              const previewSource = (event.currentTarget as HTMLElement).closest('[data-dnd-condition-card]') as HTMLElement | null;
                              setDragPreviewFromElement(event, previewSource);
                            }}
                            onDragEnd={() => {
                              clearDragPreview();
                              setHoveredConditionTargetId(null);
                              setHoveredGroupTargetId(null);
                            }}
                          >
                            <GripVertical className="h-3.5 w-3.5" />
                          </button>
                        ) : null
                      }
                    />
                    {conditionErrors.length > 0 && (
                      <div className="mt-2 space-y-1">
                        {conditionErrors.map((e, i) => (
                          <div
                            key={i}
                            className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800 dark:border-red-900/80 dark:bg-red-950/30 dark:text-red-200"
                          >
                            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                            <span>{e.message}</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Nested Groups */}
            <div
              className={`space-y-3 rounded-xl border border-transparent p-1 transition-colors ${
                hoveredGroupTargetId === `${group.id}:groups`
                  ? 'border-2 border-dashed border-violet-500 bg-violet-50/80 dark:border-violet-400 dark:bg-violet-900/30'
                  : ''
              }`}
              onDragOver={(event) => {
                if (readOnly || !onMoveGroup) return;
                event.preventDefault();
                const payload = parseDragPayload(event);
                if (!payload || payload.type !== 'group') return;
                setHoveredGroupTargetId(`${group.id}:groups`);
              }}
              onDrop={(event) => {
                if (readOnly || !onMoveGroup) return;
                event.preventDefault();
                event.stopPropagation();
                const payload = parseDragPayload(event);
                if (!payload || payload.type !== 'group') return;
                onMoveGroup(payload.id, group.id, group.groups.length);
                setHoveredGroupTargetId(null);
              }}
              onDragLeave={() => {
                if (hoveredGroupTargetId === `${group.id}:groups`) {
                  setHoveredGroupTargetId(null);
                }
              }}
            >
            {group.groups.map((nestedGroup) => {
              const updatedNestedGroup = { ...nestedGroup };
              return (
                <div
                  key={nestedGroup.id}
                  data-dnd-group-card
                  className={`rounded-xl border border-transparent p-0.5 transition-colors ${
                    hoveredGroupTargetId === nestedGroup.id
                      ? 'border-2 border-dashed border-violet-500 bg-violet-50/80 dark:border-violet-400 dark:bg-violet-900/30'
                      : ''
                  }`}
                  onDragOver={(event) => {
                    if (readOnly) return;
                    event.preventDefault();
                    const payload = parseDragPayload(event);
                    if (!payload || payload.type !== 'group') return;
                    setHoveredGroupTargetId(nestedGroup.id);
                  }}
                  onDrop={(event) => {
                    if (readOnly || !onMoveGroup) return;
                    event.preventDefault();
                    event.stopPropagation();
                    const payload = parseDragPayload(event);
                    if (!payload || payload.type !== 'group') return;
                    const targetIndex = group.groups.findIndex((g) => g.id === nestedGroup.id);
                    if (targetIndex < 0) return;
                    onMoveGroup(payload.id, group.id, targetIndex);
                    setHoveredGroupTargetId(null);
                  }}
                  onDragLeave={() => {
                    if (hoveredGroupTargetId === nestedGroup.id) {
                      setHoveredGroupTargetId(null);
                    }
                  }}
                >
                  <ConditionGroup
                    group={updatedNestedGroup}
                    properties={properties}
                    operators={operators}
                    onUpdateGroup={(updates) => {
                      const updatedGroups = group.groups.map((g) =>
                        g.id === nestedGroup.id ? { ...g, ...updates } : g
                      );
                      onUpdateGroup({ groups: updatedGroups });
                    }}
                    onAddCondition={() => {
                      if (nestedGroup.groups.length > 0) {
                        toast.error(cannotAddConditionToNonLeafTitle, {
                          description: cannotAddConditionToNonLeafDescription,
                        });
                        return null;
                      }
                      const newCondition = createEmptyCondition();
                      const updatedGroups = group.groups.map((g) =>
                        g.id === nestedGroup.id
                          ? { ...g, conditions: [...g.conditions, newCondition] }
                          : g
                      );
                      onUpdateGroup({ groups: updatedGroups });
                      return newCondition.id;
                    }}
                    onUpdateCondition={(conditionId, updates) => {
                      const updatedGroups = group.groups.map((g) =>
                        g.id === nestedGroup.id
                          ? {
                              ...g,
                              conditions: g.conditions.map((c) =>
                                c.id === conditionId ? { ...c, ...updates } : c
                              ),
                            }
                          : g
                      );
                      onUpdateGroup({ groups: updatedGroups });
                    }}
                    onDeleteCondition={(conditionId) => {
                      const updatedGroups = group.groups.map((g) =>
                        g.id === nestedGroup.id
                          ? {
                              ...g,
                              conditions: g.conditions.filter((c) => c.id !== conditionId),
                            }
                          : g
                      );
                      onUpdateGroup({ groups: updatedGroups });
                    }}
                    onDuplicateCondition={onDuplicateCondition}
                    onAddNestedGroup={() => {
                      if (nestedGroup.conditions.length > 0) {
                        toast.error(cannotAddGroupWithConditionsTitle, {
                          description: cannotAddGroupWithConditionsDescription,
                        });
                        return;
                      }
                      const newGroup = createEmptyGroup('and');
                      const updatedGroups = group.groups.map((g) =>
                        g.id === nestedGroup.id ? { ...g, groups: [...g.groups, newGroup] } : g
                      );
                      onUpdateGroup({ groups: updatedGroups });
                    }}
                    onDeleteGroup={() => {
                      const updatedGroups = group.groups.filter((g) => g.id !== nestedGroup.id);
                      onUpdateGroup({ groups: updatedGroups });
                    }}
                    onDuplicateGroup={onDuplicateGroup}
                    onMoveCondition={onMoveCondition}
                    onMoveGroup={onMoveGroup}
                    errors={errors}
                    level={level + 1}
                    readOnly={readOnly}
                    lockedSchemaId={lockedSchemaId}
                  />
                </div>
              );
            })}
            </div>

            {/* Actions */}
            {!readOnly && (
              <div
                className={`grid grid-cols-1 gap-2 border-t border-slate-200 pt-1 dark:border-slate-800 ${isRoot ? 'sm:grid-cols-1' : 'sm:grid-cols-2'}`}
              >
                {!isRoot && (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={handleAddCondition}
                    disabled={isAdding}
                    className="w-full gap-2"
                  >
                    <Plus className="h-4 w-4" />
                    {isAdding ? 'Adding...' : 'Add Condition'}
                  </Button>
                )}
                <Button
                  variant="outline"
                  size="sm"
                  onClick={(e) => {
                    e.stopPropagation();
                    onAddNestedGroup();
                  }}
                  className="w-full gap-2"
                >
                  <Plus className="h-4 w-4" />
                  Add Group
                </Button>
              </div>
            )}
          </CardContent>
        )}
      </Card>
      {!isRoot && onDeleteGroup && (
        <ConfirmationMessage
          isOpen={isConfirmDeleteGroupOpen}
          onOpenChange={setIsConfirmDeleteGroupOpen}
          title={deleteGroupConfirmTitle}
          subtitle={deleteGroupConfirmSubtitle}
          message={deleteGroupConfirmMessage}
          variant="destructive"
          buttons={[
            {
              label: cancelLabel,
              variant: 'outline',
              action: () => setIsConfirmDeleteGroupOpen(false),
            },
            {
              label: deleteGroupActionLabel,
              variant: 'destructive',
              icon: 'Trash2',
              action: handleConfirmDeleteGroup,
            },
          ]}
        />
      )}
    </div>
  );
}

