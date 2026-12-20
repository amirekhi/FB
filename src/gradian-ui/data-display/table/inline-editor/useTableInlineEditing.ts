'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { apiRequest } from '@/gradian-ui/shared/utils/api';
import { buildInlineUpdatePayload } from './table-inline-payload';
import { validateInlineRows, type InlineValidationErrorsByRow } from './table-inline-validation';

interface UseTableInlineEditingParams {
  schemaId?: string;
  rows: any[];
  editableFields: any[];
  onSaveSuccess?: () => Promise<void> | void;
}

export function useTableInlineEditing({
  schemaId,
  rows,
  editableFields,
  onSaveSuccess,
}: UseTableInlineEditingParams) {
  const [isEditMode, setIsEditMode] = useState(false);
  const [editedRowsById, setEditedRowsById] = useState<Record<string, any>>({});
  const [editedDataIds, setEditedDataIds] = useState<string[]>([]);
  const [fieldErrorsByRow, setFieldErrorsByRow] = useState<InlineValidationErrorsByRow>({});
  const [isSaving, setIsSaving] = useState(false);
  const isMountedRef = useRef(true);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  const rowsById = useMemo(() => {
    return rows.reduce<Record<string, any>>((acc, row) => {
      const id = row?.id != null ? String(row.id) : null;
      if (id) acc[id] = row;
      return acc;
    }, {});
  }, [rows]);

  useEffect(() => {
    setEditedRowsById((prev) => {
      const next: Record<string, any> = {};
      for (const rowId of Object.keys(prev)) {
        if (rowsById[rowId]) next[rowId] = prev[rowId];
      }
      return next;
    });
    setEditedDataIds((prev) => prev.filter((id) => Boolean(rowsById[id])));
    setFieldErrorsByRow((prev) => {
      const next: InlineValidationErrorsByRow = {};
      for (const rowId of Object.keys(prev)) {
        if (rowsById[rowId]) next[rowId] = prev[rowId];
      }
      return next;
    });
  }, [rowsById]);

  const startEditMode = useCallback(() => setIsEditMode(true), []);

  const clearAllChanges = useCallback(() => {
    setEditedRowsById({});
    setEditedDataIds([]);
    setFieldErrorsByRow({});
  }, []);

  const resetAndExit = useCallback(() => {
    clearAllChanges();
    setIsEditMode(false);
  }, [clearAllChanges]);

  const updateCell = useCallback((row: any, fieldName: string, nextValue: any) => {
    const rowId = row?.id != null ? String(row.id) : null;
    if (!rowId || !fieldName) return;

    setEditedRowsById((prev) => {
      const baseRow = prev[rowId] ?? row;
      const nextRow = { ...baseRow, [fieldName]: nextValue };
      return { ...prev, [rowId]: nextRow };
    });

    setEditedDataIds((prev) => (prev.includes(rowId) ? prev : [...prev, rowId]));
    setFieldErrorsByRow((prev) => {
      if (!prev[rowId]?.[fieldName]) return prev;
      const nextRowErrors = { ...prev[rowId] };
      delete nextRowErrors[fieldName];
      const next = { ...prev };
      if (Object.keys(nextRowErrors).length === 0) {
        delete next[rowId];
      } else {
        next[rowId] = nextRowErrors;
      }
      return next;
    });
  }, []);

  const getDraftValue = useCallback((row: any, fieldName: string, fallbackValue: any) => {
    const rowId = row?.id != null ? String(row.id) : null;
    if (!rowId) return fallbackValue;
    const draft = editedRowsById[rowId];
    if (!draft) return fallbackValue;
    return draft[fieldName];
  }, [editedRowsById]);

  const validateAllChangedRows = useCallback(() => {
    const changedRows = editedDataIds.reduce<Record<string, any>>((acc, rowId) => {
      const source = editedRowsById[rowId] ?? rowsById[rowId];
      if (source) acc[rowId] = source;
      return acc;
    }, {});
    const errors = validateInlineRows(editableFields, changedRows, editedDataIds);
    if (isMountedRef.current) {
      setFieldErrorsByRow(errors);
    }
    return { isValid: Object.keys(errors).length === 0, errors };
  }, [editableFields, editedDataIds, editedRowsById, rowsById]);

  const saveChangedRows = useCallback(async () => {
    if (!schemaId || editedDataIds.length === 0) return { success: true, saved: 0 };
    const validation = validateAllChangedRows();
    if (!validation.isValid) {
      return { success: false, saved: 0, validationErrors: validation.errors };
    }

    if (isMountedRef.current) {
      setIsSaving(true);
    }
    const failedIds: string[] = [];
    let savedCount = 0;

    try {
      for (const rowId of editedDataIds) {
        const draft = editedRowsById[rowId] ?? rowsById[rowId];
        if (!draft) continue;
        const payload = buildInlineUpdatePayload(draft, editableFields);
        const response = await apiRequest(`/api/data/${schemaId}/${rowId}`, {
          method: 'PATCH',
          body: payload,
        });
        if (response.success) {
          savedCount += 1;
        } else {
          failedIds.push(rowId);
        }
      }

      if (failedIds.length > 0) {
        return { success: false, saved: savedCount, failedIds };
      }

      if (isMountedRef.current) {
        clearAllChanges();
      }
      if (onSaveSuccess) {
        await onSaveSuccess();
      }
      return { success: true, saved: savedCount };
    } finally {
      if (isMountedRef.current) {
        setIsSaving(false);
      }
    }
  }, [
    clearAllChanges,
    editableFields,
    editedDataIds,
    editedRowsById,
    onSaveSuccess,
    rowsById,
    schemaId,
    validateAllChangedRows,
  ]);

  return {
    isEditMode,
    isSaving,
    editedRowsById,
    editedDataIds,
    fieldErrorsByRow,
    startEditMode,
    setIsEditMode,
    updateCell,
    getDraftValue,
    validateAllChangedRows,
    saveChangedRows,
    clearAllChanges,
    resetAndExit,
  };
}

