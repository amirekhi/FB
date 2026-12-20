'use client';

import React, { useState, useCallback, useMemo } from 'react';
import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { GripVertical, X, Edit2, Check, X as XIcon } from 'lucide-react';
import { ButtonMinimal } from './ButtonMinimal';
import { ConfirmationMessage } from './ConfirmationMessage';
import { AddButtonFull } from './AddButtonFull';
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  DragEndEvent,
} from '@dnd-kit/core';
import {
  SortableContext,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
  arrayMove,
} from '@dnd-kit/sortable';
import { cn } from '@/lib/utils';
import { getLabelClasses } from '../utils/field-styles';
import { validateField } from '@/gradian-ui/shared/utils';
import { scrollInputIntoView } from '@/gradian-ui/shared/utils/dom-utils';
import { Checkbox } from '@/components/ui/checkbox';
import { FormContext } from '@/gradian-ui/schema-manager/context/FormContext';
import { useLanguageStore } from '@/stores/language.store';
import { getT, getDefaultLanguage, resolveDisplayLabel } from '@/gradian-ui/shared/utils/translation-utils';
import { TRANSLATION_KEYS } from '@/gradian-ui/shared/translations';
import { DND_POINTER_SENSOR_OPTIONS } from '@/gradian-ui/shared/utils/dnd-kit-sensors';
import { FONT_SIZE_FOR_TEXTS } from '@/gradian-ui/shared/configs/ui-config';
import {
  FORM_FIELD_EMPTY_WELL,
  FORM_FIELD_LIST_SHELL,
  FORM_NESTED_ITEM_CARD,
} from '@/gradian-ui/form-builder/utils/form-chrome-styles';

/** Characters that split pasted text into multiple list items (comma or semicolon). */
export const DEFAULT_LIST_PASTE_SEPARATORS = [',', ';'] as const;

/** UI-only row key. Not stored for `list` / `list-input` fields. */
export function listItemUiId(index: number, label: string): string {
  const safeSlug =
    String(label ?? '')
      .slice(0, 30)
      .replace(/\s+/g, '-')
      .replace(/[^a-zA-Z0-9-]/g, '') || `i${index}`;
  return `item-${index}-${safeSlug}`;
}

