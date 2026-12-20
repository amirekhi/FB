import { editorViewOptionsCtx } from '@milkdown/core';
import type { Editor } from '@milkdown/core';
import { diffComponent, diffComponentConfig } from '@milkdown/components/diff';
import { Crepe, CrepeFeature } from '@milkdown/crepe';
import { diff } from '@milkdown/plugin-diff';
import { emoji } from '@milkdown/plugin-emoji';
import { listener } from '@milkdown/plugin-listener';
import { gradianEntityLinkPlugins } from './gradian-entity-link/gradian-entity-link-milkdown';

export interface MarkdownDiffEditorSession {
  editor: Editor;
  crepe: Crepe;
  destroy: () => Promise<void>;
}

/**
 * Read-only Crepe + plugin-diff (same schema/serializer as {@link MarkdownEditor}).
 * Load canonical baseline, then `startDiffReviewCmd` with canonical current markdown.
 */
export async function createMarkdownDiffEditor(config: {
  root: HTMLElement;
  baselineMarkdown: string;
}): Promise<MarkdownDiffEditorSession> {
  const crepe = new Crepe({
    root: config.root,
    defaultValue: config.baselineMarkdown,
    features: {
      [CrepeFeature.Toolbar]: false,
      [CrepeFeature.TopBar]: false,
      [CrepeFeature.AI]: false,
      [CrepeFeature.Placeholder]: false,
      [CrepeFeature.BlockEdit]: false,
    },
  });

  crepe.editor
    .config((ctx) => {
      ctx.set(editorViewOptionsCtx, {
        editable: () => false,
        attributes: {
          class: 'editor outline-none min-h-[200px] px-4 py-3',
          spellcheck: 'false',
        },
      });
      ctx.update(diffComponentConfig.key, (prev) => ({
        ...prev,
        customBlockTypes: ['table', 'image-block', 'code_block'],
      }));
    })
    .use(listener)
    .use(emoji)
    .use(gradianEntityLinkPlugins)
    .use(diff)
    .use(diffComponent);

  const editor = await crepe.create();
  crepe.setReadonly(true);

  return {
    editor,
    crepe,
    destroy: async () => {
      await crepe.destroy();
    },
  };
}
