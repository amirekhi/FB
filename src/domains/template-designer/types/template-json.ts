import { z } from 'zod';

export const TEMPLATE_BLOCK_TYPES = [
  'section-heading',
  'section-content',
  'checklist-group',
  'target-schema',
  'link-to-record',
  'dashboard-component',
  'ui-viewer',
  'mermaid-viewer',
  'analytics-viewer',
  'title-page',
  'cover-page',
  'toc',
  'empty-page',
  'page-break',
  'data-table',
  'signature',
  'divider',
  'spacer',
  'doc-brand',
  'meta-grid',
  'status-banner',
  'letter-template',
] as const;

export type TemplateBlockType = (typeof TEMPLATE_BLOCK_TYPES)[number];

export const TARGET_FILL_MODES = ['create', 'picker'] as const;
export type TargetFillMode = (typeof TARGET_FILL_MODES)[number];

/** Normalize legacy `multi` (and unknown values) to a supported fill mode. */
export function normalizeTargetFillMode(raw: unknown): TargetFillMode {
  if (raw === 'picker' || raw === 'multi') return 'picker';
  return 'create';
}

export const DIVIDER_STYLES = ['hairline', 'rule', 'thick', 'dashed'] as const;
export type DividerStyle = (typeof DIVIDER_STYLES)[number];

export const BANNER_TONES = ['warn', 'info', 'danger'] as const;
export type BannerTone = (typeof BANNER_TONES)[number];

/** Plain string or `[{ en: "…" }, { fa: "…" }]` translation array. */
export const localizedTemplateTextSchema = z.union([
  z.string(),
  z.array(z.record(z.string(), z.string())),
]);

export const META_GRID_LAYOUTS = ['cards', 'table'] as const;
export type MetaGridLayout = (typeof META_GRID_LAYOUTS)[number];

export const META_GRID_BORDER_STYLES = ['none', 'thin', 'medium', 'thick'] as const;
export type MetaGridBorderStyle = (typeof META_GRID_BORDER_STYLES)[number];

export const META_GRID_TEXT_ALIGNS = ['start', 'center', 'end'] as const;
export type MetaGridTextAlign = (typeof META_GRID_TEXT_ALIGNS)[number];

export const META_GRID_VERTICAL_ALIGNS = ['top', 'middle', 'bottom'] as const;
export type MetaGridVerticalAlign = (typeof META_GRID_VERTICAL_ALIGNS)[number];

export const META_GRID_DIRECTIONS = ['ltr', 'rtl', 'auto'] as const;
export type MetaGridDirection = (typeof META_GRID_DIRECTIONS)[number];

export const META_GRID_VALUE_TYPES = ['text', 'number'] as const;
export type MetaGridValueType = (typeof META_GRID_VALUE_TYPES)[number];

export const META_GRID_NUMBER_STYLES = ['decimal', 'currency', 'percent'] as const;
export type MetaGridNumberStyle = (typeof META_GRID_NUMBER_STYLES)[number];

export const META_GRID_WRITING_MODES = ['horizontal', 'vertical-rl'] as const;
export type MetaGridWritingMode = (typeof META_GRID_WRITING_MODES)[number];

export const metaGridNumberFormatSchema = z.object({
  style: z.enum(META_GRID_NUMBER_STYLES).optional(),
  locale: z.string().optional(),
  minimumFractionDigits: z.number().int().min(0).max(20).optional(),
  maximumFractionDigits: z.number().int().min(0).max(20).optional(),
  currency: z.string().optional(),
  useGrouping: z.boolean().optional(),
});

