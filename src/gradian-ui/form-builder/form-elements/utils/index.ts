// Avatar utilities
export {
  getInitials,
  getAvatarContent,
  formatAvatarInitialsSemiSpace,
  AVATAR_INITIALS_SEMI_SPACE,
} from './avatar-utils';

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
} from './badge-utils';
export type { BadgeOption, BadgeMetadata, BadgeColor, BadgeConfig } from './badge-utils';

// Rating utilities
export {
  renderRatingStars,
} from './rating-utils';

// Field resolver utilities
export {
  getFieldsByRole,
  getValueByRole,
  getSingleValueByRole,
  resolveFieldById,
  getFieldValue,
  CARD_ROLE_FIELD_JOINER,
  isSwitchFieldComponent,
  getCardFieldTextSegment,
} from './field-resolver';

export { buildCardRoleRichSegments } from './field-resolver-card-role';
export type { BuildCardRoleRichSegmentsOptions } from './field-resolver-card-role';

// Badge viewer component
export { BadgeViewer, BadgeRenderer } from './badge-viewer';
export type { BadgeViewerProps, BadgeRendererProps, BadgeItem } from './badge-viewer';

