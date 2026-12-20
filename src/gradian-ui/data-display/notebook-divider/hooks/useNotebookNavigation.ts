'use client';

import { useCallback, useMemo } from 'react';
import { useNotebookStore } from '../animation/notebookStore';
import { useNotebookAnimation } from './useNotebookAnimation';
import { buildNotebookPageMap } from '../utils/notebookPageMap';
import {
  buildCategoryTree,
  flattenCategoryTree,
} from '../utils/buildCategoryTree';
import {
  buildNotebookLayers,
  machineAfterCoverOpen,
} from '../utils/notebookLayers';
import type { ParameterItem } from '../types/notebook.types';

export function useNotebookNavigation(opts: {
  entityTypes: ParameterItem[];
  entityCategories: ParameterItem[];
  locale: string;
  hasTypes?: boolean;
  hasCategories?: boolean;
}) {
  const {
    entityTypes,
    entityCategories,
    locale,
    hasTypes = true,
    hasCategories = true,
  } = opts;
  const { openCover, closeCover, turnToPage } = useNotebookAnimation();
  const selectType = useNotebookStore((s) => s.selectType);
  const selectCategory = useNotebookStore((s) => s.selectCategory);
  const setMachine = useNotebookStore((s) => s.setMachine);
  const setRecordsLoading = useNotebookStore((s) => s.setRecordsLoading);
  const setRecordList = useNotebookStore((s) => s.setRecordList);
  const goTypeIndex = useNotebookStore((s) => s.goTypeIndex);
  const goCover = useNotebookStore((s) => s.goCover);

  const layers = useMemo(
    () => buildNotebookLayers({ hasTypes, hasCategories }),
    [hasTypes, hasCategories],
  );

  const { typePageById } = useMemo(
    () => buildNotebookPageMap(entityTypes),
    [entityTypes],
  );

  const categoryTree = useMemo(
    () => buildCategoryTree(entityCategories, locale),
    [entityCategories, locale],
  );

  const flatCategories = useMemo(
    () => flattenCategoryTree(categoryTree.roots),
    [categoryTree.roots],
  );

  const handleOpenCover = useCallback(() => {
    const next = machineAfterCoverOpen(layers);
    openCover(next);
    if (next === 'RECORD_LIST') {
      setRecordsLoading();
      window.setTimeout(() => setRecordList(), 80);
    }
  }, [layers, openCover, setRecordList, setRecordsLoading]);

  const handleSelectType = useCallback(
    (id: string) => {
      const pageIndex = typePageById.get(id) ?? 1;
      selectType(id, pageIndex);
      turnToPage(pageIndex);
      if (!hasCategories) {
        setRecordsLoading();
        window.setTimeout(() => {
          setMachine('CATEGORY_SELECTED');
          setRecordList();
        }, 50);
        return;
      }
      window.setTimeout(() => setMachine('TYPE_SELECTED'), 50);
    },
    [
      hasCategories,
      selectType,
      setMachine,
      setRecordList,
      setRecordsLoading,
      turnToPage,
      typePageById,
    ],
  );

  const handleSelectCategory = useCallback(
    (id: string, path: string[]) => {
      const typeId = useNotebookStore.getState().entityTypeId;
      const typePage = typeId ? (typePageById.get(typeId) ?? 1) : 1;
      const catIndex = Math.max(
        0,
        flatCategories.findIndex((c) => c.id === id),
      );
      const pageIndex = (hasTypes ? typePage + 1 : 1) + catIndex;
      selectCategory(id, path, pageIndex);
      turnToPage(pageIndex);
      setRecordsLoading();
      window.setTimeout(() => {
        setMachine('CATEGORY_SELECTED');
        setRecordList();
      }, 80);
    },
    [
      flatCategories,
      hasTypes,
      selectCategory,
      setMachine,
      setRecordList,
      setRecordsLoading,
      turnToPage,
      typePageById,
    ],
  );

  const handleGoCover = useCallback(() => {
    goCover();
    closeCover();
  }, [closeCover, goCover]);

  return {
    layers,
    categoryTree,
    flatCategories,
    typePageById,
    handleOpenCover,
    handleSelectType,
    handleSelectCategory,
    handleGoCover,
    goTypeIndex: hasTypes ? goTypeIndex : undefined,
  };
}
