/**
 * Sidebar visual system — floating tray on neutral charcoal, quiet accent on selection only.
 * Keep export names stable; consumers import these tokens only.
 */

import {
  AURORA_NIGHT_BAND_ACTIVE_PILL_CLASS,
  AURORA_NIGHT_BAND_SHELL_CLASS,
  AURORA_NIGHT_BAND_WASH_BEFORE_CLASS,
} from '@/gradian-ui/shared/constants/aurora-theme';

/** Floating tray shell — matches app floating main panel. */
export const SIDEBAR_SHELL_CLASS =
  'bg-white/95 text-slate-900 shadow-sm dark:bg-[#111113] dark:text-zinc-100 dark:shadow-[inset_0_1px_0_rgb(255_255_255_/0.05)]';

export const SIDEBAR_BORDER_CLASS = 'border-slate-200/80 dark:border-white/10';

/** Outer chrome for the floating desktop rail. */
export const SIDEBAR_TRAY_CLASS =
  'overflow-hidden rounded-[1.75rem] border border-slate-200/80 bg-white/95 shadow-[0_12px_28px_-24px_rgba(15,23,42,0.18)] dark:border-white/[0.07] dark:bg-[#111113] dark:shadow-[inset_0_1px_0_rgb(255_255_255_/0.04)]';

/**
 * Expanded selected row — charcoal + violet→amber aurora (matches brand logo / InsightHero).
 */
export const SIDEBAR_NAV_ITEM_ACTIVE =
  `${AURORA_NIGHT_BAND_ACTIVE_PILL_CLASS} hover:text-white dark:hover:text-white`;

export const SIDEBAR_NAV_ITEM_INACTIVE =
  'text-slate-600 hover:bg-slate-100/90 hover:text-slate-900 dark:text-zinc-400 dark:hover:bg-white/[0.06] dark:hover:text-zinc-100';

/**
 * Selected icon well — collapsed tiles / icon-only.
 * Expanded selection uses {@link SIDEBAR_NAV_ITEM_ACTIVE} on the full row instead.
 */
export const SIDEBAR_NAV_ICON_ACTIVE_CIRCLE =
  `!rounded-full ${SIDEBAR_NAV_ITEM_ACTIVE}`;
export const SIDEBAR_NAV_GROUP_TRIGGER =
  'text-slate-500 hover:bg-slate-100/80 hover:text-slate-800 dark:text-zinc-400 dark:hover:bg-white/[0.06] dark:hover:text-zinc-100 data-[state=open]:text-violet-700 dark:data-[state=open]:text-violet-300';

/** Nested accordion headers (Schemas under Bookmarks, app groups) — no first-level open chrome. */
export const SIDEBAR_NAV_GROUP_TRIGGER_NESTED =
  'text-slate-500 hover:bg-slate-100/80 hover:text-slate-800 dark:text-zinc-400 dark:hover:bg-white/[0.06] dark:hover:text-zinc-100 data-[state=open]:text-slate-800 dark:data-[state=open]:text-zinc-100';

/** Soft radius for accordion / grouped parents (not stadium pills). */
export const SIDEBAR_NAV_GROUP_RADIUS = 'rounded-2xl';

/**
 * Grouped shells — fully rounded on all sides (no flat/docked edge).
 */
export const SIDEBAR_NAV_GROUP_CLIP = SIDEBAR_NAV_GROUP_RADIUS;

/** Application group contains the active schema route. */
export const SIDEBAR_NAV_GROUP_ACTIVE =
  `${SIDEBAR_NAV_GROUP_CLIP} bg-violet-50/80 text-slate-800 ring-1 ring-inset ring-slate-200/80 shadow-none dark:bg-white/[0.06] dark:text-zinc-100 dark:ring-white/10`;

/** Shared radius for expanded leaf rows and collapsed icon tiles. */
export const SIDEBAR_NAV_ITEM_RADIUS = 'rounded-full';

/** Shared vertical rhythm between sibling nav links (primary + menu + schemas). */
export const SIDEBAR_NAV_ITEM_STACK = 'space-y-px';

