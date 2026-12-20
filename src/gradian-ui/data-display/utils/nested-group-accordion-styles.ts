/**
 * Schema / company grouped list surfaces.
 * Accordion shell stays; tables use a borderless host (table shell owns the
 * single frame + radius); cards/list sit directly in the shell (no second
 * white panel behind each card).
 */

const NESTED_GROUP_STYLES = [
  {
    item: 'border-slate-200/80 bg-sky-50/80 dark:border-white/[0.1] dark:bg-sky-950/25 border-s-sky-500 dark:border-s-sky-400/70',
    chevron: '[&>svg]:text-sky-600 dark:[&>svg]:text-sky-400',
    trigger: 'bg-transparent',
  },
  {
    item: 'border-slate-200/80 bg-emerald-50/80 dark:border-white/[0.1] dark:bg-emerald-950/25 border-s-emerald-500 dark:border-s-emerald-400/70',
    chevron: '[&>svg]:text-emerald-600 dark:[&>svg]:text-emerald-400',
    trigger: 'bg-transparent',
  },
  {
    item: 'border-slate-200/80 bg-amber-50/80 dark:border-white/[0.1] dark:bg-amber-950/20 border-s-amber-500 dark:border-s-amber-400/70',
    chevron: '[&>svg]:text-amber-600 dark:[&>svg]:text-amber-400',
    trigger: 'bg-transparent',
  },
  {
    item: 'border-slate-200/80 bg-rose-50/80 dark:border-white/[0.1] dark:bg-rose-950/20 border-s-rose-500 dark:border-s-rose-400/60',
    chevron: '[&>svg]:text-rose-600 dark:[&>svg]:text-rose-400',
    trigger: 'bg-transparent',
  },
] as const;

/** Top-level status / company groups — single shell for header + content. */
export const SCHEMA_GROUP_ROOT_ITEM_CLASS =
  'overflow-hidden rounded-[1.75rem] border border-slate-200/80 bg-gradient-to-br from-slate-200/65 via-slate-100/85 to-orange-50/45 shadow-none dark:border-white/[0.1] dark:from-[#1a1a1d] dark:via-[#16121f] dark:to-[#1c1520]';

export const SCHEMA_GROUP_ROOT_TRIGGER_CLASS = [
  'group gap-3 rounded-[1.75rem] px-4 py-3.5 hover:no-underline sm:px-5',
  'hover:bg-white/45 dark:hover:bg-white/[0.04]',
  'data-[state=open]:rounded-b-none data-[state=open]:bg-white/50',
  'dark:data-[state=open]:bg-white/[0.05]',
  '[&>svg:last-child]:ms-0 [&>svg:last-child]:h-8 [&>svg:last-child]:w-8',
  '[&>svg:last-child]:rounded-full [&>svg:last-child]:border [&>svg:last-child]:border-violet-200/70',
  '[&>svg:last-child]:bg-white [&>svg:last-child]:p-2 [&>svg:last-child]:text-violet-600',
  '[&>svg:last-child]:shadow-sm [&>svg:last-child]:transition-transform',
  'dark:[&>svg:last-child]:border-white/10 dark:[&>svg:last-child]:bg-[#14101c] dark:[&>svg:last-child]:text-orange-200',
].join(' ');

/** Leading icon tile in group headers. */
export const SCHEMA_GROUP_ICON_TILE_CLASS =
  'flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-white text-slate-700 shadow-none ring-1 ring-slate-200/70 dark:bg-white/[0.06] dark:text-slate-100 dark:ring-white/10';

/** Gutter inside the accordion shell around body content. */
export const SCHEMA_GROUP_CONTENT_PAD_CLASS = 'p-3 sm:p-4';

/**
 * Borderless host for tables — `MODERN_TABLE_SHELL_CLASS` is the only frame,
 * so radius matches the table (no double border / mismatched corners).
 */
export const SCHEMA_GROUP_TABLE_HOST_CLASS = 'min-w-0 overflow-hidden';

/** Inset panel for nested group stacks that still need a framed host (not tables). */
export const SCHEMA_GROUP_CONTENT_CLASS =
  'min-w-0 overflow-hidden overflow-x-auto rounded-xl border border-slate-200/70 bg-white dark:border-white/[0.1] dark:bg-[#141418]';

/** Card / list / grid host — no bordered panel behind the cards themselves. */
export const SCHEMA_GROUP_CARDS_STACK_CLASS = 'min-w-0';

const INDENT_CLASSES = ['', 'ms-3', 'ms-5', 'ms-7', 'ms-9'] as const;

export function getSchemaGroupAccordionStyles(level: number): {
  itemClassName: string;
  triggerClassName: string;
  contentClassName: string;
  contentPadClassName: string;
} {
  if (level === 0) {
    return {
      itemClassName: SCHEMA_GROUP_ROOT_ITEM_CLASS,
      triggerClassName: SCHEMA_GROUP_ROOT_TRIGGER_CLASS,
      contentClassName: SCHEMA_GROUP_CONTENT_CLASS,
      contentPadClassName: SCHEMA_GROUP_CONTENT_PAD_CLASS,
    };
  }

  const palette = NESTED_GROUP_STYLES[(level - 1) % NESTED_GROUP_STYLES.length];
  const indent = INDENT_CLASSES[Math.min(level, INDENT_CLASSES.length - 1)];

  return {
    itemClassName:
      `overflow-hidden rounded-xl border border-s-[3px] shadow-none ${indent} ${palette.item}`.trim(),
    triggerClassName: `hover:no-underline px-3 py-2 ${palette.trigger} ${palette.chevron}`,
    contentClassName: SCHEMA_GROUP_CONTENT_CLASS,
    contentPadClassName: 'p-2 sm:p-2.5',
  };
}
