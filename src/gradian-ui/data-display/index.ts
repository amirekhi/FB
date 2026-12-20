// Data Display Module Exports

export { DataDisplayWrapper } from './components/DataDisplayWrapper';
export { DataDisplayFilterPane } from './components/DataDisplayFilterPane';
export { DataDisplayViewSwitch } from './components/DataDisplayViewSwitch';
export { DataDisplayContainer } from './components/DataDisplayContainer';
export { DataDisplayPagination } from './components/DataDisplayPagination';
export { DataDisplayEmptyState } from './components/DataDisplayEmptyState';
export { DataDisplayLoadingState } from './components/DataDisplayLoadingState';
export { DataDisplayErrorState } from './components/DataDisplayErrorState';

// Card Components
export * from './card';

// List Components
export * from './list';
export * from './kanban';

// Ticket Card
export * from './ticket-card';

// Notebook Divider Explorer
export * from './notebook-divider';

// Presentation Slider
export * from './presentation-slider';

// New Components
export { EmptyState } from './components/EmptyState';
export { LoadingState } from './components/LoadingState';
export { SearchBar } from './components/SearchBar';
export { FilterBar } from './components/FilterBar';
export { Modal } from './components/Modal';
export { DataTable } from './components/DataTable';
export { DynamicCardRenderer } from './components/DynamicCardRenderer';
export { ViewSwitcher } from './components/ViewSwitcher';
export { DynamicCard } from './components/DynamicCard';
export { DynamicList } from './components/DynamicList';
// BadgeRenderer is now exported from form-builder/form-elements/utils/badge-viewer
export { DynamicMetricRenderer } from './components/DynamicMetricRenderer';
export { DynamicCardDialog } from './components/DynamicCardDialog';
export { DynamicCardSheet } from './components/DynamicCardSheet';
export type { DynamicCardSheetProps } from './components/DynamicCardSheet';
export { RelationCalculationsSummary, RelationCalculationsSummaryBody } from './components/RelationCalculationsSummary';
export { RelationCalculationSpecsBar } from './components/RelationCalculationSpecsBar';
export type { ActionConfig, ActionType } from './components/action-types';
export { DynamicInfoCard } from './components/DynamicInfoCard';
export { BigBadgeCard } from './components/BigBadgeCard';
export type { BigBadgeCardProps } from './components/BigBadgeCard';
export { ComponentRenderer } from './components/ComponentRenderer';
export { DynamicDetailPageRenderer } from './components/DynamicDetailPageRenderer';
export { DynamicRepeatingTableViewer } from './components/DynamicRepeatingTableViewer';
export { DynamicPageRenderer } from './components/DynamicPageRenderer';
export { BulkSelectionActionBar } from './components/BulkSelectionActionBar';
export { useEntitySelection } from './hooks/useEntitySelection';
export type { UseEntitySelectionResult, UseEntitySelectionOptions } from './hooks/useEntitySelection';
export { DynamicPageSkeleton } from './components/DynamicPageSkeleton';
export { DynamicDetailPageSkeleton } from './components/DynamicDetailPageSkeleton';
export type { DynamicDetailPageSkeletonProps } from './components/DynamicDetailPageSkeleton';

export { DataFilterDialog } from './components/DataFilterDialog';
export type { DataFilterDialogProps } from './components/DataFilterDialog';
export { AvatarUser } from './components/AvatarUser';
export type { AvatarUserProps, UserData } from './components/AvatarUser';
export { getFilterStrategy, registerFilterStrategy } from './utils/filter-strategy';
export { FilterPaneRenderer } from './utils/filter-pane-renderer-utils';
export type { FilterPaneRendererProps } from './utils/filter-pane-renderer-utils';

// Table Components
export * from './table';

// Key/value data table (fixed JSON tables + editor dialog)
export * from './data-table';

// Export types but exclude TableColumn to avoid conflict (use TableColumn from ./table instead)
export type {
  DataDisplayWrapperProps,
  DataDisplayConfig,
  DataDisplayView,
  DataDisplayFilterConfig,
  DataDisplaySearchConfig,
  DataDisplayActionConfig,
  DataDisplayPaginationConfig,
  DataDisplayLayoutConfig,
  DataDisplayStylingConfig,
  DataDisplayBehaviorConfig,
  DataDisplayFilters,
  DataDisplayState,
  DataDisplayFilterPaneProps,
  DataDisplayViewSwitchProps,
  DataDisplayContainerProps,
  DataDisplayPaginationProps,
  DataDisplayEmptyStateProps,
  DataDisplayLoadingStateProps,
  DataDisplayErrorStateProps,
  EmptyStateProps,
  LoadingStateProps,
  SearchBarProps,
  FilterOption,
  FilterConfig,
  FilterBarProps,
  ModalProps,
  // TableColumn is excluded - use the one from ./table instead
  DataTableProps,
  FilterItem,
  FilterCondition,
  FilterGroup,
  FilterLogicalOperator,
  GenoraFilterPayload,
  FilterOperatorOption,
  FilterStrategy,
} from './types';
export {
  countFilterLeaves,
  createEmptyFilterGroup,
  createRootFilterGroupWithBlankCondition,
  createRootFilterGroupWithDefaultChildGroup,
  ensureBusinessRuleDialogRoot,
  encodeGenoraFilterForUrl,
  fromGenoraFilterPayload,
  isFilterGroupEmpty,
  normalizeToFilterGroup,
  parseGenoraFilterFromUrlParam,
  toGenoraFilterPayload,
  wrapFlatFilterItems,
} from './utils/filter-group.util';
