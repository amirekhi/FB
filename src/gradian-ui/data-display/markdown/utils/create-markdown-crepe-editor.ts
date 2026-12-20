import { Crepe, CrepeFeature, type CrepeConfig } from '@milkdown/crepe';
import { clipboard } from '@milkdown/plugin-clipboard';
import { emoji } from '@milkdown/plugin-emoji';
import type { Ctx } from '@milkdown/ctx';
import {
  createCrepeAiFeatureConfig,
  isMarkdownCrepeAiEnabled,
} from '../markdown-ai';
import { createCrepeImageBlockFeatureConfig } from './crepe-image-block-feature-config';
import { createCrepeLinkTooltipFeatureConfig } from './crepe-link-tooltip-feature-config';
import { createCrepeToolbarFeatureConfig } from './crepe-toolbar-feature-config';
import { createCrepeTopBarFeatureConfig } from './crepe-top-bar-feature-config';
import { gradianEntityLinkPlugins } from './gradian-entity-link/gradian-entity-link-milkdown';
import { GRADIAN_LINK_TO_RECORD_ICON } from './gradian-entity-link/gradian-link-to-record-icon';
import { GRADIAN_DASHBOARD_COMPONENT_ICON } from './gradian-entity-link/gradian-dashboard-component-icon';
import { clearAtCommandQueryKeepParagraph } from './gradian-entity-link/clear-at-command-query';
import { enableAtCommandMenu } from './gradian-entity-link/enable-at-command-menu';
import { createRtlDeleteKeymapPlugin } from './rtl-delete-keymap';
import { createCrepeTextAlignPlugin } from './crepe-text-align-plugin';
import { createCrepeExcelPastePlugin } from './crepe-excel-paste-plugin';

/**
 * Milkdown clipboard plugin — markdown-aware paste and copy.
 * @see https://milkdown.dev/docs/api/plugin-clipboard
 *
 * Equivalent to `Editor.make().use(clipboard).create()`.
 * {@link Crepe} / CrepeBuilder already registers `clipboard` internally;
 * we re-export it here so the app depends on the plugin explicitly.
 */
export { clipboard as milkdownClipboardPlugin };

/** Milkdown emoji plugin (`:smile:` / unicode → Twemoji). */
export { emoji as milkdownEmojiPlugin };

export type MarkdownCrepeConfig = CrepeConfig & {
  /**
   * Called when `@` menu, selection toolbar, or top bar "Link to record" is chosen.
   * Receives the cursor/insert position for later inline insert.
   */
  onRequestLinkToRecord?: (insertPos: number | null) => void;
  /** Called when Gradian "Dashboard component" is chosen from block edit / toolbar / top bar. */
  onRequestDashboardComponent?: (insertPos: number | null) => void;
  /** Opens Professional Writing for the full document (top bar / selection toolbar). */
  onRequestProfessionalWriting?: () => void;
  /** UI language for Crepe AI menu labels and image-block placeholders. */
  language?: string;
};

/**
 * Creates the Crepe editor used by {@link MarkdownEditor}.
 * Enables Toolbar, TopBar, LinkTooltip, ImageBlock, and (when Gradanian AI is on) AI,
 * plus emoji + Gradian entity-link plugins and Link-to-record in `@` menu, toolbar, and top bar.
 */
export function createMarkdownCrepeEditor(config: MarkdownCrepeConfig): Crepe {
  const {
    onRequestLinkToRecord,
    onRequestDashboardComponent,
    onRequestProfessionalWriting,
    featureConfigs,
    features,
    language,
    ...rest
  } = config;
  const aiEnabled = isMarkdownCrepeAiEnabled();

  // `@` command menu (mid-line + after badges); `/` menu disabled.
  enableAtCommandMenu();

  const crepe = new Crepe({
    ...rest,
    features: {
      ...features,
      [CrepeFeature.Toolbar]: features?.[CrepeFeature.Toolbar] ?? true,
      [CrepeFeature.TopBar]: features?.[CrepeFeature.TopBar] ?? true,
      [CrepeFeature.LinkTooltip]: features?.[CrepeFeature.LinkTooltip] ?? true,
      [CrepeFeature.ImageBlock]: features?.[CrepeFeature.ImageBlock] ?? true,
      [CrepeFeature.AI]: features?.[CrepeFeature.AI] ?? aiEnabled,
    },
    featureConfigs: {
      ...featureConfigs,
      [CrepeFeature.Toolbar]: createCrepeToolbarFeatureConfig({
        overrides: featureConfigs?.[CrepeFeature.Toolbar],
        onRequestLinkToRecord,
        onRequestDashboardComponent,
        onRequestProfessionalWriting,
      }),
      [CrepeFeature.TopBar]: createCrepeTopBarFeatureConfig({
        overrides: featureConfigs?.[CrepeFeature.TopBar],
        onRequestLinkToRecord,
        onRequestDashboardComponent,
        onRequestProfessionalWriting,
      }),
      [CrepeFeature.LinkTooltip]: createCrepeLinkTooltipFeatureConfig(
        featureConfigs?.[CrepeFeature.LinkTooltip],
      ),
      [CrepeFeature.ImageBlock]: createCrepeImageBlockFeatureConfig(
        featureConfigs?.[CrepeFeature.ImageBlock],
        { language },
      ),
      ...(aiEnabled
        ? {
            [CrepeFeature.AI]: createCrepeAiFeatureConfig(
              featureConfigs?.[CrepeFeature.AI],
              { language },
            ),
          }
        : {}),
      [CrepeFeature.BlockEdit]: {
        ...featureConfigs?.[CrepeFeature.BlockEdit],
        blockHandle: {
          ...featureConfigs?.[CrepeFeature.BlockEdit]?.blockHandle,
          // Keep the +/drag handle on the inline-start edge (right in RTL).
          getPlacement: (deriveContext) => {
            const custom =
              featureConfigs?.[CrepeFeature.BlockEdit]?.blockHandle?.getPlacement?.(
                deriveContext,
              );
            if (custom) return custom;
            const el = deriveContext.active?.el;
            const dir =
              el && typeof window !== 'undefined'
                ? window.getComputedStyle(el).direction
                : 'ltr';
            return dir === 'rtl' ? 'right-start' : 'left-start';
          },
        },
        buildMenu: (builder) => {
          featureConfigs?.[CrepeFeature.BlockEdit]?.buildMenu?.(builder);
          const group = builder.addGroup('gradian', 'Gradian');
          group.addItem('link-to-record', {
            label: 'Link to record',
            icon: GRADIAN_LINK_TO_RECORD_ICON,
            onRun: (ctx: Ctx) => {
              const insertPos = clearAtCommandQueryKeepParagraph(ctx);
              onRequestLinkToRecord?.(insertPos);
            },
          });
          group.addItem('dashboard-component', {
            label: 'Dashboard component',
            icon: GRADIAN_DASHBOARD_COMPONENT_ICON,
            onRun: (ctx: Ctx) => {
              const insertPos = clearAtCommandQueryKeepParagraph(ctx);
              onRequestDashboardComponent?.(insertPos);
            },
          });
        },
      },
    },
  });

  crepe.editor.use(emoji);
  crepe.editor.use(createRtlDeleteKeymapPlugin());
  crepe.editor.use(createCrepeTextAlignPlugin());
  // After Crepe's built-in clipboard so our handlePaste wins for Excel/Sheets.
  crepe.editor.use(createCrepeExcelPastePlugin());
  crepe.editor.use(gradianEntityLinkPlugins);
  return crepe;
}