function escapeRegExpChar(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function splitPastedListText(text: string, separators: readonly string[]): string[] {
  if (!separators.length) {
    const t = text.trim();
    return t ? [t] : [];
  }
  const pattern = separators.map(escapeRegExpChar).join('|');
  return text
    .split(new RegExp(pattern, 'g'))
    .map((part) => part.trim())
    .filter((part) => part.length > 0);
}

function pastedTextContainsListSeparator(text: string, separators: readonly string[]): boolean {
  return separators.some((sep) => text.includes(sep));
}

export interface AnnotationItem {
  id: string;
  label: string;
}

/** Item with optional completion state (used when showCheckbox is true). */
export type ListInputItem = AnnotationItem & { completed?: boolean };

export function listInputItemsToLabels(items: ListInputItem[]): string[] {
  return items.map((item) => item.label ?? '');
}

/** Stable empty default — `value = []` would allocate a new array every render and loop setState. */
const EMPTY_LIST_ITEMS: ListInputItem[] = [];

export interface ListInputProps {
  /** List of items. Also accepts string[] (e.g. from API/form filler) which is normalized to ListInputItem[]. */
  value?: ListInputItem[] | string[];
  onChange: (items: ListInputItem[]) => void;
  placeholder?: string;
  addButtonText?: string;
  className?: string;
  /** Enable drag-and-drop reordering (default: true). Alias: allowReorder. */
  enableReordering?: boolean;
  /** Alias for enableReordering. When both provided, allowReorder takes precedence in config. */
  allowReorder?: boolean;
  /** When true, each item shows a checkbox and completed state (strikethrough). */
  showCheckbox?: boolean;
  /** When true, do not call onChange on every edit/drag/checkbox; only commit to parent when focus leaves the list (e.g. user clicks elsewhere or Update form). Matches behavior of other form fields that commit on blur/submit. */
  commitOnBlur?: boolean;
  /** Field name for form context; when set with commitOnBlur, this field is flushed into submission data on submit so value is included even if user never blurred the list. */
  name?: string;
  /** When provided with commitOnBlur + name, the value passed to the form on submit is transformForSubmit(currentValue) instead of raw list (e.g. checklist converts to ChecklistItemType[]). */
  transformForSubmit?: (items: ListInputItem[]) => unknown;
  disabled?: boolean; // Disable add button when loading (default: false)
  /** When true, no add, edit, remove, reorder, or checkbox toggles. */
  readOnly?: boolean;
  /** When pasting, split on these characters to create multiple list items (default: comma and semicolon). */
  pasteListSeparators?: readonly string[];
  label?: string; // Label to display above the list
  required?: boolean; // Whether the field is required
  error?: string; // Error message to display
  config?: any; // Config object containing validation rules
}

const SortableListItem: React.FC<{
  item: ListInputItem;
  onEdit: (id: string, label: string) => void;
  onDelete: (id: string) => void;
  isSortable: boolean;
  isDragSessionActive: boolean;
  /** When true, block edit/remove/reorder and checkbox (read-only or disabled). */
  interactionLocked: boolean;
  showCheckbox?: boolean;
  onCompletedChange?: (id: string, completed: boolean) => void;
  isEditingControlled?: boolean; // If provided, use controlled editing state
  onEnterPress?: (id: string, label: string) => void; // Callback when Enter is pressed
  onEditStateChange?: (id: string, isEditing: boolean) => void; // Callback when edit state changes
  inputRef?: React.RefObject<HTMLInputElement | null>; // Ref for focusing input
  onPasteSplit?: (id: string, items: string[]) => void; // Callback when separator-delimited values are pasted
  pasteListSeparators?: readonly string[];
  validationPattern?: RegExp | string; // Validation pattern for item labels
  /** Shown with pattern errors (e.g. from field.validation.validationDescription in agent JSON). */
  patternValidationDescription?: string;
  onCommitAndAddNew?: () => void; // Callback to commit current item and add a new one
}> = ({ 
  item,
  onEdit,
  onDelete,
  isSortable,
  isDragSessionActive,
  interactionLocked,
  showCheckbox,
  onCompletedChange,
  isEditingControlled,
  onEnterPress,
  onEditStateChange,
  inputRef,
  onPasteSplit,
  pasteListSeparators = DEFAULT_LIST_PASTE_SEPARATORS,
  validationPattern,
  patternValidationDescription,
  onCommitAndAddNew,
}) => {
  const language = useLanguageStore((s) => s.language) || getDefaultLanguage();
  const defaultLang = getDefaultLanguage();
  const saveTitle = getT(TRANSLATION_KEYS.BUTTON_SAVE, language, defaultLang);
  const cancelTitle = getT(TRANSLATION_KEYS.BUTTON_CANCEL, language, defaultLang);
  const editTitle = getT(TRANSLATION_KEYS.BUTTON_EDIT, language, defaultLang);
  const deleteTitle = getT(TRANSLATION_KEYS.BUTTON_DELETE, language, defaultLang);
  const deleteItemTitle = getT(TRANSLATION_KEYS.TITLE_DELETE_ITEM, language, defaultLang);

  const [internalIsEditing, setInternalIsEditing] = useState(false);
  const [editValue, setEditValue] = useState(item.label);
  const [itemError, setItemError] = useState<string | null>(null);
  const [showDeleteConfirmation, setShowDeleteConfirmation] = useState(false);
  const internalInputRef = React.useRef<HTMLInputElement>(null);
  const inputElementRef = inputRef || internalInputRef;
  const isDeletingRef = React.useRef(false);
  const originalValueRef = React.useRef<string>(''); // Store original value when editing starts
  
  // Validate edit value against pattern
  const validateItem = React.useCallback((value: string): boolean => {
    if (!validationPattern) return true;
    const validation = { pattern: validationPattern, validationDescription: patternValidationDescription };
    const result = validateField(value, validation);
    if (!result.isValid) {
      setItemError(result.error || 'Invalid format.');
    } else {
      setItemError(null);
    }
    return result.isValid;
  }, [validationPattern, patternValidationDescription]);
  
  // Use controlled editing state if provided, otherwise use internal state
  const isEditing = isEditingControlled !== undefined ? isEditingControlled : internalIsEditing;

  const displayModePatternError = React.useMemo(() => {
    if (isEditing || !validationPattern || !item.label?.trim()) {
      return null;
    }
    const result = validateField(item.label.trim(), {
      pattern: validationPattern,
      validationDescription: patternValidationDescription,
    });
    return result.isValid ? null : result.error ?? null;
  }, [isEditing, item.label, validationPattern, patternValidationDescription]);

  // Update edit value when item label changes
  React.useEffect(() => {
    if (!isEditing) {
      setEditValue(item.label);
    }
  }, [item.label, isEditing]);

  // Focus input when editing starts
  React.useEffect(() => {
    if (isEditing && inputElementRef.current) {
      // Small delay to ensure the input is rendered
      setTimeout(() => {
        if (inputElementRef.current) {
          inputElementRef.current.focus();
          // Scroll input into view when focused (especially important on mobile when keyboard opens)
          scrollInputIntoView(inputElementRef.current, { delay: 150 });
        }
      }, 0);
    }
  }, [isEditing, inputElementRef]);

  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: item.id, disabled: !isSortable || interactionLocked });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition: isDragSessionActive ? transition : undefined,
    opacity: isDragging ? 0.5 : 1,
  };

  const handleStartEdit = () => {
    if (interactionLocked) return;
    // Store the original value when editing starts to determine if item was committed
    originalValueRef.current = item.label;
    setEditValue(item.label);
    if (onEditStateChange) {
      onEditStateChange(item.id, true);
    } else {
      setInternalIsEditing(true);
    }
  };

  const handleSaveEdit = () => {
    const trimmedValue = editValue.trim();
    if (trimmedValue) {
      // Validate before saving
      if (validateItem(trimmedValue)) {
        onEdit(item.id, trimmedValue);
        setItemError(null);
        if (onEditStateChange) {
          onEditStateChange(item.id, false);
        } else {
          setInternalIsEditing(false);
        }
      }
    }
  };

  const handleCancelEdit = () => {
    const hasNoValue = !item.label || item.label.trim() === '';
    if (hasNoValue) {
      onDelete(item.id);
      return;
    }
    setEditValue(item.label);
    if (onEditStateChange) {
      onEditStateChange(item.id, false);
    } else {
      setInternalIsEditing(false);
    }
  };

  const handlePaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    const pastedText = e.clipboardData.getData('text');
    const seps = [...pasteListSeparators];

    if (pastedTextContainsListSeparator(pastedText, seps)) {
      e.preventDefault();
      const items = splitPastedListText(pastedText, seps);

      if (items.length > 1 && onPasteSplit) {
        onPasteSplit(item.id, items);
      } else if (items.length === 1) {
        if (validateItem(items[0])) {
          setEditValue(items[0]);
        } else {
          setEditValue(items[0]);
        }
      } else {
        setEditValue(pastedText);
      }
    } else {
      const trimmedPasted = pastedText.trim();
      if (trimmedPasted && validationPattern) {
        validateItem(trimmedPasted);
      }
    }
  };
  
  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const newValue = e.target.value;
    setEditValue(newValue);
    // Validate on change if pattern exists
    if (validationPattern && newValue.trim()) {
      validateItem(newValue.trim());
    } else {
      setItemError(null);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
      // Ctrl+Enter (or Cmd+Enter on Mac): Commit current item and add new one
      e.preventDefault();
      e.stopPropagation();
      const trimmedValue = editValue.trim();
      if (trimmedValue) {
        // Validate before saving
        if (validateItem(trimmedValue)) {
          onEdit(item.id, trimmedValue);
          setItemError(null);
          // Close edit mode for current item
          if (onEditStateChange) {
            onEditStateChange(item.id, false);
          } else {
            setInternalIsEditing(false);
          }
          // Trigger add new item callback
          if (onCommitAndAddNew) {
            onCommitAndAddNew();
          }
        }
      }
    } else if (e.key === 'Enter') {
      e.preventDefault();
      e.stopPropagation();
      // Just save and submit the current item (don't add new item)
      const trimmedValue = editValue.trim();
      if (trimmedValue) {
        // Validate before saving
        if (validateItem(trimmedValue)) {
          onEdit(item.id, trimmedValue);
          setItemError(null);
          // Always switch to view mode for current item
          if (onEditStateChange) {
            onEditStateChange(item.id, false);
          } else {
            setInternalIsEditing(false);
          }
        }
      }
      // Don't call onEnterPress - just check/submit the current item
    } else if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      // If item was never committed (original value was empty), delete it without confirmation
      // Otherwise, revert to the original committed value
      const originalValue = originalValueRef.current;
      if (!originalValue || originalValue.trim() === '') {
        // Item was never committed, delete it without confirmation
        onDelete(item.id);
      } else {
        // Item was committed before, revert to original value
        handleCancelEdit();
      }
    }
  };
  
  const handleDelete = (e: React.MouseEvent) => {
    if (interactionLocked) return;
    e.preventDefault();
    e.stopPropagation();
    
    // Check if item has no value (empty or just whitespace)
    const hasNoValue = !item.label || item.label.trim() === '';
    
    // If item has no value, delete without confirmation (even in edit mode)
    if (hasNoValue) {
      onDelete(item.id);
      return;
    }
    
    // If item has value, show confirmation dialog
    setShowDeleteConfirmation(true);
  };
  
  const handleConfirmDelete = () => {
    setShowDeleteConfirmation(false);
    onDelete(item.id);
    isDeletingRef.current = false;
  };
  
  const handleCancelDelete = () => {
    setShowDeleteConfirmation(false);
    isDeletingRef.current = false;
  };

  return (
    <>
      <ConfirmationMessage
        isOpen={showDeleteConfirmation}
        onOpenChange={setShowDeleteConfirmation}
        title={deleteItemTitle}
        message={[{ en: `Are you sure you want to delete "${item.label}"? This action cannot be undone.` }, { fa: `آیا مطمئن هستید که می‌خواهید "${item.label}" را حذف کنید؟ این عمل قابل بازگشت نیست.` }, { ar: `هل أنت متأكد أنك تريد حذف "${item.label}"؟ لا يمكن التراجع عن هذا الإجراء.` }, { es: `¿Está seguro de que desea eliminar "${item.label}"? Esta acción no se puede deshacer.` }, { fr: `Voulez-vous vraiment supprimer « ${item.label} » ? Cette action est irréversible.` }, { de: `Möchten Sie "${item.label}" wirklich löschen? Diese Aktion kann nicht rückgängig gemacht werden.` }, { it: `Sei sicuro di voler eliminare "${item.label}"? Questa azione non può essere annullata.` }, { ru: `Вы уверены, что хотите удалить «${item.label}»? Это действие нельзя отменить.` }]}
        variant="destructive"
        size="sm"
        buttons={[
          {
            label: cancelTitle,
            variant: 'outline',
            action: handleCancelDelete,
          },
          {
            label: deleteTitle,
            variant: 'destructive',
            action: handleConfirmDelete,
            icon: 'Trash2',
          },
        ]}
      />
      <div ref={setNodeRef} style={style} className="relative group">
        <div
          className={cn(
            FORM_NESTED_ITEM_CARD,
            'w-full transition-[border-color,background-color] duration-200',
            isDragging
              ? 'relative z-10 border-violet-300/50 ring-1 ring-violet-300/40 dark:border-violet-400/30 dark:ring-violet-400/25'
              : 'hover:border-slate-300/90 dark:hover:border-white/[0.12]'
          )}
        >
          <div className="px-3 py-2.5">
            <div className="flex items-center gap-3">
            {isSortable && !interactionLocked && (
              <button
                type="button"
                {...attributes}
                {...listeners}
                className="touch-none cursor-grab active:cursor-grabbing text-slate-400 hover:text-slate-600 hover:bg-slate-200/60 rounded-lg p-1.5 transition-colors shrink-0 dark:text-slate-500 dark:hover:text-slate-300 dark:hover:bg-slate-700/60"
                aria-label="Drag to reorder"
              >
                <GripVertical className="h-4 w-4" />
              </button>
            )}
            {showCheckbox && onCompletedChange && (
              <Checkbox
                checked={item.completed === true}
                onCheckedChange={(checked) => onCompletedChange(item.id, checked === true)}
                className="shrink-0"
                aria-label={item.completed ? 'Mark incomplete' : 'Mark complete'}
                disabled={interactionLocked}
              />
            )}
            <div className={cn('flex-1 min-w-0', item.completed && showCheckbox && 'line-through text-slate-500 dark:text-slate-400')} dir="auto">
              {isEditing && !interactionLocked ? (
                <>
                  <input
                    ref={inputElementRef}
                    type="text"
                    value={editValue}
                    onChange={handleInputChange}
                    onPaste={handlePaste}
                    onFocus={(e) => {
                      // Scroll input into view when focused (especially important on mobile when keyboard opens)
                      scrollInputIntoView(e.currentTarget, { delay: 100 });
                    }}
                    onBlur={(e) => {
                      // Don't save on blur if we're deleting or clicking a button
                      if (isDeletingRef.current) {
                        isDeletingRef.current = false; // Reset the flag
                        return;
                      }
                      const relatedTarget = e.relatedTarget as HTMLElement;
                      // Only suppress auto-save when focus moves to this item's own controls.
                      const movedToItemControls = Boolean(
                        relatedTarget?.closest('[data-list-item-controls="true"]')
                      );
                      if (!movedToItemControls) {
                        handleSaveEdit();
                      }
                    }}
                    onKeyDown={handleKeyDown}
                    className={cn(
                      'w-full rounded-xl border bg-white px-3 py-2 shadow-none focus:outline-none focus:ring-2 focus:ring-violet-500/20 focus:border-violet-300/60 dark:bg-[#111113] dark:text-slate-100 dark:focus:ring-violet-400/20',
                      FONT_SIZE_FOR_TEXTS,
                      itemError
                        ? 'border-red-400 focus:ring-red-500/25 dark:border-red-500'
                        : 'border-slate-200/80 dark:border-white/10'
                    )}
                    dir="auto"
                  />
                  {itemError && (
                    <p className="mt-1.5 text-xs text-red-600 dark:text-red-400">{itemError}</p>
                  )}
                </>
              ) : (
                <div className="min-w-0">
                  <span
                    className={cn(
                      FONT_SIZE_FOR_TEXTS,
                      'text-slate-800 dark:text-slate-200 py-0.5 rounded transition-colors',
                      interactionLocked
                        ? 'cursor-default'
                        : 'cursor-text hover:bg-slate-200/50 dark:hover:bg-slate-700/50'
                    )}
                    onClick={interactionLocked ? undefined : handleStartEdit}
                  >
                    {item.label}
                  </span>
                  {displayModePatternError ? (
                    <p className="mt-1.5 text-xs text-red-600 dark:text-red-400">{displayModePatternError}</p>
                  ) : null}
                </div>
              )}
            </div>
            <div
              data-list-item-controls="true"
              className="flex items-center gap-0.5 shrink-0 opacity-80 group-hover:opacity-100 transition-opacity"
            >
              {!interactionLocked && isEditing ? (
                <>
                  <ButtonMinimal
                    icon={Check}
                    title={saveTitle}
                    color="green"
                    size="sm"
                    type="button"
                    onClick={handleSaveEdit}
                  />
                  <ButtonMinimal
                    icon={XIcon}
                    title={cancelTitle}
                    color="red"
                    size="sm"
                    type="button"
                    onClick={handleCancelEdit}
                  />
                </>
              ) : !interactionLocked ? (
                <>
                  <ButtonMinimal
                    icon={Edit2}
                    title={editTitle}
                    color="blue"
                    size="sm"
                    type="button"
                    onClick={handleStartEdit}
                  />
                  <ButtonMinimal
                    icon={X}
                    title={deleteTitle}
                    color="red"
                    size="sm"
                    type="button"
                    onMouseDown={(e) => {
                      // Set flag before blur fires
                      isDeletingRef.current = true;
                    }}
                    onClick={handleDelete}
                  />
                </>
              ) : null}
            </div>
            </div>
          </div>
        </div>
      </div>
    </>
  );
};

