/**
 * Pure helpers for form dirty / Update-button gating.
 * Checklist/list fields with commitOnBlur call {@link withFormDirtyFlag} via
 * FormContext.markDirty so the edit submit stays enabled without syncing values early.
 */

export function withFormDirtyFlag<T extends { dirty: boolean }>(state: T): T {
  return state.dirty ? state : { ...state, dirty: true };
}

/** Same rule FormLifecycleManager uses for the edit-mode Save/Update SplitButton. */
export function editFormHasChanges(params: {
  dirty: boolean;
  hasPendingRelations?: boolean;
}): boolean {
  return Boolean(params.dirty || params.hasPendingRelations);
}

export function isEditFormSubmitDisabled(params: {
  disabled?: boolean;
  isSubmitting?: boolean;
  editMode: boolean;
  dirty: boolean;
  hasPendingRelations?: boolean;
}): boolean {
  return Boolean(
    params.disabled ||
      params.isSubmitting ||
      (params.editMode && !editFormHasChanges(params)),
  );
}
