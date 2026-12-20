// Table Viewer Types

export interface TableColumn<T = any> {
  id: string;
  label: string;
  accessor: keyof T | ((row: T) => any);
  sortable?: boolean;
  align?: 'left' | 'center' | 'right';
  width?: string | number;
  minWidth?: number;
  maxWidth?: number;
  render?: (value: any, row: T, index: number) => React.ReactNode;
  headerRender?: () => React.ReactNode;
  cellClassName?: string | ((row: T, index: number) => string);
  sticky?: 'left' | 'right';
  /**
   * Stretch cell content to the full row height (CSS table `height: 1px` trick).
   * Used by hierarchy nest rails so guides meet across rows.
   */
  fillCellHeight?: boolean;
  /**
   * Whether the column content is allowed to wrap to multiple lines.
   * Defaults to true when maxWidth is provided for backward compatibility.
   */
  allowWrap?: boolean;
  /**
   * Optional field metadata (used for component-specific rendering)
   */
  field?: any;
}

export interface TableInlineEditorConfig<T = any> {
  isEditMode: boolean;
  isCellEditable?: (row: T, column: TableColumn<T>) => boolean;
  getCellValue?: (row: T, column: TableColumn<T>, defaultValue: any) => any;
  onCellValueChange?: (row: T, column: TableColumn<T>, nextValue: any) => void;
  getCellError?: (row: T, column: TableColumn<T>) => string | undefined;
  renderCellEditor?: (params: {
    row: T;
    column: TableColumn<T>;
    value: any;
    rowIndex: number;
    error?: string;
    onChange: (nextValue: any) => void;
  }) => React.ReactNode;
}

export interface TableConfig<T = any> {
  id: string;
  columns: TableColumn<T>[];
  data: T[];
  pagination?: {
    enabled: boolean;
    pageSize?: number | 'all';
    showPageSizeSelector?: boolean;
    pageSizeOptions?: (number | 'all')[];
    alwaysShow?: boolean; // If true, always show pagination even with one page (default: false)
  };
  sorting?: {
    enabled: boolean;
    defaultSort?: {
      columnId: string;
      direction: 'asc' | 'desc';
    };
    multiSort?: boolean;
  };
  filtering?: {
    enabled: boolean;
    globalSearch?: boolean;
    columnFilters?: Record<string, any>;
  };
  selection?: {
    enabled: boolean;
    multiple?: boolean;
    /** Controlled selected entity ids (preferred over index-only state). */
    selectedIds?: string[];
    onSelectionChange?: (selectedRows: T[]) => void;
    onSelectedIdsChange?: (selectedIds: string[], selectedRows: T[]) => void;
  };
  emptyState?: {
    message?: string;
    description?: string;
    icon?: React.ReactNode;
    /** Defaults to `minimal` in TableEmptyState. */
    variant?: 'default' | 'minimal';
  };
  hideEmptyState?: boolean; // If true, don't render empty state (useful when parent component handles it)
  loading?: boolean;
  className?: string;
  stickyHeader?: boolean;
  /**
   * When false, hide the table-level expand/collapse-all controls for hierarchical
   * tables (e.g. schema list pages that already expose them in DynamicFilterPane).
   * Defaults to true when omitted.
   */
  showHierarchyExpandCollapse?: boolean;
  striped?: boolean;
  bordered?: boolean;
  hoverable?: boolean;
  compact?: boolean;
  scroll?: {
    enabled: boolean;
    maxHeight?: number | string;
  };
  export?: {
    fileName?: string;
  };
}

export interface TableProps<T = any> {
  config: TableConfig<T>;
  className?: string;
  onRowClick?: (row: T, index: number) => void;
  onCellClick?: (value: any, row: T, column: TableColumn<T>, index: number) => void;
  highlightQuery?: string;
  inlineEditor?: TableInlineEditorConfig<T>;
  dir?: 'ltr' | 'rtl';
  getRowId?: (row: T, index: number) => string;
  isRowNewlyAdded?: (row: T, index: number) => boolean;
  activeRowIndex?: number | null;
}

export interface TableState {
  page: number;
  pageSize: number | 'all';
  sortBy: string | null;
  sortDirection: 'asc' | 'desc';
  selectedRows: Set<number>;
  globalFilter: string;
  columnFilters: Record<string, any>;
}

export * from './repeating-table';

