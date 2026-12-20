/** Shared format options for `formatFieldValue` — kept in a leaf module to avoid import cycles. */

export type FormatFieldValueOptions = {
  /** Read-only barcode receipt: collapsed in tables/cards; expanded on detail/info views. */
  barcodeInitialCollapsed?: boolean;
  /** Read-only: click summary to open full scrollable/searchable results dialog. */
  barcodeOpenInDialog?: boolean;
  /**
   * AI response fields: when true (default), show a button that opens AiBuilderResponse in a dialog.
   * Set false on detail/info views for inline rendering.
   */
  aiResponseCompact?: boolean;
  /** Print/static views: due date fields show the date only (no relative distance or countdown). */
  omitDueDateDistance?: boolean;
  /** Print/static views: badges as plain text; date/datetime values without calendar/clock icons. */
  renderBadgesAsPlainText?: boolean;
  /** Print/static views: formula fields show the value only (no calculator / view-formula control). */
  hideFormulaCalculator?: boolean;
  /**
   * Key-value fields: when true (default in tables/cards), show the view/edit button only;
   * when false (detail/info and print), render the full key-value list inline.
   */
  keyValueCompact?: boolean;
  /**
   * When compact, also show the field label beside the button (list/grid cards).
   * Tables keep button-only because the column header already names the field.
   */
  keyValueCompactShowLabel?: boolean;
  /**
   * When true (legacy per-field wrap), wrap inline key-value content in a collapsed accordion.
   * Prefer card-level grouping instead for list/grid views.
   */
  keyValueInAccordion?: boolean;
  /** Key-value checklist layout: `table` (compact grid) or `card` (stacked pairs, card instances). */
  keyValueDensity?: 'table' | 'card';
  /**
   * When density is `table`: `default` uses zebra striping and filled backgrounds;
   * `minimal` keeps borders, uses transparent backgrounds, and drops zebra (info card / print).
   */
  keyValueTableVariant?: 'default' | 'minimal';
  /** Print/static views: key-value fields show values only (no edit / view dialog trigger). */
  hideKeyValueEditor?: boolean;
  /**
   * Key-value dialog: force view (read-only) mode even when the caller has schema edit ACL.
   * Process-flow step locks and field `readonly` are still applied inside the cell.
   */
  keyValueViewMode?: boolean;
  /** List/card/table: render nothing when key-value data is empty. */
  hideEmptyKeyValue?: boolean;
  /** Read-only slider fields: `table` (compact) or `card` (detail/info views). */
  sliderDensity?: 'table' | 'card';
  /**
   * Print/static views: sliders and ratings as plain text (value + threshold caption),
   * not progress bars / star widgets.
   */
  preferPlainMetricValues?: boolean;
  /**
   * Print/static views: textarea / markdown show full content inline (no preview drawer).
   */
  expandLongTextInCell?: boolean;
  /**
   * Whiteboard / whiteboard-scene fields: when true, render WhiteboardViewer inline
   * (detail/info + print). Default false shows a button that opens a viewer dialog.
   */
  whiteboardInlineViewer?: boolean;
  /**
   * Image / file / signature-pad thumbnails: Tailwind classes for the `<img>`
   * (e.g. `max-h-40` on detail/info cards, `max-h-12` in tables).
   */
  imageImgClassName?: string;
};

/** Table rows: summary only; expand key-value via dialog. */
export const COMPACT_BARCODE_DISPLAY_OPTIONS: FormatFieldValueOptions = {
  barcodeInitialCollapsed: true,
  barcodeOpenInDialog: true,
  aiResponseCompact: true,
  keyValueCompact: true,
  hideEmptyKeyValue: true,
};

/** List and grid cards: key-value rows as label + button; card groups them under Details. */
export const LIST_CARD_FIELD_DISPLAY_OPTIONS: FormatFieldValueOptions = {
  barcodeInitialCollapsed: true,
  barcodeOpenInDialog: true,
  aiResponseCompact: true,
  keyValueCompact: true,
  keyValueCompactShowLabel: true,
  keyValueInAccordion: false,
  keyValueDensity: 'table',
  hideEmptyKeyValue: true,
};

/** Dynamic card dialog preview: inline field values like detail/info views. */
export const DIALOG_CARD_FIELD_DISPLAY_OPTIONS: FormatFieldValueOptions = {
  barcodeInitialCollapsed: true,
  barcodeOpenInDialog: true,
  aiResponseCompact: false,
  keyValueCompact: false,
  keyValueDensity: 'table',
  keyValueTableVariant: 'minimal',
  hideKeyValueEditor: true,
  sliderDensity: 'card',
  whiteboardInlineViewer: true,
  imageImgClassName: 'max-h-40 max-w-full',
};

/** Schema print pages: static field values suitable for paper/PDF. */
export const PRINT_FIELD_VALUE_OPTIONS: FormatFieldValueOptions = {
  ...COMPACT_BARCODE_DISPLAY_OPTIONS,
  omitDueDateDistance: true,
  hideFormulaCalculator: true,
  keyValueCompact: false,
  keyValueDensity: 'table',
  keyValueTableVariant: 'minimal',
  hideKeyValueEditor: true,
  preferPlainMetricValues: true,
  expandLongTextInCell: true,
  whiteboardInlineViewer: true,
};
