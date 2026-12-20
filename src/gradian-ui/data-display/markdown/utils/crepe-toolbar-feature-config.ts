/**
 * Crepe selection toolbar feature config.
 * @see https://milkdown.dev/docs/api/crepe#toolbar-feature
 */
import { CrepeFeature, type CrepeConfig } from '@milkdown/crepe';
import type { Ctx } from '@milkdown/ctx';
import {
  CREPE_HEADING_OPTIONS,
  isHeadingLevelActive,
  setHeading,
} from './crepe-heading-commands';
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

export type ToolbarFeatureConfig = NonNullable<
  NonNullable<CrepeConfig['featureConfigs']>[typeof CrepeFeature.Toolbar]
>;

export type CreateCrepeToolbarFeatureConfigOptions = {
  overrides?: ToolbarFeatureConfig;
  onRequestLinkToRecord?: (insertPos: number | null) => void;
  onRequestDashboardComponent?: (insertPos: number | null) => void;
  /** Opens Professional Writing modal for the full document (like Textarea AI). */
  onRequestProfessionalWriting?: () => void;
};

/** Default Crepe-style filled icons (SVG strings). Exported for tooltip fingerprints. */
export const boldIcon = `
  <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24">
    <path d="M8.85758 18.625C8.4358 18.625 8.07715 18.4772 7.78163 18.1817C7.48613 17.8862 7.33838 17.5275 7.33838 17.1058V6.8942C7.33838 6.47242 7.48613 6.11377 7.78163 5.81825C8.07715 5.52275 8.4358 5.375 8.85758 5.375H12.1999C13.2191 5.375 14.1406 5.69231 14.9643 6.32693C15.788 6.96154 16.1999 7.81603 16.1999 8.89038C16.1999 9.63779 16.0194 10.2471 15.6585 10.7183C15.2976 11.1894 14.9088 11.5314 14.4922 11.7442C15.005 11.9211 15.4947 12.2708 15.9614 12.7933C16.428 13.3157 16.6614 14.0192 16.6614 14.9038C16.6614 16.182 16.1902 17.1217 15.2479 17.723C14.3056 18.3243 13.3563 18.625 12.3999 18.625H8.85758ZM9.4883 16.6327H12.3191C13.1063 16.6327 13.6627 16.4141 13.9884 15.9769C14.314 15.5397 14.4768 15.1205 14.4768 14.7192C14.4768 14.3179 14.314 13.8987 13.9884 13.4615C13.6627 13.0243 13.0909 12.8057 12.273 12.8057H9.4883V16.6327ZM9.4883 10.875H12.0826C12.6903 10.875 13.172 10.7013 13.5278 10.3539C13.8836 10.0064 14.0615 9.59037 14.0615 9.10575C14.0615 8.59035 13.8733 8.16918 13.497 7.84225C13.1207 7.51533 12.6595 7.35188 12.1133 7.35188H9.4883V10.875Z"/>
  </svg>
`;

export const italicIcon = `
  <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24">
    <path d="M6.29811 18.625C6.04505 18.625 5.83115 18.5375 5.65641 18.3626C5.48166 18.1877 5.39429 17.9736 5.39429 17.7203C5.39429 17.467 5.48166 17.2532 5.65641 17.0788C5.83115 16.9045 6.04505 16.8173 6.29811 16.8173H9.21159L12.452 7.18265H9.53851C9.28545 7.18265 9.07155 7.0952 8.89681 6.9203C8.72206 6.7454 8.63469 6.5313 8.63469 6.278C8.63469 6.02472 8.72206 5.81089 8.89681 5.63652C9.07155 5.46217 9.28545 5.375 9.53851 5.375H16.8847C17.1377 5.375 17.3516 5.46245 17.5264 5.63735C17.7011 5.81225 17.7885 6.02634 17.7885 6.27962C17.7885 6.53293 17.7011 6.74676 17.5264 6.92113C17.3516 7.09548 17.1377 7.18265 16.8847 7.18265H14.2789L11.0385 16.8173H13.6443C13.8973 16.8173 14.1112 16.9048 14.286 17.0797C14.4607 17.2546 14.5481 17.4687 14.5481 17.722C14.5481 17.9752 14.4607 18.1891 14.286 18.3634C14.1112 18.5378 13.8973 18.625 13.6443 18.625H6.29811Z"/>
  </svg>
`;

