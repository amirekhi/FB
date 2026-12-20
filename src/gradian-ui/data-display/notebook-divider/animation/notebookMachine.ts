import type { NotebookMachineState } from '../types/notebook.types';

const TRANSITIONS: Record<NotebookMachineState, NotebookMachineState[]> = {
  CLOSED: ['OPENING_COVER'],
  OPENING_COVER: ['TYPE_INDEX', 'CLOSED'],
  TYPE_INDEX: ['TURNING_TO_TYPE', 'CLOSING', 'OPENING_COVER'],
  TURNING_TO_TYPE: ['TYPE_SELECTED', 'TYPE_INDEX'],
  TYPE_SELECTED: [
    'TURNING_TO_CATEGORY',
    'TURNING_TO_TYPE',
    'TURNING_BACK',
    'TYPE_INDEX',
    'CLOSING',
  ],
  TURNING_TO_CATEGORY: ['CATEGORY_SELECTED', 'TYPE_SELECTED'],
  CATEGORY_SELECTED: [
    'LOADING_RECORDS',
    'TURNING_TO_CATEGORY',
    'TURNING_BACK',
    'TYPE_SELECTED',
  ],
  LOADING_RECORDS: ['RECORD_LIST', 'CATEGORY_SELECTED'],
  RECORD_LIST: [
    'OPENING_RECORD',
    'LOADING_RECORDS',
    'TURNING_BACK',
    'CATEGORY_SELECTED',
    'TYPE_SELECTED',
  ],
  OPENING_RECORD: ['RECORD_DETAIL', 'RECORD_LIST'],
  RECORD_DETAIL: ['RECORD_LIST', 'TURNING_BACK', 'CATEGORY_SELECTED'],
  TURNING_BACK: [
    'TYPE_INDEX',
    'TYPE_SELECTED',
    'CATEGORY_SELECTED',
    'RECORD_LIST',
    'CLOSED',
  ],
  CLOSING: ['CLOSED'],
};

export function canTransition(
  from: NotebookMachineState,
  to: NotebookMachineState,
): boolean {
  if (from === to) return true;
  return TRANSITIONS[from]?.includes(to) ?? false;
}

export function transitionNotebookState(
  from: NotebookMachineState,
  to: NotebookMachineState,
): NotebookMachineState {
  return canTransition(from, to) ? to : from;
}

export function isContentVisibleState(state: NotebookMachineState): boolean {
  return ![
    'CLOSED',
    'OPENING_COVER',
    'CLOSING',
    'TURNING_BACK',
  ].includes(state);
}