export const metaGridCellStyleSchema = z.object({
  borderTop: z.enum(META_GRID_BORDER_STYLES).optional(),
  borderRight: z.enum(META_GRID_BORDER_STYLES).optional(),
  borderBottom: z.enum(META_GRID_BORDER_STYLES).optional(),
  borderLeft: z.enum(META_GRID_BORDER_STYLES).optional(),
  borderColor: z.string().optional(),
  textAlign: z.enum(META_GRID_TEXT_ALIGNS).optional(),
  verticalAlign: z.enum(META_GRID_VERTICAL_ALIGNS).optional(),
  direction: z.enum(META_GRID_DIRECTIONS).optional(),
  fontFamily: z.string().optional(),
  fontSize: z.number().positive().max(72).optional(),
  fontWeight: z.enum(['normal', 'bold']).optional(),
  labelFontSize: z.number().positive().max(72).optional(),
  padding: z.number().min(0).max(48).optional(),
  background: z.string().optional(),
  writingMode: z.enum(META_GRID_WRITING_MODES).optional(),
  /** Minimum cell size in pt (useful for blank spacer cells). */
  minWidth: z.number().min(0).max(800).optional(),
  minHeight: z.number().min(0).max(800).optional(),
});

/** Cards-mode key/value item (legacy "LABEL|value" strings still accepted). */
export const metaGridItemSchema = z.union([
  z.string(),
  z.object({
    key: localizedTemplateTextSchema,
    value: localizedTemplateTextSchema,
    /**
     * Nested template blocks rendered inside this meta-grid cell.
     * Stored loosely to avoid a circular Zod dependency with templateBlockSchema.
     */
    blocks: z.array(z.any()).optional(),
  }),
]);

/** Nested layout grid inside a meta-grid cell (rows stored loosely to allow recursion). */
export const metaGridNestedGridSchema = z.object({
  columnCount: z.number().int().min(1).max(24),
  rows: z.array(
    z.object({
      id: z.string().min(1),
      cells: z.array(z.any()),
    }),
  ),
});

/** Table-mode layout cell (merge/split + chrome + optional nested blocks / inner grid). */
export const metaGridCellSchema = z.object({
  id: z.string().min(1),
  colSpan: z.number().int().min(1).max(24).optional(),
  rowSpan: z.number().int().min(1).max(48).optional(),
  key: localizedTemplateTextSchema.optional(),
  value: localizedTemplateTextSchema.optional(),
  valueType: z.enum(META_GRID_VALUE_TYPES).optional(),
  numberFormat: metaGridNumberFormatSchema.optional(),
  blocks: z.array(z.any()).optional(),
  style: metaGridCellStyleSchema.optional(),
  /** Subdivide this cell into its own columns × rows layout. */
  nestedGrid: metaGridNestedGridSchema.optional(),
});

export const metaGridRowSchema = z.object({
  id: z.string().min(1),
  cells: z.array(metaGridCellSchema),
});

export type MetaGridNumberFormat = z.infer<typeof metaGridNumberFormatSchema>;
export type MetaGridCellStyle = z.infer<typeof metaGridCellStyleSchema>;
export type MetaGridNestedGrid = z.infer<typeof metaGridNestedGridSchema>;
export type MetaGridCell = z.infer<typeof metaGridCellSchema>;
export type MetaGridRow = z.infer<typeof metaGridRowSchema>;