export const strikethroughIcon = `
  <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24">
    <path d="M3.25 13.7404C3.0375 13.7404 2.85938 13.6684 2.71563 13.5246C2.57188 13.3808 2.5 13.2026 2.5 12.99C2.5 12.7774 2.57188 12.5993 2.71563 12.4558C2.85938 12.3122 3.0375 12.2404 3.25 12.2404H20.75C20.9625 12.2404 21.1406 12.3123 21.2843 12.4561C21.4281 12.5999 21.5 12.7781 21.5 12.9907C21.5 13.2033 21.4281 13.3814 21.2843 13.525C21.1406 13.6686 20.9625 13.7404 20.75 13.7404H3.25ZM10.9423 10.2596V6.62495H6.5673C6.2735 6.62495 6.02377 6.52201 5.8181 6.31613C5.61245 6.11026 5.50963 5.86027 5.50963 5.56615C5.50963 5.27205 5.61245 5.02083 5.8181 4.8125C6.02377 4.60417 6.2735 4.5 6.5673 4.5H17.4423C17.7361 4.5 17.9858 4.60294 18.1915 4.80883C18.3971 5.01471 18.5 5.2647 18.5 5.5588C18.5 5.85292 18.3971 6.10413 18.1915 6.31245C17.9858 6.52078 17.7361 6.62495 17.4423 6.62495H13.0673V10.2596H10.9423ZM10.9423 15.7211H13.0673V18.4423C13.0673 18.7361 12.9643 18.9858 12.7584 19.1915C12.5526 19.3971 12.3026 19.5 12.0085 19.5C11.7144 19.5 11.4631 19.3962 11.2548 19.1887C11.0465 18.9811 10.9423 18.7291 10.9423 18.4327V15.7211Z"/>
  </svg>
`;

export const codeIcon = `
  <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24">
    <path d="M9.4 16.6L4.8 12L9.4 7.4L8 6L2 12L8 18L9.4 16.6ZM14.6 16.6L19.2 12L14.6 7.4L16 6L22 12L16 18L14.6 16.6Z"/>
  </svg>
`;

export const linkIcon = `
  <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24">
    <path d="M17.0385 19.5003V16.5388H14.0769V15.0388H17.0385V12.0773H18.5384V15.0388H21.5V16.5388H18.5384V19.5003H17.0385ZM10.8077 16.5388H7.03845C5.78282 16.5388 4.7125 16.0963 3.8275 15.2114C2.9425 14.3266 2.5 13.2564 2.5 12.0009C2.5 10.7454 2.9425 9.67504 3.8275 8.78979C4.7125 7.90454 5.78282 7.46191 7.03845 7.46191H10.8077V8.96186H7.03845C6.1987 8.96186 5.48235 9.25834 4.8894 9.85129C4.29645 10.4442 3.99998 11.1606 3.99998 12.0003C3.99998 12.8401 4.29645 13.5564 4.8894 14.1494C5.48235 14.7423 6.1987 15.0388 7.03845 15.0388H10.8077V16.5388ZM8.25 12.7503V11.2504H15.75V12.7503H8.25ZM21.5 12.0003H20C20 11.1606 19.7035 10.4442 19.1106 9.85129C18.5176 9.25834 17.8013 8.96186 16.9615 8.96186H13.1923V7.46191H16.9615C18.2171 7.46191 19.2875 7.90441 20.1725 8.78939C21.0575 9.67439 21.5 10.7447 21.5 12.0003Z"/>
  </svg>
`;

