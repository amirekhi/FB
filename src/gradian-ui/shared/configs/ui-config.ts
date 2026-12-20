// UI Configuration

export interface WebpageAnimationConfig {
  /** Gap between staggered children (ms). */
  STAGGER_MS: number;
  /** Delay before the first staggered child (ms). */
  STAGGER_DELAY_MS: number;
  /** Per-item stagger motion duration (ms). */
  STAGGER_DURATION_MS: number;
  /** PitchScrollReveal duration — default variant (ms). */
  REVEAL_DURATION_MS: number;
  /** PitchScrollReveal duration — title variant (ms). */
  REVEAL_TITLE_DURATION_MS: number;
  /** PitchScrollReveal duration — soft variant (ms). */
  REVEAL_SOFT_DURATION_MS: number;
  /** Default nested reveal delay (feature visuals, secondary blocks) in ms. */
  REVEAL_NESTED_DELAY_MS: number;
  /**
   * Fraction of the element that must be visible before reveal starts (0–1).
   * Lower = starts sooner while scrolling in.
   */
  REVEAL_IN_VIEW_AMOUNT: number;
  /**
   * Bottom IntersectionObserver rootMargin as a % of the scrollport.
   * Lower = trigger earlier (less “wait until centered”).
   */
  REVEAL_MARGIN_BOTTOM_PCT: number;
  /** Same idea for stagger groups. */
  STAGGER_MARGIN_BOTTOM_PCT: number;
}

export interface UIConfig {
  HOME_URL: string;
  CARD_INDEX_DELAY: {
    STEP: number;
    MAX: number;
    SKELETON_MAX: number;
  };
  /**
   * Scroll-in / stagger timing for dynamic webpages and intro pitch surfaces
   * (`PitchScrollReveal`, `PitchStaggerGroup`).
   */
  WEBPAGE_ANIMATION: WebpageAnimationConfig;
  /** Entity keys shown on detail pages when present on data but not defined on the schema. */
  ALLOWED_METADATA_KEYS_IN_DETAIL_PAGE: readonly string[];
  /**
   * User-role ids that mean “all tenant members” for process-activity assignee pickers.
   * When an activity references any of these roles, the users picker loads the full users schema
   * without HAS_MEMBER relation filtering.
   */
  ALL_MEMBERS_USER_ROLE_ID: readonly string[];
  /** Gradian system user id for process-flow engine assignments (timeline "Assigned by"). */
  PROCESS_FLOW_SYSTEM_USER_ID: string;
}

/** Tailwind text-size class for form input values, list items, and similar control text. */
export const FONT_SIZE_FOR_TEXTS = 'text-sm';

/** Tailwind file-input text-size variant paired with {@link FONT_SIZE_FOR_TEXTS}. */
export const FONT_SIZE_FOR_FILE_TEXTS = 'file:text-sm';

/** Tailwind text-size for read-only table/card cell values (text, textarea, number, etc.). */
/** `text-xs` line-height (1rem) clips Estedad Persian/Arabic descenders (ی، ن، ر). */
export const TABLE_CELL_FONT_SIZE = 'text-xs leading-relaxed';

/** Read-only table/card cell value text (field-formatters, TableBody previews). */
export const TABLE_CELL_VALUE_CLASSES = `${TABLE_CELL_FONT_SIZE} text-slate-700 dark:text-slate-300 leading-relaxed w-full block`;

/** Inline cell value text without block layout. */
export const TABLE_CELL_VALUE_INLINE_CLASSES = `${TABLE_CELL_FONT_SIZE} text-slate-700 dark:text-slate-300 leading-relaxed`;

/** Empty / placeholder dash in table cells. */
export const TABLE_CELL_EMPTY_CLASSES = `${TABLE_CELL_FONT_SIZE} text-slate-400 w-full block`;

export const TABLE_CELL_EMPTY_INLINE_CLASSES = `${TABLE_CELL_FONT_SIZE} text-slate-400`;

/** Monospace values (API keys, JSON snippets, codes). */
export const TABLE_CELL_MONO_CLASSES = `${TABLE_CELL_FONT_SIZE} font-mono text-slate-700 dark:text-slate-300 w-full block`;

/** Expandable preview links in cells ("Show more", JSON view, etc.). */
export const TABLE_CELL_LINK_CLASSES = `${TABLE_CELL_FONT_SIZE} text-slate-700 hover:text-slate-900 dark:text-slate-300 dark:hover:text-slate-100 underline font-medium`;

/** List / checklist column body text. */
export const TABLE_CELL_LIST_CLASSES = `${TABLE_CELL_FONT_SIZE} text-slate-700 dark:text-slate-300 w-full min-w-56`;

/** Numeric, currency, and other nowrap cell values. */
export const TABLE_CELL_NOWRAP_VALUE_CLASSES = `${TABLE_CELL_FONT_SIZE} text-slate-700 dark:text-slate-300 whitespace-nowrap w-full block`;