/** Nested nav container — level 1 (direct children under Menu / Applications). Padding only (no margin) so w-full stays inside the rail. */
export const SIDEBAR_NAV_NESTED_LEVEL_1 =
  'box-border min-w-0 w-full max-w-full overflow-hidden border-s border-violet-200/60 ps-1 dark:border-violet-400/20 ' +
  SIDEBAR_NAV_ITEM_STACK;

/** Nested nav container — level 2 (schemas under an application group). */
export const SIDEBAR_NAV_NESTED_LEVEL_2 =
  'box-border min-w-0 w-full max-w-full overflow-hidden border-s border-orange-200/50 ps-1 dark:border-orange-400/15 ' +
  SIDEBAR_NAV_ITEM_STACK;

/** @deprecated Use SIDEBAR_NAV_NESTED_LEVEL_1 or SIDEBAR_NAV_NESTED_LEVEL_2 */
export const SIDEBAR_NAV_NESTED_LINE = SIDEBAR_NAV_NESTED_LEVEL_1;

/** Horizontal inset for expanded pills (icon/label vs rounded ends). */
export const SIDEBAR_NAV_ITEM_PAD_X = 'px-2';

/**
 * Shared expanded row height — menu, schemas, bookmarks, group triggers.
 * h-9 (not h-8): Estedad FA descenders + 16px icons need room inside box-border + py.
 */
export const SIDEBAR_NAV_ITEM_EXPANDED_ROW = `box-border h-9 min-h-9 gap-2 ${SIDEBAR_NAV_ITEM_PAD_X} py-1.5`;

/** Shared accordion trigger — group parent radius (softer than leaf pills). */
export const SIDEBAR_ACCORDION_TRIGGER_BASE =
  'box-border w-full min-w-0 max-w-full overflow-visible ' +
  SIDEBAR_NAV_GROUP_RADIUS +
  ' ' +
  SIDEBAR_NAV_ITEM_EXPANDED_ROW +
  ' font-medium leading-normal transition-colors duration-200 hover:no-underline ' +
  'outline-none focus:outline-none focus-visible:outline-none ' +
  'focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-violet-500/45 ' +
  '[&>svg:last-child]:!h-3 [&>svg:last-child]:!w-3 [&>svg:last-child]:shrink-0 ' +
  '[&>svg:last-child]:transition-transform [&>svg:last-child]:duration-200 ' +
  'data-[state=open]:[&>svg:last-child]:rotate-180';

/** Expanded accordion trigger — room for label + chevron inside the rail. */
export const SIDEBAR_ACCORDION_TRIGGER_EXPANDED = 'pe-2';

/** Inset focus ring for nav links (matches accordion triggers). */
export const SIDEBAR_NAV_ITEM_FOCUS =
  'outline-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-violet-500/45';

/** Prevents flex children from expanding the sidebar past its fixed width.
 * Use a single overflow value — mixing hidden/visible makes the other axis compute to auto and shows scrollbars. */
export const SIDEBAR_NAV_ROW_CLASS =
  'relative flex min-w-0 w-full max-w-full items-center overflow-hidden';

/** Collapsed rail — shared tile chrome (square idle → circle on hover). */
export const SIDEBAR_COLLAPSED_TILE_CHROME =
  'relative mx-auto flex shrink-0 items-center justify-center overflow-visible px-0 transition-[colors,border-radius,transform] duration-200 ease-out';

/** Single-icon collapsed links (Home, Inbox). */
export const SIDEBAR_COLLAPSED_TILE_BASE =
  SIDEBAR_COLLAPSED_TILE_CHROME + ' ' + SIDEBAR_NAV_ITEM_RADIUS + ' hover:rounded-full';

/** Expandable collapsed groups — match expanded group radius. */
export const SIDEBAR_COLLAPSED_HIERARCHY_RADIUS = SIDEBAR_NAV_GROUP_RADIUS;

