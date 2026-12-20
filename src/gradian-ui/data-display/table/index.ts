// Table Viewer Module Exports

export { Table } from './components/Table';
export { TableHeader } from './components/TableHeader';
export { TableBody } from './components/TableBody';
export { TablePagination } from './components/TablePagination';
export { TableEmptyState } from './components/TableEmptyState';
export { TableLoadingState } from './components/TableLoadingState';
export { TableAggregations } from './components/TableAggregations';
export { TableCard } from './components/TableCard';
export { TableWrapper } from './components/TableWrapper';
export {
  FieldContentPreviewDrawer,
  FieldContentPreviewTrigger,
} from './components/FieldContentPreviewDrawer';
export type {
  FieldContentPreviewDrawerProps,
  FieldContentPreviewMode,
  FieldContentPreviewTriggerProps,
} from './components/FieldContentPreviewDrawer';

export { useTable } from './hooks/useTable';
export { useRepeatingTableData } from './hooks/useRepeatingTableData';
export { useRepeatingTableColumns } from './hooks/useRepeatingTableColumns';
export { useResponsiveCards } from './hooks/useResponsiveCards';

export * from './types';
// Prefer leaf imports for field-formatters. buildTableColumns still pulls that graph
// when used — import from `./utils/column-builder` in hot paths when possible.
export { buildTableColumns } from './utils/column-builder';
export {
  getCellValue,
  sortData,
  filterData,
  paginateData,
  processTableData,
} from './utils';
export * from './utils/column-config';