export const templateBlockConfigSchema = z
  .object({
    level: z.number().int().min(1).max(5).optional(),
    text: localizedTemplateTextSchema.optional(),
    markdown: z.string().optional(),
    checklistGroupId: z.string().nullable().optional(),
    /** Optional display title cached when picking a checklist group. */
    checklistGroupTitle: z.string().nullable().optional(),
    /** Signature / checklist: allow repeating (multi) instances. */
    allowMulti: z.boolean().optional(),
    schemaId: z.string().optional(),
    /**
     * Link-to-record block: same markdown as MarkdownEditor insert
     * (`[Label](gradian:schemaId:entityId)`), space-joined.
     */
    entityLinks: z
      .union([
        z.string(),
        z.array(
          z.union([
            z.string(),
            z.object({
              schemaId: z.string(),
              entityId: z.string(),
            }),
          ]),
        ),
      ])
      .optional(),
    /**
     * Dashboard-component block: fence body or `/render/dashboard/{id}/{componentId}` path
     * (same as MarkdownEditor dashboard insert).
     */
    dashboardEmbed: z.string().optional(),
    dashboardId: z.string().optional(),
    componentId: z.string().optional(),
    /**
     * UI / Mermaid / Analytics viewer blocks: fence body (YAML or Mermaid source)
     * without the wrapping ``` fence — same as ui/components sample editors.
     */
    source: z.string().optional(),
    /** `multi` kept for legacy templates; prefer {@link normalizeTargetFillMode}. */
    mode: z.enum(['create', 'picker', 'multi']).optional(),
    fieldNames: z.array(z.string()).optional(),
    subtitle: localizedTemplateTextSchema.optional(),
    description: localizedTemplateTextSchema.optional(),
    imageUrl: z.string().optional(),
    orgLines: z.array(z.string()).optional(),
    autoFromHeadings: z.boolean().optional(),
    tocEntries: z.array(z.string()).optional(),
    /**
     * Data-table columns. Prefer objects with translated `label`.
     * Legacy: `string[]` column titles still accepted.
     */
    columns: z
      .array(
        z.union([
          z.string(),
          z.object({
            id: z.string().optional(),
            label: localizedTemplateTextSchema.optional(),
            key: localizedTemplateTextSchema.optional(),
            name: localizedTemplateTextSchema.optional(),
          }),
        ]),
      )
      .optional(),
    /** @deprecated Prefer `data` rows with `cells`. */
    minRows: z.number().int().min(1).max(50).optional(),
    /** Spreadsheet body: one object per row, values keyed by column id. */
    data: z
      .array(
        z.object({
          id: z.string().optional(),
          cells: z.record(z.string(), z.union([z.string(), z.number(), z.boolean()])).optional(),
        }),
      )
      .optional(),
    /**
     * @deprecated Prefer `columns` + `data`.
     * Legacy fixed key/value rows for data-table (JSON).
     */
    rows: z
      .array(
        z.object({
          id: z.string().optional(),
          key: z.string(),
          value: z.string(),
        }),
      )
      .optional(),
    /**
     * When false (default for data-table / markdown), content is fixed template data.
     * When true, fill mode may edit the content.
     */
    editable: z.boolean().optional(),
    roles: z.array(z.string()).optional(),
    /** divider */
    style: z.enum(DIVIDER_STYLES).optional(),
    /** spacer height in px */
    height: z.number().int().min(4).max(240).optional(),
    /** doc-brand / cover */
    brandLine: localizedTemplateTextSchema.optional(),
    classification: localizedTemplateTextSchema.optional(),
    classificationNote: localizedTemplateTextSchema.optional(),
    showLogo: z.boolean().optional(),
    footerLeft: localizedTemplateTextSchema.optional(),
    footerCenter: localizedTemplateTextSchema.optional(),
    footerRight: localizedTemplateTextSchema.optional(),
    /** meta-grid cards mode: key/value rows (legacy "LABEL|value" strings still accepted) */
    items: z.array(metaGridItemSchema).optional(),
    /** meta-grid: cards (legacy) or table (layout report) */
    layout: z.enum(META_GRID_LAYOUTS).optional(),
    /** meta-grid table: number of columns (avoids clashing with data-table `columns`) */
    columnCount: z.number().int().min(1).max(24).optional(),
    /** meta-grid table: optional column width weights */
    columnWidths: z.array(z.number().positive()).optional(),
    /** meta-grid table: row/cell layout (avoids clashing with data-table `rows`) */
    gridRows: z.array(metaGridRowSchema).optional(),
    /** status-banner */
    tone: z.enum(BANNER_TONES).optional(),
    /** letter-template: reusable library record id (`letter-templates`) */
    templateId: z.string().optional(),
    /**
     * Design-time seed for fillable controls (signature roster, checklist rows, etc.).
     * Preview/fill use runtime fills when present; otherwise fall back to this value.
     */
    defaultFill: z.any().optional(),
  })
  .passthrough();

export const templateBlockSchema = z.object({
  id: z.string().min(1),
  type: z.enum(TEMPLATE_BLOCK_TYPES),
  title: localizedTemplateTextSchema,
  required: z.boolean().optional(),
  config: templateBlockConfigSchema.default({}),
});