/** Collapsed nav link tile — compact rail hit target. */
export const SIDEBAR_NAV_ITEM_COLLAPSED =
  SIDEBAR_COLLAPSED_TILE_BASE + ' h-10 w-10';

/** Primary top-level nav (Home, Task Inbox) — same hit target as menu tiles. */
export const SIDEBAR_NAV_ITEM_PRIMARY_COLLAPSED =
  SIDEBAR_COLLAPSED_TILE_BASE + ' h-10 w-10';

export const SIDEBAR_NAV_ITEM_PRIMARY_ROW = SIDEBAR_NAV_ITEM_EXPANDED_ROW;

export const SIDEBAR_NAV_ITEM_PRIMARY_ICON = 'h-4 w-4 shrink-0 stroke-[1.75]';

export const SIDEBAR_NAV_ITEM_PRIMARY_LABEL =
  'block min-w-0 flex-1 overflow-hidden text-ellipsis whitespace-nowrap text-start text-xs font-medium leading-normal';

/** Collapsed accordion tile — icon stacked above chevron; soft group radius. */
export const SIDEBAR_ACCORDION_COLLAPSED =
  SIDEBAR_COLLAPSED_TILE_CHROME +
  ' ' +
  SIDEBAR_COLLAPSED_HIERARCHY_RADIUS +
  ' h-11 w-10 flex-col justify-center gap-0 overflow-visible py-1 !gap-0 ' +
  '[&>div]:flex-none [&>div]:justify-center ' +
  '[&>svg:last-child]:relative [&>svg:last-child]:static [&>svg:last-child]:mt-0.5 ' +
  '[&>svg:last-child]:ms-0 [&>svg:last-child]:h-2 [&>svg:last-child]:w-2 [&>svg:last-child]:opacity-50 ' +
  '[&>svg:last-child]:transition-transform [&>svg:last-child]:duration-200 ' +
  'data-[state=open]:[&>svg:last-child]:rotate-180 data-[state=open]:[&>svg:last-child]:opacity-100 data-[state=open]:[&>svg:last-child]:text-slate-600 dark:data-[state=open]:[&>svg:last-child]:text-zinc-300';

/** Collapsed tile — active primary route (Home, Inbox). */
export const SIDEBAR_COLLAPSED_TILE_ACTIVE =
  `!rounded-full ${SIDEBAR_NAV_ITEM_ACTIVE}`;

/** Collapsed root accordion / flyout — active child; fully rounded. */
export const SIDEBAR_COLLAPSED_ROOT_ACTIVE =
  `!rounded-2xl ${SIDEBAR_NAV_ITEM_ACTIVE}`;

/** Collapsed tile — idle + hover. */
export const SIDEBAR_COLLAPSED_TILE_IDLE =
  'text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-zinc-200 dark:hover:bg-white/[0.07] dark:hover:text-white';

/** Collapsed tile — accordion open state; fully rounded (matches other rail tiles). */
export const SIDEBAR_COLLAPSED_TILE_OPEN =
  'data-[state=open]:rounded-2xl data-[state=open]:bg-slate-100 data-[state=open]:text-slate-800 data-[state=open]:shadow-none data-[state=open]:ring-1 data-[state=open]:ring-inset data-[state=open]:ring-violet-200/70 dark:data-[state=open]:bg-white/[0.08] dark:data-[state=open]:text-zinc-100 dark:data-[state=open]:ring-white/10';

/** Sidebar nav icons — menu, application, and schema items (collapsed + expanded). */
export const SIDEBAR_NAV_ICON = 'h-4 w-4 shrink-0 stroke-[1.75]';

export const SIDEBAR_COLLAPSED_ICON = SIDEBAR_NAV_ICON;
export const SIDEBAR_APP_SCHEMA_ICON = SIDEBAR_NAV_ICON;

/** Vertical rhythm between collapsed tiles — roomier for touch. */
export const SIDEBAR_COLLAPSED_STACK = 'space-y-1.5';

/**
 * @deprecated Collapsed groups use flyouts instead of inline shells.
 * Kept for any residual imports; do not use for new collapsed UI.
 */