/**
 * ListInput - Component for managing a list of items with drag-and-drop reordering
 * Supports inline editing, deletion, and adding new items
 * Output format: [{id, label}]
 */
export const ListInput: React.FC<ListInputProps> = ({
  value = EMPTY_LIST_ITEMS,
  onChange,
  placeholder,
  addButtonText = 'Add Annotation',
  className,
  enableReordering = true,
  allowReorder,
  showCheckbox = false,
  commitOnBlur = false,
  name: fieldName,
  transformForSubmit,
  disabled = false,
  readOnly = false,
  pasteListSeparators = DEFAULT_LIST_PASTE_SEPARATORS,
  label,
  required = false,
  error,
  config,
}) => {
  const formContext = React.useContext(FormContext);
  const language = useLanguageStore((s) => s.language) || getDefaultLanguage();
  const defaultLang = getDefaultLanguage();
  const resolvedPlaceholder = placeholder ?? getT(TRANSLATION_KEYS.PLACEHOLDER_ENTER_ANNOTATION, language, defaultLang);
  const emptyClickToAddOne = getT(TRANSLATION_KEYS.EMPTY_CLICK_BUTTON_TO_ADD_ONE, language, defaultLang);
  // allowReorder takes precedence when provided (e.g. from config); otherwise use enableReordering
  const reorderingEnabled = allowReorder !== undefined ? allowReorder : enableReordering;
  // Extract validation pattern from config
  const validationPattern = config?.validation?.pattern;
  const patternValidationDescription = config?.validation?.validationDescription as string | undefined;
  const isLocked = disabled || readOnly;
  const [editingItemId, setEditingItemId] = useState<string | null>(null);

  React.useEffect(() => {
    if (isLocked) setEditingItemId(null);
  }, [isLocked]);
  const inputRefs = React.useRef<Map<string, React.RefObject<HTMLInputElement | null>>>(new Map());
  const [itemRefsMap, setItemRefsMap] = useState<Map<string, React.RefObject<HTMLInputElement | null>>>(new Map());

  // Normalize value: accept string[] from API/form filler and convert to ListInputItem[]
  const normalizedValue = React.useMemo((): ListInputItem[] => {
    if (!Array.isArray(value) || value.length === 0) return EMPTY_LIST_ITEMS;
    return value.map((item, index) => {
      if (item && typeof item === 'object' && ('label' in item || 'id' in item)) {
        const raw = item as ListInputItem;
        const label = resolveDisplayLabel(raw.label, language, defaultLang);
        const id = String(raw.id ?? '').trim() || listItemUiId(index, label);
        return {
          ...raw,
          id,
          label,
        };
      }
      const label =
        typeof item === 'string' ? item : resolveDisplayLabel(item, language, defaultLang);
      return {
        id: listItemUiId(index, label),
        label,
        ...(showCheckbox ? { completed: false } : {}),
      };
    });
  }, [value, showCheckbox, language, defaultLang]);

  const valueRef = React.useRef<ListInputItem[]>(normalizedValue);
  const containerRef = React.useRef<HTMLDivElement>(null);
  const previousDirtyRef = React.useRef<boolean | undefined>(formContext?.state?.dirty);
  /** Latest prop-driven list; used after `form-reset` so we read post-RESET values (event fires mid-dispatch before this render). */
  const normalizedValueRef = React.useRef<ListInputItem[]>(normalizedValue);

  // When commitOnBlur: use local state and only flush values on submit (deferred).
  // Still mark the form dirty so Update/Save enables without waiting for progress/other fields.
  const [localValue, setLocalValue] = useState<ListInputItem[]>(normalizedValue);
  const displayValue = commitOnBlur ? localValue : normalizedValue;
  const lastSyncedJsonRef = React.useRef<string>(JSON.stringify(normalizedValue));
  const markFormDirtyFromLocalEdit = useCallback(() => {
    if (!commitOnBlur) return;
    formContext?.markDirty?.();
  }, [commitOnBlur, formContext]);
  const applyListChange = useCallback(
    (next: ListInputItem[]) => {
      if (commitOnBlur) {
        setLocalValue(next);
        markFormDirtyFromLocalEdit();
      } else {
        onChange(next);
      }
    },
    [commitOnBlur, markFormDirtyFromLocalEdit, onChange],
  );

  React.useEffect(() => {
    normalizedValueRef.current = normalizedValue;
  }, [normalizedValue]);

  // Sync from prop only when value content actually changed (e.g. form reset), so we don't overwrite local edits on parent re-renders
  React.useEffect(() => {
    if (!commitOnBlur) return;
    const nextJson = JSON.stringify(normalizedValue);
    if (nextJson !== lastSyncedJsonRef.current) {
      lastSyncedJsonRef.current = nextJson;
      setLocalValue(normalizedValue);
    }
  }, [commitOnBlur, normalizedValue]);

  // Force local list state to follow source value when form is reset.
  // This clears stale in-memory edits (commitOnBlur) even if parent value shape
  // ends up matching previous serialized value (e.g., [] -> []).
  React.useEffect(() => {
    if (!commitOnBlur) return;
    const currentDirty = formContext?.state?.dirty;
    const didReset = previousDirtyRef.current === true && currentDirty === false;
    previousDirtyRef.current = currentDirty;
    if (!didReset) return;

    const nextJson = JSON.stringify(normalizedValue);
    lastSyncedJsonRef.current = nextJson;
    setLocalValue(normalizedValue);
  }, [commitOnBlur, formContext?.state?.dirty, normalizedValue]);

  // Checklist / commitOnBlur: edits often never reach parent `values`, so dirty may stay false and JSON sync never runs.
  // FormLifecycleManager dispatches `form-reset` on RESET; re-sync after commit so normalizedValueRef is current.
  React.useEffect(() => {
    if (typeof window === 'undefined') return;
    const schemaId = formContext?.schema?.id;
    const handleFormReset = (event: Event) => {
      const detail = (event as CustomEvent<{ schemaId?: string }>).detail;
      if (schemaId && detail?.schemaId && detail.schemaId !== schemaId) return;
      const apply = () => {
        setEditingItemId(null);
        if (!commitOnBlur) return;
        const next = normalizedValueRef.current;
        lastSyncedJsonRef.current = JSON.stringify(next);
        setLocalValue(next);
      };
      requestAnimationFrame(() => {
        requestAnimationFrame(apply);
      });
    };
    window.addEventListener('form-reset', handleFormReset as EventListener);
    return () => window.removeEventListener('form-reset', handleFormReset as EventListener);
  }, [commitOnBlur, formContext?.schema?.id]);

  // Keep ref in sync with display value for commitOnBlur (so focusout has latest)
  React.useEffect(() => {
    valueRef.current = displayValue;
  }, [displayValue]);
  
  // When commitOnBlur: do NOT flush to parent on focusout. Value is only committed on form submit via
  // registerDeferredField. This prevents reorder (in any direction) or other in-list edits from triggering save.
  // (Focusout flush was unreliable: multiple focusouts or timing could still call onChange and save.)

  // Register with form so this field's value is merged into submission data on submit (when user clicks Update form without blurring the list)
  React.useEffect(() => {
    if (!commitOnBlur || !fieldName || !formContext?.registerDeferredField) return;
    formContext.registerDeferredField(fieldName, () =>
      transformForSubmit ? transformForSubmit(valueRef.current) : valueRef.current
    );
    return () => formContext.unregisterDeferredField?.(fieldName);
  }, [commitOnBlur, fieldName, formContext, transformForSubmit]);

  // Stable id key so parent re-renders with a new array of the same items do not remount refs.
  const itemIdsKey = useMemo(
    () => displayValue.map((item) => item.id).join('\0'),
    [displayValue],
  );
  const displayValueRef = React.useRef(displayValue);
  React.useEffect(() => {
    displayValueRef.current = displayValue;
  }, [displayValue]);

  // Set up refs for all current items using useEffect to avoid accessing refs during render
  React.useEffect(() => {
    const items = displayValueRef.current;
    const refsMap = new Map<string, React.RefObject<HTMLInputElement | null>>();
    items.forEach((item) => {
      if (!inputRefs.current.has(item.id)) {
        inputRefs.current.set(item.id, React.createRef<HTMLInputElement>());
      }
      refsMap.set(item.id, inputRefs.current.get(item.id)!);
    });
    setItemRefsMap((prev) => {
      if (prev.size === refsMap.size) {
        let same = true;
        for (const [id, ref] of refsMap) {
          if (prev.get(id) !== ref) {
            same = false;
            break;
          }
        }
        if (same) return prev;
      }
      return refsMap;
    });

    const currentIds = new Set(items.map((item) => item.id));
    for (const [id] of inputRefs.current) {
      if (!currentIds.has(id)) {
        inputRefs.current.delete(id);
      }
    }
  }, [itemIdsKey]);

  const sensors = useSensors(
    useSensor(PointerSensor, DND_POINTER_SENSOR_OPTIONS),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  );

  const [isDraggingList, setIsDraggingList] = useState(false);

  const handleDragStart = useCallback(() => {
    setIsDraggingList(true);
  }, []);

  const handleDragCancel = useCallback(() => {
    setIsDraggingList(false);
  }, []);

  const handleDragEnd = useCallback(
    (event: DragEndEvent) => {
      setIsDraggingList(false);
      if (isLocked) return;
      const { active, over } = event;
      if (!over || active.id === over.id) return;

      const current = commitOnBlur ? valueRef.current : displayValue;
      const oldIndex = current.findIndex((item) => item.id === active.id);
      const newIndex = current.findIndex((item) => item.id === over.id);

      if (oldIndex !== -1 && newIndex !== -1) {
        applyListChange(arrayMove([...current], oldIndex, newIndex));
      }
    },
    [displayValue, commitOnBlur, applyListChange, isLocked]
  );

  const handleAddItem = useCallback((e?: React.MouseEvent<HTMLButtonElement>) => {
    if (isLocked) return;
    // Prevent form submission if button is inside a form
    if (e) {
      e.preventDefault();
      e.stopPropagation();
    }
    
    const current = commitOnBlur ? valueRef.current : displayValue;
    // Check if there's an empty item - prevent adding new one
    const hasEmptyItem = current.some(item => !item.label || item.label.trim() === '');
    if (hasEmptyItem) {
      return;
    }
    
    const newId = listItemUiId(current.length, '');
    const newItem: ListInputItem = {
      id: newId,
      label: '',
      ...(showCheckbox ? { completed: false } : {}),
    };
    applyListChange([...current, newItem]);
    // Automatically open new item in edit mode
    setEditingItemId(newId);
    // Focus the new item's input after it's rendered
    setTimeout(() => {
      const newItemRef = inputRefs.current.get(newId);
      if (newItemRef?.current) {
        newItemRef.current.focus();
        // Scroll input into view when focused (especially important on mobile when keyboard opens)
        scrollInputIntoView(newItemRef.current, { delay: 150 });
      }
    }, 0);
  }, [displayValue, commitOnBlur, applyListChange, showCheckbox, isLocked]);

  const handleCommitAndAddNew = useCallback(() => {
    if (isLocked) return;
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        const currentValue = valueRef.current;
        const newId = listItemUiId(currentValue.length, '');
        const newItem: ListInputItem = {
          id: newId,
          label: '',
          ...(showCheckbox ? { completed: false } : {}),
        };
        applyListChange([...currentValue, newItem]);
        setEditingItemId(newId);
        setTimeout(() => {
          const newItemRef = inputRefs.current.get(newId);
          if (newItemRef?.current) {
            newItemRef.current.focus();
            scrollInputIntoView(newItemRef.current, { delay: 150 });
          }
        }, 0);
      });
    });
  }, [applyListChange, showCheckbox, isLocked]);

  const handleEditItem = useCallback(
    (id: string, label: string) => {
      const current = commitOnBlur ? valueRef.current : displayValue;
      applyListChange(
        current.map((item) => (item.id === id ? { ...item, label } : item)),
      );
      if (editingItemId === id) {
        setEditingItemId(null);
      }
    },
    [displayValue, commitOnBlur, applyListChange, editingItemId]
  );

  const handleCompletedChange = useCallback(
    (id: string, completed: boolean) => {
      const current = commitOnBlur ? valueRef.current : displayValue;
      applyListChange(
        current.map((item) => (item.id === id ? { ...item, completed } : item)),
      );
    },
    [displayValue, commitOnBlur, applyListChange]
  );

  const handleEditStateChange = useCallback((id: string, isEditing: boolean) => {
    if (isEditing) {
      setEditingItemId(id);
    } else {
      setEditingItemId(null);
    }
  }, []);

  const handleDeleteItem = useCallback(
    (id: string) => {
      const current = commitOnBlur ? valueRef.current : displayValue;
      applyListChange(current.filter((item) => item.id !== id));
      if (editingItemId === id) {
        setEditingItemId(null);
      }
    },
    [displayValue, commitOnBlur, applyListChange, editingItemId]
  );

  const handlePasteSplit = useCallback(
    (id: string, items: string[]) => {
      const current = commitOnBlur ? valueRef.current : displayValue;
      const currentIndex = current.findIndex((item) => item.id === id);
      if (currentIndex === -1) return;

      const validation = config?.validation;
      const validItems = items.filter((item) => {
        const trimmed = item.trim();
        if (!trimmed) return false;
        if (validation?.pattern) {
          const result = validateField(trimmed, { pattern: validation.pattern });
          return result.isValid;
        }
        return true;
      });

      if (validItems.length === 0) return;

      const updatedItems = current.map((item) =>
        item.id === id ? { ...item, label: validItems[0] } : item
      );
      const newItems = validItems.slice(1).map((label) => ({
        label: label.trim(),
        ...(showCheckbox ? { completed: false } : {}),
      }));
      const finalItems = [
        ...updatedItems.slice(0, currentIndex + 1),
        ...newItems,
        ...updatedItems.slice(currentIndex + 1),
      ].map((item, index) => ({
        ...item,
        id: listItemUiId(index, item.label),
      }));

      applyListChange(finalItems);

      if (newItems.length > 0) {
        const lastNewItemId = finalItems[currentIndex + newItems.length].id;
        setEditingItemId(lastNewItemId);
        setTimeout(() => {
          const newItemRef = inputRefs.current.get(lastNewItemId);
          if (newItemRef?.current) {
            newItemRef.current.focus();
            scrollInputIntoView(newItemRef.current, { delay: 150 });
          }
        }, 0);
      } else {
        setEditingItemId(null);
      }
    },
    [displayValue, commitOnBlur, applyListChange, config, showCheckbox]
  );

  const itemIds = useMemo(() => displayValue.map((item) => item.id), [displayValue]);
  
  // Check if there's an empty item to disable add button
  const hasEmptyItem = displayValue.some(item => !item.label || item.label.trim() === '');

  const listContent = (
    <div className="space-y-1.5">
      {displayValue.map((item) => (
        <SortableListItem
          key={item.id}
          item={item}
          onEdit={handleEditItem}
          onDelete={handleDeleteItem}
          isSortable={reorderingEnabled && displayValue.length > 1 && !isLocked}
          isDragSessionActive={isDraggingList}
          interactionLocked={isLocked}
          showCheckbox={showCheckbox}
          onCompletedChange={showCheckbox ? handleCompletedChange : undefined}
          isEditingControlled={editingItemId === item.id}
          onEditStateChange={handleEditStateChange}
          inputRef={itemRefsMap.get(item.id)}
          onPasteSplit={handlePasteSplit}
          pasteListSeparators={pasteListSeparators}
          validationPattern={validationPattern}
          patternValidationDescription={patternValidationDescription}
          onCommitAndAddNew={handleCommitAndAddNew}
        />
      ))}
    </div>
  );

  return (
    <div ref={containerRef} className={cn('w-full space-y-3', className)}>
      {label && (
        <label
          htmlFor={fieldName}
          dir="auto"
          className={getLabelClasses({ error: Boolean(error), required, disabled: disabled || readOnly })}
        >
          {label}
        </label>
      )}
      <div
        className={cn(
          FORM_FIELD_LIST_SHELL,
          error
            ? 'border-red-300/70 ring-1 ring-red-200/40 dark:border-red-900/50 dark:ring-red-950/30'
            : null,
          disabled && 'opacity-90'
        )}
      >
        {displayValue.length > 0 ? (
          reorderingEnabled ? (
            <DndContext
              sensors={sensors}
              collisionDetection={closestCenter}
              onDragStart={handleDragStart}
              onDragCancel={handleDragCancel}
              onDragEnd={handleDragEnd}
            >
              <SortableContext
                items={itemIds}
                strategy={verticalListSortingStrategy}
              >
                {listContent}
              </SortableContext>
            </DndContext>
          ) : (
            listContent
          )
        ) : (
          <div
            className={cn(
              FONT_SIZE_FOR_TEXTS,
              FORM_FIELD_EMPTY_WELL,
              'py-6',
              error ? 'border-red-400/70 dark:border-red-800/60' : null
            )}
          >
            {emptyClickToAddOne}
          </div>
        )}

        <AddButtonFull
          label={addButtonText}
          onClick={handleAddItem}
          disabled={hasEmptyItem || isLocked}
        />
      </div>
      {error && (
        <p className="text-xs text-red-600 dark:text-red-400" role="alert">
          {error}
        </p>
      )}
    </div>
  );
};

ListInput.displayName = 'ListInput';

