/**
 * Shared Crepe heading helpers for top-bar + selection toolbar.
 */
import { commandsCtx, editorViewCtx } from '@milkdown/kit/core';
import type { Ctx } from '@milkdown/ctx';
import {
  headingSchema,
  paragraphSchema,
  setBlockTypeCommand,
} from '@milkdown/kit/preset/commonmark';

export type CrepeHeadingLevel = number | null;

export type CrepeHeadingOption = {
  key: string;
  label: string;
  level: CrepeHeadingLevel;
  icon: string;
};

function headingLabelIcon(label: string): string {
  const fontSize = label.length > 2 ? 9 : 11;
  return `
<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" aria-hidden="true">
  <text
    x="12"
    y="16"
    text-anchor="middle"
    font-size="${fontSize}"
    font-weight="700"
    font-family="ui-sans-serif, system-ui, sans-serif"
    fill="currentColor"
  >${label}</text>
</svg>
`.trim();
}

export const CREPE_HEADING_OPTIONS: CrepeHeadingOption[] = [
  { key: 'paragraph', label: 'Text', level: null, icon: headingLabelIcon('Text') },
  { key: 'h1', label: 'H1', level: 1, icon: headingLabelIcon('H1') },
  { key: 'h2', label: 'H2', level: 2, icon: headingLabelIcon('H2') },
  { key: 'h3', label: 'H3', level: 3, icon: headingLabelIcon('H3') },
  { key: 'h4', label: 'H4', level: 4, icon: headingLabelIcon('H4') },
  { key: 'h5', label: 'H5', level: 5, icon: headingLabelIcon('H5') },
  { key: 'h6', label: 'H6', level: 6, icon: headingLabelIcon('H6') },
];

export function isHeadingLevelActive(ctx: Ctx, level: CrepeHeadingLevel): boolean {
  const view = ctx.get(editorViewCtx);
  const node = view.state.selection.$from.parent;

  if (level === null) {
    return node.type === paragraphSchema.type(ctx);
  }

  return node.type === headingSchema.type(ctx) && node.attrs.level === level;
}

export function setHeading(ctx: Ctx, level: CrepeHeadingLevel): void {
  const commands = ctx.get(commandsCtx);
  if (level === null) {
    commands.call(setBlockTypeCommand.key, {
      nodeType: paragraphSchema.type(ctx),
    });
    return;
  }

  commands.call(setBlockTypeCommand.key, {
    nodeType: headingSchema.type(ctx),
    attrs: { level },
  });
}