export const SIDEBAR_COLLAPSED_APP_GROUP_OPEN =
  `relative z-10 ms-0.5 me-0 mb-1 box-border overflow-visible ${SIDEBAR_NAV_GROUP_CLIP} bg-slate-50/90 p-1.5 pe-1 shadow-none ring-1 ring-inset ring-slate-200/70 transition-all duration-300 ease-out dark:bg-white/[0.04] dark:ring-white/10`;

/** Collapsed nested accordion content — natural height (no max-height animation overlap). */
export const SIDEBAR_COLLAPSED_ACCORDION_CONTENT =
  'overflow-visible data-[state=closed]:animate-none data-[state=open]:animate-none';

/** Vertical stack for collapsed application groups — gap avoids margin-collapse with overflow parents. */
export const SIDEBAR_COLLAPSED_APP_GROUPS_STACK = 'flex flex-col items-center gap-1.5';

/** Nested trigger inside an open collapsed group — no outer tile chrome. */
export const SIDEBAR_COLLAPSED_GROUP_TRIGGER_NESTED =
  'relative mx-auto flex h-11 w-full min-w-0 max-w-full shrink-0 flex-col items-center justify-center gap-0 overflow-visible rounded-2xl border-0 bg-transparent px-0 py-1 shadow-none !gap-0 ' +
  '[&>div]:flex-none [&>div]:justify-center ' +
  '[&>svg:last-child]:relative [&>svg:last-child]:static [&>svg:last-child]:mt-0.5 ' +
  '[&>svg:last-child]:ms-0 [&>svg:last-child]:h-2 [&>svg:last-child]:w-2 [&>svg:last-child]:opacity-70 ' +
  '[&>svg:last-child]:transition-transform [&>svg:last-child]:duration-200 ' +
  'data-[state=open]:[&>svg:last-child]:rotate-180 text-slate-600 transition-colors duration-200 ease-out hover:bg-slate-200/70 dark:text-zinc-300 dark:hover:bg-zinc-700/40 data-[state=open]:bg-transparent data-[state=open]:text-slate-800 dark:data-[state=open]:text-zinc-100';

/** Nested schema row inside an open collapsed group. */
export const SIDEBAR_COLLAPSED_SCHEMA_NESTED =
  'mx-auto flex h-10 w-10 items-center justify-center rounded-full border-0 bg-transparent shadow-none transition-[colors,border-radius] duration-200 ease-out';

export const SIDEBAR_COLLAPSED_SCHEMA_NESTED_ACTIVE =
  `!rounded-full ${SIDEBAR_NAV_ITEM_ACTIVE}`;

export const SIDEBAR_COLLAPSED_SCHEMA_NESTED_IDLE =
  'text-slate-500 hover:bg-slate-100 hover:text-slate-800 dark:text-zinc-400 dark:hover:bg-zinc-700 dark:hover:text-zinc-200';

/** Collapsed rail — group icon that opens a labeled flyout (not an inline truncated stack). */
export const SIDEBAR_COLLAPSED_FLYOUT_TRIGGER =
  SIDEBAR_COLLAPSED_TILE_BASE +
  ' h-10 w-10 border-0 shadow-none ' +
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-violet-500/45';

export const SIDEBAR_COLLAPSED_FLYOUT_TRIGGER_OPEN =
  'bg-slate-100 text-slate-800 ring-1 ring-inset ring-slate-200/80 dark:bg-white/[0.08] dark:text-zinc-100 dark:ring-white/10';

/** Popover panel for collapsed group children — labeled rows beside the rail. */
export const SIDEBAR_COLLAPSED_FLYOUT_CONTENT =
  'z-[10150] w-[min(18rem,calc(100vw-4.5rem))] rounded-2xl border border-slate-200/80 bg-white/95 p-2 text-slate-900 shadow-[0_16px_40px_-24px_rgba(15,23,42,0.35)] outline-none ' +
  'dark:border-white/[0.08] dark:bg-[#141416] dark:text-zinc-100 dark:shadow-[0_18px_44px_-28px_rgba(0,0,0,0.65)]';