/** Muted monospace cell values (password mask, secondary codes). */
export const TABLE_CELL_MUTED_MONO_CLASSES = `${TABLE_CELL_FONT_SIZE} font-mono text-slate-600 dark:text-slate-400 w-full block`;

/**
 * Disabled surface for value-bearing form controls (inputs, textareas, selects, pickers).
 * Prefer a muted background over heavy opacity so values stay readable in light and dark mode.
 */
export const FORM_CONTROL_DISABLED_SURFACE_CLASSES =
  'disabled:cursor-not-allowed disabled:opacity-90 disabled:bg-slate-100 disabled:text-slate-800 disabled:placeholder:text-slate-500 dark:disabled:bg-[#18141f] dark:disabled:text-slate-200 dark:disabled:placeholder:text-slate-400';

/**
 * Unified form input base classes: height, background, border, disabled, focus, and text/placeholder.
 * Use this (or baseInputClasses from field-styles) for all text-like inputs for consistent appearance.
 */
/** Shared focus treatment for form controls — quiet slate / soft violet edge. */
export const FORM_FOCUS_RING_CLASSES =
  'focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-violet-300/45 focus-visible:ring-offset-1 focus-visible:border-violet-400/50 dark:focus-visible:ring-violet-400/30 dark:focus-visible:border-violet-400/40';

export const FORM_FOCUS_RING_OPEN_CLASSES =
  'focus:outline-none focus:ring-1 focus:ring-violet-300/45 dark:focus:ring-violet-400/30 focus:ring-offset-1 focus:border-violet-400/50 dark:focus:border-violet-400/40 data-[state=open]:outline-none data-[state=open]:ring-1 data-[state=open]:ring-violet-300/45 dark:data-[state=open]:ring-violet-400/30 data-[state=open]:ring-offset-1 data-[state=open]:border-violet-400/50 dark:data-[state=open]:border-violet-400/40';

/**
 * Neutral charcoal stack for dark chrome (shell / sidebar / FormModal).
 * Achromatic — no purple cast. Keep hex literals in class strings (Tailwind JIT).
 * Interface stays ~90–95% neutral; accent stays on actions only.
 */
export const DARK_BG_CANVAS = '#09090b';
export const DARK_BG_RAISED = '#111113';
export const DARK_BG_RECESSED = '#161618';
export const DARK_BG_ELEVATED = '#1a1a1d';
export const DARK_BG_ACTIVE = '#222226';
export const DARK_BG_BRAND = '#0e0e10';

export const FORM_INPUT_BASE_CLASSES =
  `w-full h-10 box-border direction-auto leading-none px-3 py-0 border rounded-2xl border-slate-300/90 bg-white ${FONT_SIZE_FOR_TEXTS} text-slate-900 ring-offset-background placeholder:text-slate-400 transition-colors ${FORM_FOCUS_RING_CLASSES} dark:border-white/10 dark:bg-[#111113] dark:text-slate-200 dark:placeholder:text-slate-500 dark:ring-offset-[#111113] ${FORM_CONTROL_DISABLED_SURFACE_CLASSES}`;

/**
 * Same style idea as form inputs but for textarea: no min-height (use rows), same border/bg/disabled/focus.
 */
export const FORM_TEXTAREA_BASE_CLASSES =
  `w-full direction-auto leading-relaxed px-3 py-2 border rounded-2xl border-slate-300/90 bg-white ${FONT_SIZE_FOR_TEXTS} text-slate-900 ring-offset-background placeholder:text-slate-400 transition-colors ${FORM_FOCUS_RING_CLASSES} dark:border-white/10 dark:bg-[#111113] dark:text-slate-300 dark:placeholder:text-slate-500 dark:ring-offset-[#111113] ${FORM_CONTROL_DISABLED_SURFACE_CLASSES}`;

/**
 * Select/combobox trigger: same border, bg, disabled, focus ring as inputs, plus open state and cursor.
 */
export const FORM_SELECT_TRIGGER_BASE_CLASSES =
  `w-full rounded-2xl border border-slate-300/90 dark:border-white/10 bg-white ${FONT_SIZE_FOR_TEXTS} leading-none text-slate-900 dark:bg-[#111113] dark:text-slate-300 placeholder:text-slate-400 dark:placeholder:text-slate-500 [&_[data-placeholder]]:text-slate-400 dark:[&_[data-placeholder]]:text-slate-500 ring-offset-background dark:ring-offset-[#111113] transition-colors ${FORM_FOCUS_RING_OPEN_CLASSES} cursor-pointer ${FORM_CONTROL_DISABLED_SURFACE_CLASSES}`;

/**
 * Shared disabled state for form controls (Toggle, ToggleGroup, etc.) – same idea as input disabled.
 */
export const FORM_FIELD_DISABLED_CLASSES =
  'disabled:cursor-not-allowed disabled:opacity-80 disabled:pointer-events-none';

