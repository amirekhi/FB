'use client';

import { useCallback } from 'react';
import { useNotebookStore } from '../animation/notebookStore';
import type { NotebookMachineState } from '../types/notebook.types';

/**
 * CSS flip-book animation bridge — state only; transforms live in notebook.css.
 */
export function useNotebookAnimation() {
  const reducedMotion = useNotebookStore((s) => s.reducedMotion);
  const setCoverOpen = useNotebookStore((s) => s.setCoverOpen);
  const setMachine = useNotebookStore((s) => s.setMachine);
  const setPageIndices = useNotebookStore((s) => s.setPageIndices);
  const setTurnProgress = useNotebookStore((s) => s.setTurnProgress);

  const openCover = useCallback(
    (afterOpen: NotebookMachineState = 'TYPE_INDEX') => {
      setMachine('OPENING_COVER');
      setCoverOpen(1);
      const delay = reducedMotion ? 0 : 50;
      window.setTimeout(() => setMachine(afterOpen), delay);
    },
    [reducedMotion, setCoverOpen, setMachine],
  );

  const closeCover = useCallback(() => {
    setMachine('CLOSING');
    setCoverOpen(0);
    setTurnProgress(0);
    const delay = reducedMotion ? 0 : 50;
    window.setTimeout(() => setMachine('CLOSED'), delay);
  }, [reducedMotion, setCoverOpen, setMachine, setTurnProgress]);

  const turnToPage = useCallback(
    (targetPage: number) => {
      const current = useNotebookStore.getState().currentPageIndex;
      setPageIndices(current, targetPage);
      setTurnProgress(1);
      window.setTimeout(() => {
        setTurnProgress(0);
        setPageIndices(targetPage, targetPage);
      }, reducedMotion ? 0 : 850);
    },
    [reducedMotion, setPageIndices, setTurnProgress],
  );

  return { openCover, closeCover, turnToPage };
}