export const SIDEBAR_COLLAPSED_FLYOUT_HEADER =
  'truncate px-2.5 pb-1.5 pt-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-500 dark:text-zinc-400';

export const SIDEBAR_COLLAPSED_FLYOUT_LIST =
  'flex max-h-[min(24rem,70vh)] flex-col gap-0.5 overflow-y-auto overscroll-contain';
export const SIDEBAR_NAV_LABEL_TRUNCATE =
  'block min-w-0 flex-1 overflow-hidden text-ellipsis whitespace-nowrap text-start text-xs font-medium leading-normal';

/**
 * Label row that may include a trailing icon (draft, etc.).
 * Truncation lives on the inner text span — never on this flex container.
 */
export const SIDEBAR_NAV_LABEL_ROW =
  'flex min-w-0 flex-1 items-center gap-1 overflow-hidden text-start text-xs font-medium leading-normal';

export const SIDEBAR_NAV_LABEL_TEXT =
  'block min-w-0 flex-1 overflow-hidden text-ellipsis whitespace-nowrap leading-normal';

/** Application / nested group labels — same size as menu item links. */
export const SIDEBAR_NAV_GROUP_LABEL_TRUNCATE =
  'block min-w-0 flex-1 overflow-hidden text-ellipsis whitespace-nowrap text-start text-xs font-medium leading-normal';

/** Top-level accordion header label (Menu, Applications) — no flex-grow so text sits at start beside the icon. */
export const SIDEBAR_ACCORDION_HEADER_LABEL =
  'block min-w-0 overflow-hidden text-ellipsis whitespace-nowrap text-start text-xs font-medium leading-normal';

export const SIDEBAR_SEARCH_INPUT =
  'border border-slate-300/90 bg-white text-slate-900 shadow-[0_1px_2px_rgba(15,23,42,0.06),inset_0_1px_0_rgba(255,255,255,0.9)] placeholder:text-slate-400 ' +
  'ring-1 ring-inset ring-slate-900/[0.04] ' +
  'focus-visible:border-violet-400 focus-visible:ring-2 focus-visible:ring-violet-400/35 focus-visible:shadow-[0_0_0_3px_rgba(139,92,246,0.12)] ' +
  'dark:border-white/15 dark:bg-zinc-800/90 dark:text-zinc-50 dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.06)] dark:placeholder:text-zinc-500 dark:ring-white/5 ' +
  'dark:focus-visible:border-violet-400/50 dark:focus-visible:ring-violet-400/30';

export const SIDEBAR_HIGHLIGHT_CLASS =
  'rounded-sm bg-violet-200/80 px-0.5 font-bold text-slate-950 dark:bg-violet-500/30 dark:text-white';

export const SIDEBAR_TOOLTIP_CLASS =
  'border-slate-200 bg-white text-slate-900 shadow-md dark:border-white/10 dark:bg-[#1a1a1d] dark:text-zinc-100';

/** Collapse/expand control — same tile chrome as Home. */
export const SIDEBAR_TOGGLE_BUTTON_CLASS =
  SIDEBAR_NAV_ITEM_PRIMARY_COLLAPSED +
  ' min-h-11 min-w-11 p-0 shadow-none active:scale-100 ' +
  SIDEBAR_COLLAPSED_TILE_IDLE;

/**
 * Brand header card — same night charcoal + aurora as InsightHero in light and dark.
 * Do not invert for light mode.
 */
export const SIDEBAR_BRAND_CARD_CLASS =
  `${AURORA_NIGHT_BAND_SHELL_CLASS} ${AURORA_NIGHT_BAND_WASH_BEFORE_CLASS}`;

/** Soft footer / status wells inside the tray. */
export const SIDEBAR_FOOTER_WELL_CLASS =
  'rounded-2xl border border-slate-200/70 bg-slate-50/90 dark:border-white/[0.07] dark:bg-white/[0.03]';
