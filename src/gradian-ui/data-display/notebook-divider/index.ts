export { NotebookExplorer } from './NotebookExplorer';
export { FlipBook, flippedSheetsFromMachine } from './components/FlipBook';
export { NotebookTypeTabs } from './components/NotebookTypeTabs';
export { NotebookToolbar } from './navigation/NotebookToolbar';
export type {
  NotebookExplorerProps,
  NotebookSchema,
  NotebookDataProvider,
  NotebookSelection,
  ParameterItem,
  RecordNode,
  HierarchyResponse,
  LocalizedText,
  CategoryTreeNode,
  NotebookMachineState,
} from './types/notebook.types';

export { resolveLocalizedText } from './utils/resolveLocalizedText';
export {
  normalizeParameterItems,
  normalizeRelationField,
} from './utils/normalizeParameterItems';
export {
  buildCategoryTree,
  collectDescendantIds,
  flattenCategoryTree,
  getCategoryPathIds,
} from './utils/buildCategoryTree';
export {
  buildNotebookFilter,
  buildNotebookGenoraFilter,
} from './utils/buildNotebookFilter';
export { buildNotebookPageMap } from './utils/notebookPageMap';
export {
  buildNotebookLayers,
  flippedSheetsForLayers,
  machineAfterCoverOpen,
} from './utils/notebookLayers';
export {
  fetchParameterGroupItems,
  resolveParameterGroupId,
} from './utils/fetchParameterGroupItems';
export { useNotebookParameterGroups } from './hooks/useNotebookParameterGroups';
export {
  createMockNotebookProvider,
  MockNotebookProvider,
} from './providers/MockNotebookProvider';
export {
  createGenoraNotebookProvider,
  GenoraNotebookProvider,
} from './providers/GenoraNotebookProvider';
export {
  TICKETS_NOTEBOOK_SCHEMA,
  TICKETS_ENTITY_TYPES,
  TICKETS_ENTITY_CATEGORIES,
  SAMPLE_TICKET_RECORD,
  MOCK_TICKET_RECORDS,
} from './fixtures/tickets-notebook.fixtures';
export { useNotebookStore } from './animation/notebookStore';
export { canTransition, transitionNotebookState } from './animation/notebookMachine';