export const latexIcon = `
  <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24">
    <path fill="currentColor" d="M7 19v-.808L13.096 12L7 5.808V5h10v1.25H9.102L14.727 12l-5.625 5.77H17V19z"/>
  </svg>
`;

/** Shown only when Crepe AI feature + provider are enabled. */
export const aiIcon = `
  <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24">
    <path fill="currentColor" d="M19 9l1.25-2.75L23 5l-2.75-1.25L19 1l-1.25 2.75L15 5l2.75 1.25zm0 14l1.25-2.75L23 19l-2.75-1.25L19 15l-1.25 2.75L15 19l2.75 1.25zM9 20l3-6.5L18 10l-6-3.5L9 0L6 6.5L0 10l6 3.5z" transform="translate(3 3) scale(0.75)"/>
  </svg>
`;

/**
 * Full {@link ToolbarFeatureConfig} for the floating selection toolbar.
 * Includes Gradanian Link-to-record when `onRequestLinkToRecord` is provided.
 */
export function createCrepeToolbarFeatureConfig(
  overridesOrOptions?: ToolbarFeatureConfig | CreateCrepeToolbarFeatureConfigOptions,
  maybeOnRequest?: (insertPos: number | null) => void,
): ToolbarFeatureConfig {
  const options: CreateCrepeToolbarFeatureConfigOptions =
    overridesOrOptions &&
    typeof overridesOrOptions === 'object' &&
    ('overrides' in overridesOrOptions ||
      'onRequestLinkToRecord' in overridesOrOptions ||
      'onRequestDashboardComponent' in overridesOrOptions ||
      'onRequestProfessionalWriting' in overridesOrOptions)
      ? (overridesOrOptions as CreateCrepeToolbarFeatureConfigOptions)
      : {
          overrides: overridesOrOptions as ToolbarFeatureConfig | undefined,
          onRequestLinkToRecord: maybeOnRequest,
        };

  const overrides = options.overrides;
  const onRequestLinkToRecord = options.onRequestLinkToRecord;
  const onRequestDashboardComponent = options.onRequestDashboardComponent;
  const onRequestProfessionalWriting = options.onRequestProfessionalWriting;

  return {
    boldIcon: overrides?.boldIcon ?? boldIcon,
    italicIcon: overrides?.italicIcon ?? italicIcon,
    strikethroughIcon: overrides?.strikethroughIcon ?? strikethroughIcon,
    codeIcon: overrides?.codeIcon ?? codeIcon,
    linkIcon: overrides?.linkIcon ?? linkIcon,
    latexIcon: overrides?.latexIcon ?? latexIcon,
    aiIcon: overrides?.aiIcon ?? aiIcon,
    buildToolbar: (builder) => {
      overrides?.buildToolbar?.(builder);

      // Crepe Toolbar has no built-in heading dropdown (TopBar does).
      // Add compact Text / H1–H6 actions so selection can change block type.
      const headingGroup = builder.addGroup('heading', 'Heading');
      for (const option of CREPE_HEADING_OPTIONS) {
        headingGroup.addItem(option.key, {
          icon: option.icon,
          active: (ctx: Ctx) => isHeadingLevelActive(ctx, option.level),
          onRun: (ctx: Ctx) => {
            setHeading(ctx, option.level);
          },
        });
      }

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

      // Keep type changer at the start of the bubble menu.
      const groups = builder.build();
      const headingIdx = groups.findIndex((group) => group.key === 'heading');
      if (headingIdx > 0) {
        const [heading] = groups.splice(headingIdx, 1);
        if (heading) {
          groups.unshift(heading);
        }
      }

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
      // Full-document "Change with AI" lives on the preview header only —
      // keep the selection toolbar for Crepe Edit-with-AI (selection).
      void onRequestProfessionalWriting;
    },
  };
}
