/**
 * Crepe fixed TopBar feature config.
 * @see https://milkdown.dev/docs/api/crepe#top-bar-feature
 */
import { CrepeFeature, type CrepeConfig } from '@milkdown/crepe';
import type { Ctx } from '@milkdown/ctx';
import { CREPE_HEADING_OPTIONS } from './crepe-heading-commands';
import { GRADIAN_LINK_TO_RECORD_ICON } from './gradian-entity-link/gradian-link-to-record-icon';
import { GRADIAN_DASHBOARD_COMPONENT_ICON } from './gradian-entity-link/gradian-dashboard-component-icon';
import { getEditorInsertPos } from './gradian-entity-link/get-editor-insert-pos';
import {
  ALIGN_CENTER_ICON,
  ALIGN_LEFT_ICON,
  ALIGN_RIGHT_ICON,
  isTextAlignActive,
  setTextAlign,
} from './crepe-text-align-commands';

export type TopBarFeatureConfig = NonNullable<
  NonNullable<CrepeConfig['featureConfigs']>[typeof CrepeFeature.TopBar]
>;

export type CreateCrepeTopBarFeatureConfigOptions = {
  overrides?: TopBarFeatureConfig;
  onRequestLinkToRecord?: (insertPos: number | null) => void;
  onRequestDashboardComponent?: (insertPos: number | null) => void;
  /** Opens Professional Writing modal for the full document (like Textarea AI). */
  onRequestProfessionalWriting?: () => void;
};

const DEFAULT_HEADING_OPTIONS = CREPE_HEADING_OPTIONS.map(({ label, level }) => ({
  label,
  level,
}));

/**
 * Full {@link TopBarFeatureConfig}.
 * Adds Gradanian Link-to-record when `onRequestLinkToRecord` is provided.
 */
export function createCrepeTopBarFeatureConfig(
  overridesOrOptions?: TopBarFeatureConfig | CreateCrepeTopBarFeatureConfigOptions,
  maybeOnRequest?: (insertPos: number | null) => void,
): TopBarFeatureConfig {
  const options: CreateCrepeTopBarFeatureConfigOptions =
    overridesOrOptions &&
    typeof overridesOrOptions === 'object' &&
    ('overrides' in overridesOrOptions ||
      'onRequestLinkToRecord' in overridesOrOptions ||
      'onRequestDashboardComponent' in overridesOrOptions ||
      'onRequestProfessionalWriting' in overridesOrOptions)
      ? (overridesOrOptions as CreateCrepeTopBarFeatureConfigOptions)
      : {
          overrides: overridesOrOptions as TopBarFeatureConfig | undefined,
          onRequestLinkToRecord: maybeOnRequest,
        };

  const overrides = options.overrides;
  const onRequestLinkToRecord = options.onRequestLinkToRecord;
  const onRequestDashboardComponent = options.onRequestDashboardComponent;
  const onRequestProfessionalWriting = options.onRequestProfessionalWriting;

  return {
    ...overrides,
    headingOptions: overrides?.headingOptions ?? [...DEFAULT_HEADING_OPTIONS],
    buildTopBar: (builder) => {
      overrides?.buildTopBar?.(builder);

      const alignGroup = builder.addGroup('align', 'Align');
      alignGroup.addItem('align-left', {
        icon: ALIGN_LEFT_ICON,
        active: (ctx: Ctx) => isTextAlignActive(ctx, 'left'),
        onRun: (ctx: Ctx) => {
          setTextAlign(ctx, 'left');
        },
      });
      alignGroup.addItem('align-center', {
        icon: ALIGN_CENTER_ICON,
        active: (ctx: Ctx) => isTextAlignActive(ctx, 'center'),
        onRun: (ctx: Ctx) => {
          setTextAlign(ctx, 'center');
        },
      });
      alignGroup.addItem('align-right', {
        icon: ALIGN_RIGHT_ICON,
        active: (ctx: Ctx) => isTextAlignActive(ctx, 'right'),
        onRun: (ctx: Ctx) => {
          setTextAlign(ctx, 'right');
        },
      });

      // Link / dashboard first; AI in its own trailing group so Crepe inserts a divider.
      if (onRequestLinkToRecord || onRequestDashboardComponent) {
        const gradianGroup = builder.addGroup('gradian', 'Gradian');
        if (onRequestLinkToRecord) {
          gradianGroup.addItem('link-to-record', {
            icon: GRADIAN_LINK_TO_RECORD_ICON,
            active: () => false,
            onRun: (ctx: Ctx) => {
              onRequestLinkToRecord(getEditorInsertPos(ctx));
            },
          });
        }
        if (onRequestDashboardComponent) {
          gradianGroup.addItem('dashboard-component', {
            icon: GRADIAN_DASHBOARD_COMPONENT_ICON,
            active: () => false,
            onRun: (ctx: Ctx) => {
              onRequestDashboardComponent(getEditorInsertPos(ctx));
            },
          });
        }
      }
      // Full-document "Change with AI" is on the preview header / Crepe AI
      // handles selection edits — do not duplicate a violet AI control here.
      void onRequestProfessionalWriting;
    },
  };
}
