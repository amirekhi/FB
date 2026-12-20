import { z } from 'zod';

export type LocalizedText = string | Array<Record<string, string>>;

export interface NotebookSchema {
  schemaId?: string;
  label: LocalizedText;
  description?: LocalizedText;
  icon?: string;
  color?: string;
}

export interface ParameterItem {
  id: string;
  label: LocalizedText;
  description?: LocalizedText;
  metadata?: {
    description?: LocalizedText;
    [key: string]: unknown;
  };
  icon?: string;
  color?: string;
  parent?: Array<{
    id: string;
    label?: LocalizedText;
    targetSchema?: string;
  }> | string;
  order?: number;
  businessId?: number | string;
}

export interface RecordNode {
  id: string;
  schemaId: string;
  title: LocalizedText;
  businessId?: number | string;
  status?: Array<{
    id?: string;
    label: LocalizedText;
    color?: string;
    icon?: string;
  }>;
  entityType?: ParameterItem[];
  entityCategory?: ParameterItem[];
  createdAt?: string;
  updatedAt?: string;
  createdBy?: unknown;
  updatedBy?: unknown;
  hasChildren?: boolean;
  [key: string]: unknown;
}

export interface HierarchyResponse {
  success: boolean;
  statusCode: number;
  message?: string;
  data: {
    scope: string;
    parentId: string | null;
    nodes: RecordNode[];
    meta: {
      page: number;
      limit: number;
      totalItems: number;
      totalPages: number;
      hasMore: boolean;
    };
  };
}

export interface CategoryTreeNode extends ParameterItem {
  children: CategoryTreeNode[];
  depth: number;
  pathIds: string[];
}

export type NotebookMachineState =
  | 'CLOSED'
  | 'OPENING_COVER'
  | 'TYPE_INDEX'
  | 'TURNING_TO_TYPE'
  | 'TYPE_SELECTED'
  | 'TURNING_TO_CATEGORY'
  | 'CATEGORY_SELECTED'
  | 'LOADING_RECORDS'
  | 'RECORD_LIST'
  | 'OPENING_RECORD'
  | 'RECORD_DETAIL'
  | 'TURNING_BACK'
  | 'CLOSING';

export interface NotebookSelection {
  entityTypeId?: string;
  entityCategoryId?: string;
  categoryPath?: string[];
  recordId?: string;
  page?: number;
}

export interface NotebookExplorerProps {
  schemaId: string;
  schema: NotebookSchema;
  entityTypes: unknown;
  entityCategories: unknown;
  dataProvider: NotebookDataProvider;
  locale?: string;
  includeDescendants?: boolean;
  initialSelection?: NotebookSelection;
  onRecordOpen?: (record: RecordNode) => void;
  /**
   * When true, the cover "OPEN NOTEBOOK" button opens `notebookHref`
   * (default `/visualization/notebook/{schemaId}`) in a new browser tab.
   * Clicking the cover surface still flips in place.
   */
  openNotebookInNewTab?: boolean;
  /** Override href used when `openNotebookInNewTab` is enabled. */
  notebookHref?: string;
  /** Open record routes in a new tab (default true when `onRecordOpen` is omitted). */
  openRecordInNewTab?: boolean;
  reducedMotion?: boolean;
  className?: string;
  syncUrl?: boolean;
  /** Full schema for DataFilterDialog field options (tickets-page filter UI). */
  formSchema?: import('@/gradian-ui/schema-manager/types/form-schema').FormSchema | null;
  /** Controlled extra filter from parent (optional). */
  listFilter?: import('@/gradian-ui/data-display/types').FilterGroup | null;
  onListFilterChange?: (
    filter: import('@/gradian-ui/data-display/types').FilterGroup | null,
  ) => void;
  /** Show schema PopupPicker in the unified toolbar (page/[schemaId]-style). */
  showSchemaPicker?: boolean;
  /** Called when user picks another schema from the toolbar picker. */
  onSchemaChange?: (schemaId: string) => void;
}

export interface NotebookDataProvider {
  getRecords(input: {
    schemaId: string;
    entityTypeId?: string;
    entityCategoryIds?: string[];
    /** Server-side list search (`?search=`), same as entity pages. */
    search?: string;
    /** Extra Genora filter JSON (merged with type/category). */
    filterJson?: string | null;
    page: number;
    limit: number;
    signal?: AbortSignal;
  }): Promise<HierarchyResponse>;

  getRecord?(
    schemaId: string,
    recordId: string,
    signal?: AbortSignal,
  ): Promise<RecordNode>;
}

export const hierarchyResponseSchema = z.object({
  success: z.boolean(),
  statusCode: z.number(),
  message: z.string().optional(),
  data: z.object({
    scope: z.string(),
    parentId: z.string().nullable(),
    nodes: z.array(z.record(z.string(), z.unknown())),
    meta: z.object({
      page: z.number(),
      limit: z.number(),
      totalItems: z.number(),
      totalPages: z.number(),
      hasMore: z.boolean(),
    }),
  }),
});
