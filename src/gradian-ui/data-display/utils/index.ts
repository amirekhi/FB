// Field resolution utilities
export {
  getFieldsByRole,
  getValueByRole,
  getSingleValueByRole,
  resolveFieldById,
  getFieldValue,
  getArrayValuesByRole,
  getMetricsByRole,
  CARD_ROLE_FIELD_JOINER,
  isSwitchFieldComponent,
  getCardFieldTextSegment,
} from '../../form-builder/form-elements/utils/field-resolver';

export { buildCardRoleRichSegments } from '../../form-builder/form-elements/utils/field-resolver-card-role';
export type { BuildCardRoleRichSegmentsOptions } from '../../form-builder/form-elements/utils/field-resolver-card-role';

// Badge utilities
export {
  findBadgeOption,
  getBadgeColor,
  getBadgeIcon,
  getBadgeLabel,
  getBadgeMetadata,
  getBadgeConfig,
  getStatusColor,
  getStatusIcon,
  getStatusMetadata,
  findStatusFieldOptions,
} from '../../form-builder/form-elements/utils/badge-utils';
export type { BadgeOption, BadgeMetadata, BadgeColor, BadgeConfig } from '../../form-builder/form-elements/utils/badge-utils';
export { mapBadgeColorToVariant, getValidBadgeVariant } from './badge-variant-mapper';

// Avatar utilities
export {
  getInitials,
  getAvatarContent,
} from '../../form-builder/form-elements/utils/avatar-utils';
export {
  AVATAR_COLOR_MAP,
  getAvatarColorClasses,
  isAvatarDecorativeField,
  prefersInitialsAvatarFallback,
  resolveAvatarData,
  resolveSchemaAvatarFallbackIcon,
  RoleBasedAvatar,
  schemaHasAvatarLikeDisplay,
  USERS_AVATAR_FALLBACK_ICON,
  type ResolvedAvatarData,
  type RoleBasedAvatarProps,
} from './avatar-utils';

export { extractLabels } from '../../form-builder/form-elements/utils/option-normalizer';

// Card renderers
export {
  renderCardSection,
} from './card-section-renderer';

export {
  renderFieldValue,
} from './card-field-renderer';

export {
  renderCardSection as renderSection,
} from './card-renderer';

export { getCardBackgroundClass } from './card-color';

// Rating utilities
export {
  renderRatingStars,
} from '../../form-builder/form-elements/utils/rating-utils';

// Engagement counts (from /api/data)
export { getDiscussionCount, type EngagementCountItem } from './engagement-counts';

export {
  schemaHasCodeDisplay,
  resolveEntityCodeDisplayValue,
  resolveEntityRecordPageHref,
  isEntityCodeTableField,
} from './entity-code-display.util';

export {
  getInteractiveSurfaceHoverClasses,
  getDynamicCardSurfaceShellClassName,
  getInteractiveSurfaceAccentClassName,
  INTERACTIVE_SURFACE_HOVER_TRANSITION,
  INTERACTIVE_SURFACE_HOVER_EFFECT,
  INTERACTIVE_SURFACE_HOVER_FOCUS,
  INTERACTIVE_SURFACE_INCOMPLETE_HOVER_EFFECT,
  INTERACTIVE_SURFACE_ACTIVE,
  INTERACTIVE_SURFACE_TOP_HAIRLINE,
  INTERACTIVE_SURFACE_START_EDGE,
  CARD_SURFACE_SHADOW,
  CARD_SURFACE_SHADOW_HOVER,
  DYNAMIC_CARD_SURFACE_RADIUS,
} from './interactive-surface-hover';
export type {
  InteractiveSurfaceHoverOptions,
  InteractiveSurfaceAccent,
  DynamicCardSurfaceShellOptions,
} from './interactive-surface-hover';

export {
  CARD_SURFACE_CLICK_IGNORE_SELECTOR,
  CARD_SURFACE_CLICK_MOVE_THRESHOLD_PX,
  shouldIgnoreCardSurfaceClick,
  cardSurfacePointerOriginFromEvent,
  cardSurfaceClickExceededMoveThreshold,
} from './card-surface-click.util';
export type { CardSurfacePointerOrigin } from './card-surface-click.util';

export {
  schemaAllowsDueDateDisplay,
  resolveRecordDueDateValue,
} from './due-date-visibility.util';

// Filter strategy and renderer for DataFilterDialog
export {
  UrlRoleButtons,
  UrlRoleFieldButton,
  getUrlRoleEntries,
  normalizeUrlRoleHref,
  resolveUrlRoleButtonLabel,
} from './url-role-button.util';
export type { UrlRoleEntry, UrlRoleButtonsProps } from './url-role-button.util';
export { getFilterStrategy, registerFilterStrategy, getComponentTypeFromField } from './filter-strategy';
export { FilterPaneRenderer } from './filter-pane-renderer-utils';
export type { FilterPaneRendererProps, NumberRangeValue } from './filter-pane-renderer-utils';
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
} from './filter-group.util';
export {
  buildListQueryYamlDocument,
  buildListQueryYamlString,
  parseListQueryYaml,
  resolveCompanyIdsWithAcl,
} from './list-query-yaml.util';
export type {
  ListQueryYamlContext,
  ListQueryYamlDocument,
  ParsedListQueryYaml,
} from './list-query-yaml.util';
export {
  foldFlatFieldQueryParamsIntoGenoraFilter,
  rewriteDataListTargetPathWithGenoraFilter,
  BFF_ONLY_CACHE_QUERY_KEYS,
  GENORA_LIST_CONTROL_QUERY_KEYS,
} from './fold-flat-query-params-into-genora-filter.util';
export type { ListFilterPreset } from './list-filter-presets.util';
export {
  deleteListFilterPreset,
  getListFilterPresetGroup,
  loadListFilterPresets,
  saveListFilterPreset,
} from './list-filter-presets.util';