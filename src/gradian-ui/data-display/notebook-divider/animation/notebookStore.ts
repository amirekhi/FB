'use client';

import { create } from 'zustand';
import type {
  NotebookMachineState,
  NotebookSelection,
  RecordNode,
} from '../types/notebook.types';
import { transitionNotebookState } from './notebookMachine';

export interface NotebookStoreState {
  machine: NotebookMachineState;
  coverOpen: number;
  turnProgress: number;
  targetPageIndex: number;
  currentPageIndex: number;
  entityTypeId?: string;
  entityCategoryId?: string;
  categoryPath: string[];
  recordId?: string;
  selectedRecord?: RecordNode | null;
  page: number;
  searchQuery: string;
  immersive: boolean;
  reducedMotion: boolean;
  webglAvailable: boolean;
  announce: string;

  setMachine: (next: NotebookMachineState) => void;
  setCoverOpen: (v: number) => void;
  setTurnProgress: (v: number) => void;
  setPageIndices: (current: number, target: number) => void;
  selectType: (id: string, pageIndex: number) => void;
  selectCategory: (id: string, path: string[], pageIndex: number) => void;
  setRecordsLoading: () => void;
  setRecordList: () => void;
  openRecord: (record: RecordNode) => void;
  clearRecord: () => void;
  setPage: (page: number) => void;
  setSearchQuery: (q: string) => void;
  setImmersive: (v: boolean) => void;
  setReducedMotion: (v: boolean) => void;
  setWebglAvailable: (v: boolean) => void;
  setAnnounce: (msg: string) => void;
  restoreSelection: (sel: NotebookSelection & { typePageIndex?: number; categoryPageIndex?: number }) => void;
  goCover: () => void;
  goTypeIndex: () => void;
  reset: () => void;
}

const initial = {
  machine: 'CLOSED' as NotebookMachineState,
  coverOpen: 0,
  turnProgress: 0,
  targetPageIndex: 0,
  currentPageIndex: 0,
  entityTypeId: undefined as string | undefined,
  entityCategoryId: undefined as string | undefined,
  categoryPath: [] as string[],
  recordId: undefined as string | undefined,
  selectedRecord: null as RecordNode | null,
  page: 1,
  searchQuery: '',
  immersive: false,
  reducedMotion: false,
  webglAvailable: true,
  announce: '',
};

export const useNotebookStore = create<NotebookStoreState>((set, get) => ({
  ...initial,

  setMachine: (next) => {
    const from = get().machine;
    set({ machine: transitionNotebookState(from, next) });
  },

  setCoverOpen: (v) => set({ coverOpen: Math.min(1, Math.max(0, v)) }),
  setTurnProgress: (v) => set({ turnProgress: Math.min(1, Math.max(0, v)) }),
  setPageIndices: (current, target) =>
    set({ currentPageIndex: current, targetPageIndex: target }),

  selectType: (id, pageIndex) => {
    set({
      machine: transitionNotebookState(get().machine, 'TURNING_TO_TYPE'),
      entityTypeId: id,
      entityCategoryId: undefined,
      categoryPath: [],
      recordId: undefined,
      selectedRecord: null,
      page: 1,
      targetPageIndex: pageIndex,
      announce: `Selected type ${id}`,
    });
  },

  selectCategory: (id, path, pageIndex) => {
    set({
      machine: transitionNotebookState(get().machine, 'TURNING_TO_CATEGORY'),
      entityCategoryId: id,
      categoryPath: path,
      recordId: undefined,
      selectedRecord: null,
      page: 1,
      targetPageIndex: pageIndex,
      announce: `Selected category ${id}`,
    });
  },

  setRecordsLoading: () =>
    set({ machine: transitionNotebookState(get().machine, 'LOADING_RECORDS') }),

  setRecordList: () =>
    set({ machine: transitionNotebookState(get().machine, 'RECORD_LIST') }),

  openRecord: (record) =>
    set({
      machine: transitionNotebookState(get().machine, 'OPENING_RECORD'),
      recordId: record.id,
      selectedRecord: record,
      announce: `Opening record ${record.id}`,
    }),

  clearRecord: () =>
    set({
      machine: transitionNotebookState(get().machine, 'RECORD_LIST'),
      recordId: undefined,
      selectedRecord: null,
    }),

  setPage: (page) => set({ page: Math.max(1, page) }),
  setSearchQuery: (q) => set({ searchQuery: q }),
  setImmersive: (v) => set({ immersive: v }),
  setReducedMotion: (v) => set({ reducedMotion: v }),
  setWebglAvailable: (v) => set({ webglAvailable: v }),
  setAnnounce: (msg) => set({ announce: msg }),

  restoreSelection: (sel) => {
    const hasType = Boolean(sel.entityTypeId);
    const hasCat = Boolean(sel.entityCategoryId);
    const hasRec = Boolean(sel.recordId);
    let machine: NotebookMachineState = 'CLOSED';
    if (hasRec) machine = 'RECORD_DETAIL';
    else if (hasCat) machine = 'RECORD_LIST';
    else if (hasType) machine = 'TYPE_SELECTED';
    else if (sel.entityTypeId === undefined && sel.page) machine = 'TYPE_INDEX';

    set({
      machine,
      coverOpen: machine === 'CLOSED' ? 0 : 1,
      entityTypeId: sel.entityTypeId,
      entityCategoryId: sel.entityCategoryId,
      categoryPath: sel.categoryPath ?? [],
      recordId: sel.recordId,
      page: sel.page ?? 1,
      currentPageIndex: sel.categoryPageIndex ?? sel.typePageIndex ?? 0,
      targetPageIndex: sel.categoryPageIndex ?? sel.typePageIndex ?? 0,
      turnProgress: 0,
    });
  },

  goCover: () =>
    set({
      machine: 'CLOSING',
      entityTypeId: undefined,
      entityCategoryId: undefined,
      categoryPath: [],
      recordId: undefined,
      selectedRecord: null,
      page: 1,
      targetPageIndex: 0,
      announce: 'Returning to cover',
    }),

  goTypeIndex: () =>
    set({
      machine: 'TYPE_INDEX',
      entityTypeId: undefined,
      entityCategoryId: undefined,
      categoryPath: [],
      recordId: undefined,
      selectedRecord: null,
      coverOpen: 1,
      targetPageIndex: 0,
      currentPageIndex: 0,
      announce: 'Type index',
    }),

  reset: () => set({ ...initial }),
}));
