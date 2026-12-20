'use client';

import { useEffect, useMemo, useState, Suspense } from 'react';
import { useRouter } from 'next/navigation';
import { DataFilterDialog } from '@/gradian-ui/data-display/components/DataFilterDialog';
import type { FilterGroup } from '@/gradian-ui/data-display/types';
import {
  countFilterLeaves,
  createEmptyFilterGroup,
  encodeGenoraFilterForUrl,
  normalizeToFilterGroup,
} from '@/gradian-ui/data-display/utils/filter-group.util';
import type { NotebookExplorerProps, RecordNode } from './types/notebook.types';
import { normalizeParameterItems } from './utils/normalizeParameterItems';
import { resolveLocalizedText } from './utils/resolveLocalizedText';
import { useNotebookStore } from './animation/notebookStore';
import { useNotebookNavigation } from './hooks/useNotebookNavigation';
import { useNotebookRecords } from './hooks/useNotebookRecords';
import { useNotebookResponsive } from './hooks/useNotebookResponsive';
import { TypeDividerContent } from './content/TypeDividerContent';
import { CategoryDividerContent } from './content/CategoryDividerContent';
import { RecordListPage } from './content/RecordListPage';
import { RecordCard } from './content/RecordCard';
import { RecordDetailPage } from './content/RecordDetailPage';
import { EmptyNotebookPage } from './content/EmptyNotebookPage';
import { IconRenderer } from '@/gradian-ui/shared/utils/icon-renderer';
import { NotebookToolbar } from './navigation/NotebookToolbar';
import { NotebookUrlSync } from './navigation/NotebookUrlSync';
import { FlipBook } from './components/FlipBook';
import './styles/notebook.css';