/** Logical footer slots (`start`/`end`). Legacy `left`/`right` still accepted. */
export const templatePageNumberPositionSchema = z.preprocess(
  (value) => {
    if (value === 'left') return 'start';
    if (value === 'right') return 'end';
    return value;
  },
  z.enum(['none', 'start', 'center', 'end']),
);

export type TemplatePageNumberPosition = 'none' | 'start' | 'center' | 'end';

/**
 * Lean print/document settings stored on the template (not print-time toggles
 * like QR / entity id / print timestamp).
 */
export const templatePrintConfigSchema = z.object({
  documentNumber: z.string().optional(),
  referenceDocumentNumber: z.string().optional(),
  /** ISO date `yyyy-MM-dd` */
  effectiveDate: z.string().optional(),
  /** date-fns format, e.g. `dd.MM.yyyy` */
  documentDateFormat: z.string().optional(),
  /** Document title shown in SOP header (Title:) — plain string or translation array */
  documentTitle: localizedTemplateTextSchema.optional(),
  /**
   * Content/display language for this template (block titles, TOC, etc.).
   * Empty/omitted → fall back to app UI language.
   */
  language: z.string().optional(),
  /** Where page numbers appear in the paper footer. */
  pageNumberPosition: templatePageNumberPositionSchema.optional(),
  /** Custom footer slot text (ignored for the page-number position). */
  footerLeft: z.string().optional(),
  footerCenter: z.string().optional(),
  footerRight: z.string().optional(),
});

export type TemplatePrintConfig = z.infer<typeof templatePrintConfigSchema>;

function todayIsoDate(): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** Fresh defaults (effective date = today). Prefer this over a frozen constant. */
export function createDefaultTemplatePrintConfig(): Required<TemplatePrintConfig> {
  return {
    documentNumber: '',
    referenceDocumentNumber: '',
    effectiveDate: todayIsoDate(),
    documentDateFormat: 'dd.MM.yyyy',
    documentTitle: '',
    language: '',
    pageNumberPosition: 'center',
    footerLeft: '',
    footerCenter: '',
    footerRight: '',
  };
}

/** @deprecated Prefer {@link createDefaultTemplatePrintConfig} so effective date stays current. */
export const DEFAULT_TEMPLATE_PRINT_CONFIG: Required<TemplatePrintConfig> =
  createDefaultTemplatePrintConfig();

export const templateJsonSchema = z.object({
  version: z.literal(1),
  meta: z
    .object({
      paper: z.enum(['A4']).optional(),
      locale: z.string().optional(),
      title: z.string().optional(),
      subtitle: z.string().optional(),
      documentCode: z.string().optional(),
      documentVersion: z.string().optional(),
      batchReference: z.string().optional(),
      printPrepared: z.string().optional(),
      classification: z.string().optional(),
      classificationNote: z.string().optional(),
      brandLine: z.string().optional(),
      statusBanner: z.string().optional(),
      /** When false, skip built-in paper chrome (compose with doc-brand / meta-grid / etc.). */
      chrome: z.boolean().optional(),
      printConfig: templatePrintConfigSchema.optional(),
      /** Template-level cover page (not a canvas block). */
      showCoverPage: z.boolean().optional(),
      /** Template-level table of contents (not a canvas block). */
      showTableOfContents: z.boolean().optional(),
    })
    .optional(),
  blocks: z.array(templateBlockSchema),
});

export type TemplateBlock = z.infer<typeof templateBlockSchema>;
export type TemplateJson = z.infer<typeof templateJsonSchema>;
export type TemplateMeta = NonNullable<TemplateJson['meta']>;

export type TemplateDesignerSectionRecord = {
  id: string;
  title: string;
  blockType: TemplateBlockType | string;
  order: number;
  required?: boolean;
  config?: Record<string, unknown> | null;
  deletedAt?: string | null;
};

export function emptyTemplateJson(): TemplateJson {
  return { version: 1, meta: { paper: 'A4', chrome: true }, blocks: [] };
}

export function parseTemplateJson(raw: unknown): TemplateJson {
  const result = templateJsonSchema.safeParse(raw);
  if (result.success) return result.data;
  return emptyTemplateJson();
}
