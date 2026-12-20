import { cn } from '@/lib/utils';

/**
 * Segmented toolbar icon hover — solid chip lift + press.
 * Shared by ViewSwitcher, HierarchyExpandCollapseControls, HierarchyActionsMenu.
 */
export const TOOLBAR_ICON_MOTION = cn(
  'transition-[background-color,color,box-shadow,transform] duration-150 ease-out',
  'active:scale-[0.92] motion-reduce:transition-colors motion-reduce:active:scale-100',
);

export const TOOLBAR_ICON_IDLE_HOVER = cn(
  TOOLBAR_ICON_MOTION,
  'bg-transparent text-slate-500 shadow-none',
  'hover:bg-white hover:text-slate-900 hover:shadow-sm',
  'dark:text-zinc-400 dark:hover:bg-white/15 dark:hover:text-zinc-50',
);

export const TOOLBAR_ICON_SELECTED_HOVER = cn(
  TOOLBAR_ICON_MOTION,
  'bg-slate-900 text-white shadow-none ring-1 ring-inset ring-white/15',
  'hover:bg-slate-800 hover:text-white hover:shadow-md',
  'dark:bg-zinc-950 dark:text-white dark:ring-white/20 dark:hover:bg-zinc-900',
);