/**
 * Form container with same border radius and border style as TextInput, but alternate (muted) background.
 * Use for ToggleGroup, PopupPicker list area, and similar form-like containers.
 */
export const FORM_CONTAINER_ALT_BG_CLASSES =
  'rounded-2xl border border-slate-300/90 dark:border-white/10 bg-slate-50 dark:bg-[#161618] text-slate-900 dark:text-slate-300 ring-offset-background transition-colors';

/**
 * Shared modal / dialog / drawer panel surface (DialogContent, Modal, DrawerDialog,
 * task-inbox filter, sticky note, dynamic card). Quiet opaque shell — no purple glow.
 * Keep fills fully opaque so underlying page content never bleeds through.
 */
export const DIALOG_SURFACE_CLASSES =
  'border border-slate-200/80 bg-white opacity-100 shadow-[0_10px_28px_-18px_rgba(15,23,42,0.22)] dark:border-white/[0.08] dark:bg-[#111113] dark:opacity-100 dark:shadow-none';

/** Task-inbox tray radius — drawers, dialogs, and list shells. */
export const SURFACE_RADIUS_CLASS = 'rounded-[1.75rem]';
export const SURFACE_RADIUS_CLASS_IMPORTANT = '!rounded-[1.75rem]';
export const SURFACE_RADIUS_TOP_CLASS = 'rounded-t-[1.75rem]';
export const SURFACE_RADIUS_TOP_CLASS_IMPORTANT = '!rounded-t-[1.75rem]';

/**
 * Whole-page shell background (behind sidebar + floating main).
 * One canvas everywhere — gaps, gutters, and tray backs must match.
 * Dark uses near-black so floating trays read as raised neutrals.
 */
export const APP_SHELL_BACKGROUND_CLASSES =
  'bg-zinc-200 dark:bg-[#09090b] print:bg-white';

/** Viewport-locked routes (chat, etc.) — identical to the shell canvas. */
export const APP_PAGE_CANVAS_BACKGROUND_CLASSES = APP_SHELL_BACKGROUND_CLASSES;

/**
 * Floating main / sidebar tray fill — matches dialog raised surface.
 */
export const APP_FLOATING_PANEL_SURFACE_CLASSES =
  'border border-slate-200/70 bg-white/95 shadow-[0_10px_28px_-24px_rgba(15,23,42,0.14)] dark:border-white/[0.07] dark:bg-[#111113] dark:shadow-[inset_0_1px_0_rgb(255_255_255_/0.04)]';

/** Header / footer hairline for dialogs using {@link DIALOG_SURFACE_CLASSES}. */
export const DIALOG_SECTION_DIVIDER_CLASSES = 'border-slate-200/70 dark:border-white/[0.07]';

// Default UI configuration
const defaultUIConfig: UIConfig = {
  HOME_URL: '/apps',
  CARD_INDEX_DELAY: {
    STEP: 0.05,
    MAX: 0.4,
    SKELETON_MAX: 0.25,
  },
  WEBPAGE_ANIMATION: {
    STAGGER_MS: 28,
    STAGGER_DELAY_MS: 6,
    STAGGER_DURATION_MS: 260,
    REVEAL_DURATION_MS: 480,
    REVEAL_TITLE_DURATION_MS: 560,
    REVEAL_SOFT_DURATION_MS: 400,
    REVEAL_NESTED_DELAY_MS: 20,
    REVEAL_IN_VIEW_AMOUNT: 0.12,
    REVEAL_MARGIN_BOTTOM_PCT: 6,
    STAGGER_MARGIN_BOTTOM_PCT: 4,
  },
  ALLOWED_METADATA_KEYS_IN_DETAIL_PAGE: [
    'isPublished',
    'publishedAt',
    'flowDefinitionVersion',
    'flowDefinitionKey',
  ],
  ALL_MEMBERS_USER_ROLE_ID: ['01KBSTF0BYDZ82KH018CM2EPWV'],
  PROCESS_FLOW_SYSTEM_USER_ID: '01KBF8N88CG4YPK6VDNQAE420Z',
};

// Load configuration (can be extended with environment variable overrides if needed)
function loadUIConfig(): UIConfig {
  return { ...defaultUIConfig };
}

export const UI_PARAMS = loadUIConfig();

/** Keys eligible for the detail-page Metadata sidebar card (see `UI_PARAMS`). */
export const ALLOWED_METADATA_KEYS_IN_DETAIL_PAGE =
  UI_PARAMS.ALLOWED_METADATA_KEYS_IN_DETAIL_PAGE;

export const ALL_MEMBERS_USER_ROLE_ID = UI_PARAMS.ALL_MEMBERS_USER_ROLE_ID;

// Common URLs (derived from UI_PARAMS)
export const URL_HOME: string = UI_PARAMS.HOME_URL;