function NotebookExplorerInner({
  schemaId,
  schema,
  entityTypes: entityTypesRaw,
  entityCategories: entityCategoriesRaw,
  dataProvider,
  locale = 'fa',
  includeDescendants = false,
  initialSelection,
  onRecordOpen,
  openNotebookInNewTab: _openNotebookInNewTab = false,
  notebookHref: _notebookHref,
  openRecordInNewTab = true,
  reducedMotion: reducedMotionProp,
  className,
  syncUrl = false,
  formSchema = null,
  listFilter: listFilterProp,
  onListFilterChange,
  showSchemaPicker = false,
  onSchemaChange,
}: NotebookExplorerProps) {
  const router = useRouter();
  const { preferReducedMotion, breakpoint } = useNotebookResponsive();
  /** One facing page below desktop — avoids clipped open-book spreads. */
  const singlePage = breakpoint !== 'desktop';

  const entityTypes = useMemo(
    () => normalizeParameterItems(entityTypesRaw),
    [entityTypesRaw],
  );
  const entityCategories = useMemo(
    () => normalizeParameterItems(entityCategoriesRaw),
    [entityCategoriesRaw],
  );

  const hasTypes = entityTypes.length > 0;
  const hasCategories = entityCategories.length > 0;

  const machine = useNotebookStore((s) => s.machine);
  const coverOpen = useNotebookStore((s) => s.coverOpen);
  const entityTypeId = useNotebookStore((s) => s.entityTypeId);
  const entityCategoryId = useNotebookStore((s) => s.entityCategoryId);
  const categoryPath = useNotebookStore((s) => s.categoryPath);
  const selectedRecord = useNotebookStore((s) => s.selectedRecord);
  const page = useNotebookStore((s) => s.page);
  const searchQuery = useNotebookStore((s) => s.searchQuery);
  const reducedMotion = useNotebookStore((s) => s.reducedMotion);
  const announce = useNotebookStore((s) => s.announce);
  const setPage = useNotebookStore((s) => s.setPage);
  const setSearchQuery = useNotebookStore((s) => s.setSearchQuery);
  const setReducedMotion = useNotebookStore((s) => s.setReducedMotion);
  const openRecord = useNotebookStore((s) => s.openRecord);
  const clearRecord = useNotebookStore((s) => s.clearRecord);
  const restoreSelection = useNotebookStore((s) => s.restoreSelection);
  const setMachine = useNotebookStore((s) => s.setMachine);

  const [searchLocal, setSearchLocal] = useState(searchQuery);
  const [debouncedSearch, setDebouncedSearch] = useState(searchQuery);
  const [filterOpen, setFilterOpen] = useState(false);
  const [maximized, setMaximized] = useState(false);
  const [internalFilter, setInternalFilter] = useState<FilterGroup>(() =>
    createEmptyFilterGroup('and'),
  );

  const listFilter =
    listFilterProp !== undefined && listFilterProp !== null
      ? listFilterProp
      : internalFilter;

  const setListFilter = (next: FilterGroup) => {
    if (onListFilterChange) onListFilterChange(next);
    else setInternalFilter(next);
  };

  const filterJson = useMemo(
    () => encodeGenoraFilterForUrl(listFilter),
    [listFilter],
  );
  const filterLeafCount = useMemo(
    () => countFilterLeaves(normalizeToFilterGroup(listFilter)),
    [listFilter],
  );

  // Keep FlipBook mounted across maximize — remounting re-fetches cover logo + Lucide chunks.
  useEffect(() => {
    if (!maximized) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMaximized(false);
    };
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKey);
    };
  }, [maximized]);

  const {
    categoryTree,
    handleOpenCover,
    handleSelectType,
    handleSelectCategory,
    handleGoCover,
    goTypeIndex,
  } = useNotebookNavigation({
    entityTypes,
    entityCategories,
    locale,
    hasTypes,
    hasCategories,
  });

  const handleTypeTabSelect = (typeId: string) => {
    if (coverOpen < 0.5) {
      handleOpenCover();
      window.setTimeout(() => handleSelectType(typeId), reducedMotion ? 0 : 120);
      return;
    }
    handleSelectType(typeId);
  };

  useEffect(() => {
    setReducedMotion(Boolean(reducedMotionProp ?? preferReducedMotion));
  }, [preferReducedMotion, reducedMotionProp, setReducedMotion]);

  useEffect(() => {
    if (!initialSelection) return;
    restoreSelection(initialSelection);
    if (initialSelection.entityTypeId || initialSelection.entityCategoryId) {
      useNotebookStore.setState({ coverOpen: 1 });
    }
  }, [initialSelection, restoreSelection]);

  useEffect(() => {
    const t = window.setTimeout(() => {
      if (searchLocal === debouncedSearch) return;
      setDebouncedSearch(searchLocal);
      setSearchQuery(searchLocal);
      setPage(1);
    }, 300);
    return () => window.clearTimeout(t);
  }, [searchLocal, debouncedSearch, setPage, setSearchQuery]);

  const recordsQuery = useNotebookRecords({
    provider: dataProvider,
    schemaId,
    entityTypeId,
    entityCategoryId,
    entityCategories,
    includeDescendants,
    hasTypes,
    hasCategories,
    search: debouncedSearch,
    filterJson,
    page,
  });

  useEffect(() => {
    if (recordsQuery.isFetching) {
      useNotebookStore.getState().setRecordsLoading();
    } else if (recordsQuery.isSuccess) {
      useNotebookStore.getState().setRecordList();
    }
  }, [recordsQuery.isFetching, recordsQuery.isSuccess]);

  const selectedType = entityTypes.find((t) => t.id === entityTypeId);
  const categoryPathLabels = categoryPath.map((id) => {
    const node = categoryTree.byId.get(id);
    return node ? resolveLocalizedText(node.label, locale) : id;
  });

  const openHref = (href: string, newTab: boolean) => {
    if (newTab && typeof window !== 'undefined') {
      window.open(href, '_blank', 'noopener,noreferrer');
      return;
    }
    router.push(href);
  };

  const handleRecordOpen = (record: RecordNode) => {
    openRecord(record);
    setMachine('RECORD_DETAIL');
    if (onRecordOpen) {
      onRecordOpen(record);
      return;
    }
    openHref(`/page/${schemaId}/${record.id}`, openRecordInNewTab);
  };

  const meta = recordsQuery.data?.data.meta;
  const isOpen = coverOpen > 0.5;
  const selectionReady =
    (!hasTypes || Boolean(entityTypeId)) &&
    (!hasCategories || Boolean(entityCategoryId));

  const recordsListProps = {
    records: recordsQuery.data?.data.nodes ?? [],
    locale,
    loading: recordsQuery.isFetching,
    error: recordsQuery.error
      ? recordsQuery.error instanceof Error
        ? recordsQuery.error.message
        : 'Failed to load records'
      : null,
    totalItems: meta?.totalItems,
    page,
    onOpen: handleRecordOpen,
    onPageChange: setPage,
    searchQuery: debouncedSearch,
  };

  const howItWorksSteps = [
    hasTypes
      ? locale === 'fa'
        ? 'یک نوع را انتخاب کنید'
        : 'Pick an entity type'
      : null,
    hasCategories
      ? locale === 'fa'
        ? 'دسته را باز کنید'
        : 'Open a category'
      : null,
    locale === 'fa'
      ? 'کارت‌ها را در دو صفحه ببینید'
      : 'Browse cards across both pages',
  ].filter(Boolean) as string[];

  const toolbar = (
    <NotebookToolbar
      locale={locale}
      schemaLabel={schema.label}
      schemaId={schemaId}
      schemaIcon={schema.icon}
      showSchemaPicker={showSchemaPicker}
      onSchemaChange={onSchemaChange}
      type={hasTypes ? selectedType : undefined}
      categoryPathLabels={hasCategories ? categoryPathLabels : []}
      showTypes={hasTypes}
      showCategories={hasCategories}
      onCover={handleGoCover}
      onTypeIndex={goTypeIndex}
      onType={
        hasTypes && entityTypeId
          ? () => handleSelectType(entityTypeId)
          : undefined
      }
      onBackType={
        hasTypes && entityTypeId
          ? () => {
              clearRecord();
              handleSelectType(entityTypeId);
            }
          : undefined
      }
      onBackCategory={
        hasCategories && entityCategoryId
          ? () => {
              clearRecord();
              setMachine('RECORD_LIST');
            }
          : undefined
      }
      searchValue={searchLocal}
      onSearchChange={setSearchLocal}
      showFilter={Boolean(formSchema)}
      filterLeafCount={filterLeafCount}
      onFilterClick={() => setFilterOpen(true)}
      maximized={maximized}
      onToggleMaximize={() => setMaximized((v) => !v)}
    />
  );

  const flipBook = (
    <FlipBook
      schema={schema}
      locale={locale}
      entityTypes={entityTypes}
      selectedTypeId={entityTypeId}
      coverOpen={isOpen}
      machine={machine}
      hasTypes={hasTypes}
      hasCategories={hasCategories}
      reducedMotion={reducedMotion}
      singlePage={singlePage}
      onOpenCover={handleOpenCover}
      onSelectType={hasTypes ? handleTypeTabSelect : undefined}
      onGoHome={handleGoCover}
      coverInside={
        <div className="flex h-full flex-col justify-between gap-4 py-1">
          <div>
            <p className="mb-1.5 text-[10px] font-bold uppercase tracking-[0.14em] text-teal-700/80 dark:text-teal-300/80">
              {locale === 'fa' ? 'راهنما' : 'How it works'}
            </p>
            <ol className="space-y-1.5 text-xs leading-relaxed text-foreground/80">
              {howItWorksSteps.map((step, i) => (
                <li key={step}>
                  {i + 1}. {step}
                </li>
              ))}
            </ol>
          </div>
        </div>
      }
      typePage={
        <TypeDividerContent
          types={entityTypes}
          locale={locale}
          selectedTypeId={entityTypeId}
          onSelect={handleSelectType}
          variant="page"
        />
      }
      typePageBack={
        selectedType ? (
          <div className="flex h-full flex-col gap-3">
            <div className="flex items-center gap-2 text-foreground">
              {selectedType.icon ? (
                <IconRenderer iconName={selectedType.icon} className="h-5 w-5" />
              ) : null}
              <h3 className="text-sm font-bold">
                {resolveLocalizedText(selectedType.label, locale)}
              </h3>
            </div>
            {selectedType.description ? (
              <p className="text-xs leading-relaxed text-muted-foreground">
                {resolveLocalizedText(selectedType.description, locale)}
              </p>
            ) : null}
          </div>
        ) : (
          <EmptyNotebookPage
            message={
              locale === 'fa'
                ? 'ابتدا یک نوع انتخاب کنید.'
                : 'Select a type first.'
            }
          />
        )
      }
      categoryPage={
        !hasTypes || entityTypeId ? (
          <CategoryDividerContent
            roots={categoryTree.roots}
            locale={locale}
            selectedCategoryId={entityCategoryId}
            categoryPath={categoryPath}
            onSelect={handleSelectCategory}
            variant="page"
          />
        ) : (
          <EmptyNotebookPage message="Select an entity type first." />
        )
      }
      categoryPageBack={
        selectionReady && !singlePage ? (
          <RecordListPage {...recordsListProps} variant="spread-left" />
        ) : (
          <EmptyNotebookPage
            message={
              locale === 'fa'
                ? 'دسته را از صفحه روبه‌رو انتخاب کنید.'
                : 'Select a category on the facing page.'
            }
          />
        )
      }
      recordsPage={
        selectionReady ? (
          <RecordListPage
            {...recordsListProps}
            variant={singlePage ? 'page' : 'spread-right'}
          />
        ) : (
          <EmptyNotebookPage
            message={
              hasCategories
                ? 'Select a category to load records.'
                : hasTypes
                  ? 'Select a type to load records.'
                  : 'Open the notebook to load records.'
            }
          />
        )
      }
      recordsPageBack={
        selectedRecord ? (
          <RecordCard
            record={selectedRecord}
            locale={locale}
            onOpen={handleRecordOpen}
            density="compact"
            highlight
          />
        ) : (
          <EmptyNotebookPage
            message={
              locale === 'fa'
                ? 'یک کارت را باز کنید تا جزئیات اینجا بماند.'
                : 'Open a card to pin its summary here.'
            }
          />
        )
      }
      detailPage={
        <RecordDetailPage
          record={selectedRecord}
          locale={locale}
          onBack={clearRecord}
          variant="page"
          onNavigateApp={
            selectedRecord
              ? () =>
                  openHref(
                    `/page/${schemaId}/${selectedRecord.id}`,
                    openRecordInNewTab,
                  )
              : undefined
          }
        />
      }
    />
  );

  return (
    <div
      className={`notebook-explorer relative h-full min-h-0 min-w-0 flex-1 ${
        maximized ? 'notebook-explorer--maximized notebook-maximize-shell' : ''
      } ${reducedMotion ? 'notebook-explorer--reduced-motion' : ''} ${className ?? ''}`}
    >
      {syncUrl ? (
        <Suspense fallback={null}>
          <NotebookUrlSync enabled schemaId={schemaId} />
        </Suspense>
      ) : null}

      {/* Rounded card centered — type rail hangs outside */}
      <div className="notebook-panel">
        <div className={`shrink-0 ${maximized ? 'relative z-20' : ''}`}>
          {toolbar}
        </div>

        <div
          className={`notebook-panel__stage relative flex min-h-0 flex-1 flex-col ${
            maximized ? 'notebook-maximize-stage' : ''
          }`}
        >
          {flipBook}
        </div>
      </div>

      {formSchema ? (
        <DataFilterDialog
          open={filterOpen}
          onOpenChange={setFilterOpen}
          schema={formSchema}
          value={listFilter}
          onChange={setListFilter}
          onApply={() => {
            setPage(1);
            setFilterOpen(false);
          }}
        />
      ) : null}

      <div className="sr-only" aria-live="polite">
        {announce}
      </div>
    </div>
  );
}

/** Uses the app QueryClient so schemas-summary / schema-by-id cache is shared. */
export function NotebookExplorer(props: NotebookExplorerProps) {
  return <NotebookExplorerInner {...props} />;
}
