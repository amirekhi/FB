// Unified Form Schema Types
// This is the single source of truth for all form schema types

import { ColumnMapConfig } from '@/gradian-ui/shared/utils/column-mapper';
import type { RelationCalculationSpec } from '@/gradian-ui/shared/types/relation-calculation-spec';
import type { FilterGroup } from '@/gradian-ui/data-display/types';

/** Localized or plain caption shown under a field when its value falls in this band. */
export type FieldValidationThresholdCaption = string | Array<Record<string, string>>;

/** Value band for colored under-field captions (`validation.thresholds`). */
export interface FieldValidationThreshold {
  from?: number | string | null;
  to?: number | string | null;
  color: string;
  caption?: FieldValidationThresholdCaption;
}

/** Optional overall range for threshold designer slider (mirrors gauge `thresholdRange`). */
export interface FieldValidationThresholdRange {
  min: number;
  max: number;
}

export interface FormField {
  id: string;
  name: string;
  /** Field label: plain string or translation array [{ en: "..." }, { fa: "..." }]. */
  label: string | Array<Record<string, string>>;
  sectionId: string; // Reference to the section this field belongs to
  component: 'text' | 'search-input' | 'app-search-command' | 'appSearchCommand' | 'email' | 'tel' | 'number' | 'slider' | 'password' | 'apiKey' | 'url' | 'textarea' | 'markdown' | 'markdown-input' | 'ai-response' | 'ai-response-summary' | 'json' | 'survey-response' | 'graph' | 'opc-designer' | 'template-designer' | 'whiteboard' | 'whiteboard-scene' | 'presentation-slider' | 'select' | 'multi-select' | 'checkbox' | 'checkbox-list' | 'radio' | 'radio-toggle' | 'date' | 'datetime-local' | 'datetime' | 'file' | 'image' | 'image-input' | 'picker' | 'popup-picker' | 'icon' | 'schedule' | 'cron-schedule' | 'image-text' | 'image-viewer' | 'name' | 'avatar' | 'color-picker' | 'shape-picker' | 'rating' | 'badge' | 'countdown' | 'code-viewer' | 'list-input' | 'language-selector' | 'key-value' | 'key-value-input' | 'keyValue' | 'keyvalueinput' | 'sortable-selector' | 'tag-input' | 'toggle' | 'toggle-group' | 'switch' | 'signature-pad' | 'formula' | 'risk-action-priority' | 'checklist' | 'swipe-button' | 'coupon' | 'coupon-reveal' | 'letter-template';
  /** Input placeholder: string or translation array [{ en: "..." }, { fa: "..." }]. */
  placeholder?: string | Array<Record<string, string>>;
  /** Localized placeholder. Same format as translations. */
  placeholderTranslations?: Array<Record<string, string>>;
  /** @deprecated Use placeholder instead. Kept for schema backward compatibility. */
  caption?: string;
  /** @deprecated Use placeholderTranslations instead. Kept for schema backward compatibility. */
  captionTranslations?: Array<Record<string, string>>;
  /** Localized label: array of { langCode: string } (e.g. [{ en: "Schema ID" }, { fa: "شناسه schema" }]). Resolved by translation-utils. */
  translations?: Array<Record<string, string>>;
  icon?: string;
  displayType?: 'text' | 'number' | 'currency' | 'percentage' | 'array' | 'computed';
  truncate?: boolean;
  description?: string;
  disabled?: boolean;
  hidden?: boolean;
  hideInListView?: boolean;
  /** When true and AD_MODE is enabled, the field is hidden on forms (default: omit or false = shown). */
  hideInAD?: boolean;
  readonly?: boolean;
  /**
   * When true, the value can be set while creating (POST) or while the stored value is still empty,
   * but cannot be changed afterwards: the form disables the field and PUT/PATCH reject changes.
   */
  immutableAfterCreate?: boolean;
  /**
   * letter-template fields only: take the template from the record's selected entity type
   * (schema `entityTypeTargetSchema` → letter-templates) instead of showing a template picker.
   * Also persisted in `validation.getFromEntityType` (Genora keeps `validation` keys).
   */
  getFromEntityType?: boolean;
  /** UI hint used by compact controls like switches. */
  compact?: boolean;
  canCopy?: boolean;
  /** When true, this field can be used as Kanban grouping column. */
  allowKanbanView?: boolean;
  /** When true, this numeric field is preferred for Quadrant X/Y axes. */
  allowQuadrantView?: boolean;
  /** When true, text/textarea store value as [{ en: "..." }, { fa: "..." }] and show translation icon. */
  allowTranslation?: boolean;
  inactive?: boolean;
  addToReferenceMetadata?: boolean;
  isSensitive?: boolean; // If true, field value will be encrypted before storage and decrypted for display
  /** When true, field values are included in search_text (unioned with role-based searchable fields). */
  includeInSearch?: boolean;
  role?: 'title' | 'subtitle' | 'description' | 'list' | 'checklist' | 'image' | 'avatar' | 'icon' | 'rating' | 'badge' | 'status' | 'email' | 'location' | 'tel' | 'url' | 'duedate' | 'startdate' | 'id' | 'code' | 'color' | 'person' | 'entityType' | 'entityCategory' | 'referenceEntity';
  roleColor?: 'default' | 'secondary' | 'outline' | 'destructive' | 'gradient' | 'success' | 'warning' | 'info' | 'muted';
  /**
   * Field validation. Use `validation.required` for mandatory fields (not a top-level `required` flag).
   */
  validation?: {
    /** Canonical required flag for form/schema fields. */
    required?: boolean;
    minLength?: number;
    maxLength?: number;
    /** When true on `password` fields, store encrypted (reversible) instead of one-way hash. */
    isReversible?: boolean;
    pattern?: RegExp | string;
    /** Minimum value; static number or `{{formData.*}}` template (resolved at validation time). */
    min?: number | string;
    /** Maximum value; static number or `{{formData.*}}` template. */
    max?: number | string;
    /** Value must equal this bound; static number or `{{formData.*}}` template. */
    equal?: number | string;
    /** When set, `equal` runs only if this condition is truthy (e.g. `{{formData.purchasePartByPartDates}}`). */
    equalWhen?: number | string | boolean;
    /** Translatable caption shown as validation error when min/max/equal fails. */
    caption?: FieldValidationThresholdCaption;
    custom?: (value: any) => { isValid: boolean; error?: string };
    /** Colored bands: show caption under field when value is in [from, to). Bounds may use {{formData.*}} templates. */
    thresholds?: FieldValidationThreshold[];
    /** Designer slider bounds (defaults 0–100 when omitted). */
    thresholdRange?: FieldValidationThresholdRange;
    /**
     * Locale used when displaying this field's translation-array values
     * (table, cards, hierarchy, print). Omitted when the UI language should win.
     */
    defaultDisplayLanguage?: string;
    /** Component-specific validation/config values (e.g., decimalPoints, timeFormat, showMarkers). */
    [key: string]: any;
  };
  options?: Array<{
    id?: string;
    label: string | Array<Record<string, string>>;
    translations?: Array<Record<string, string>>;
    value?: string;
    disabled?: boolean;
    /** When true, option is hidden from builder forms (e.g. imageType picker). Default false. */
    inactive?: boolean;
    icon?: string;
    color?: string;
    /** Optional long text (e.g. style prompts for imageType options). */
    description?: string;
  }>;
  defaultValue?: any;
  colSpan?: number; // Number of columns this field should span
  order?: number; // Order for field display
  source?: string; // Data path for nested values (e.g., "user.profile.name")
  compute?: (data: any) => any; // Function to compute field value from data
  /** Picker target schema, or for `component: "graph"` the sidebar schema id in embedded graph designer (`?schema=`). */
  targetSchema?: string;
  /** @deprecated Prefer `targetSchema` on graph fields; same behavior as `targetSchema` for embedded designer. */
  graphSourceSchema?: string;
  sourceUrl?: string; // Source URL for picker component (alternative to targetSchema, fetches data from API endpoint)
  queryParams?: Record<string, string | number | boolean | null | undefined>; // Static query params appended to sourceUrl/reference URLs
  /**
   * Optional more-info modal opened from the field label icon.
   * `url` supports `{{field.value}}` plus the usual dynamic-context templates.
   */
  moreInfo?: {
    url: string;
    /** Plain string or translation array [{ en: "..." }, { fa: "..." }]. */
    label?: string | Array<Record<string, string>>;
    /** Lucide icon name; runtime defaults to Info when omitted. */
    icon?: string;
    /**
     * When true (default), runtime appends `embedded=true` so the iframe hides
     * app header/sidebar. Set false to open the full chrome page.
     */
    embedded?: boolean;
  };
  sourceColumnRoles?: Array<{ column: string; role?: string }>; // Column to role mapping for sourceUrl items (e.g., [{ column: "singular_name", role: "title" }, { column: "description", role: "description" }])
  columnMap?: ColumnMapConfig; // Optional mapping for request/response and item fields when using sourceUrl
  pageSize?: number; // Page size for paginated data sources (default: 50)
  sortType?: 'ASC' | 'DESC' | null; // Sort order for items (null = no sorting, default)
  mustSelectLeaves?: boolean; // If true, only allow selecting leaf nodes (nodes without children) in hierarchical schemas
  // Reference-based filtering: filter items based on relation to a reference entity
  referenceSchema?: string; // Schema of the reference entity (e.g., "parameter-groups")
  referenceRelationTypeId?: string; // Relation type ID to filter by (e.g., "HAS_STATUS_ITEM", "HAS_PARAMETER_ITEM")
  referenceEntityId?: string; // ID of the reference entity, supports dynamic context (e.g., "{{formSchema.statusGroup.[0].id}}" or "{{formData.category.id}}")
  /** IDs to exclude from picker results (supports `{{formData.*}}` templates). */
  excludeIds?: string[];
  /**
   * Whitelist of selectable option ids for select/picker.
   * `undefined` = no restriction; `[]` = show none.
   */
  includeIds?: string[];
  metadata?: {
    allowMultiselect?: boolean;
    enableBarcodeScanner?: boolean;
    /** Optional override for embedded graph designer sidebar (`?schema=`); wins over targetSchema and graphSourceSchema. */
    graphDesignerSidebarSchema?: string;
    /** Optional override for embedded OPC designer sidebar (`?schema=`); wins over targetSchema. */
    opcDesignerSidebarSchema?: string;
    [key: string]: any;
  };
  // Keep layout and styling for backward compatibility (form-builder)
  layout?: {
    width?: string;
    rowSpan?: number;
    variant?: 'default' | 'outlined' | 'filled' | 'underlined';
    size?: 'sm' | 'md' | 'lg';
    className?: string;
  };
  styling?: {
    variant?: 'default' | 'outlined' | 'filled' | 'underlined';
    size?: 'sm' | 'md' | 'lg';
    className?: string;
  };
  conditional?: {
    dependsOn: string;
    condition: (value: any) => boolean;
  };
  // Formula configuration for formula fields
  formula?: string; // Formula expression (e.g., "{{formData.price}} * {{formData.quantity}}")
  formulaConfig?: {
    showEditor?: boolean; // Allow editing formula (default: false for display-only)
    /** @deprecated Use validation.decimalPoints on the field instead. */
    precision?: number;
    format?: 'number' | 'currency' | 'percentage' | 'text'; // Format for display
    /** Static or dynamic unit; plain string or per-locale array e.g. [{ en: "kg" }, { fa: "کیلوگرم" }]. */
    unit?: string | Array<Record<string, string>>;
  };
  /** Field maps for `risk-action-priority` (AIAG–VDA Action Priority from S/O/D). */
  actionPriorityConfig?: {
    severityField?: string;
    occurrenceField?: string;
    detectabilityField?: string;
    detectionField?: string;
    valueProperty?: string;
    matrixVersion?: string;
  };
  // @deprecated - Use compute property instead. Kept for backward compatibility.
  display?: {
    icon?: string;
    type?: 'text' | 'number' | 'currency' | 'percentage' | 'array' | 'computed';
    source?: string;
    compute?: (data: any) => any;
    displayType?: 'badges' | 'list' | 'grid';
    maxDisplay?: number;
    showMore?: boolean;
    truncate?: boolean;
    format?: string;
  };
}

export interface FormSection {
  id: string;
  title: string;
  description?: string;
  /** Localized section title: [{"en": "Task Information"}, {"fa": "اطلاعات وظیفه"}] */
  titleTranslations?: Array<Record<string, string>>;
  /** Localized section description; same format as titleTranslations */
  descriptionTranslations?: Array<Record<string, string>>;
  icon?: string;
  order?: number;
  columns?: number; // Default: 2 if not specified
  gap?: number;
  inactive?: boolean;
  // Keep layout for backward compatibility (form-builder)
  layout?: {
    columns?: number;
    gap?: number;
    direction?: 'row' | 'column';
  };
  styling?: {
    variant?: 'default' | 'card' | 'minimal';
    className?: string;
  };
  isRepeatingSection?: boolean;
  repeatingConfig?: {
    fieldRelationType?: 'addFields' | 'connectToSchema'; // Default: 'addFields' - determines if fields are added directly or connected to another schema
    minItems?: number;
    maxItems?: number;
    itemTitle?: (index: number) => string;
    targetSchema?: string; // Schema ID for relation-based repeating sections
    relationTypeId?: string; // Relation type ID for relation-based repeating sections
    deleteType?: 'relationOnly' | 'itemAndRelation'; // Default: 'itemAndRelation'
    addType?: 'addOnly' | 'canSelectFromData' | 'mustSelectFromData'; // Default: 'addOnly'
    isUnique?: boolean; // If true, each item can only be selected once (excludes already selected items)
    /** When true, edit mode can reorder relation edges via DnD (connectToSchema only). Default false. */
    allowReorder?: boolean;
    /**
     * When true, relation repeating rows can set edge isCurrent via the actions menu (radio among siblings).
     * connectToSchema only; default false.
     */
    allowEdgeIsCurrent?: boolean;
    /**
     * When true, Genora requires at least one active outgoing edge with isCurrent=true for this section.
     * connectToSchema only; default false.
     */
    mustSetIsCurrent?: boolean;
    /**
     * When true, relation repeating accordions show “Fill with AI” (bulk item generator).
     * connectToSchema only; default false (opt-in per section).
     */
    enableAddWithAi?: boolean;
  };
  initialState?: 'expanded' | 'collapsed';
  showNotApplicable?: boolean; // If true, shows N.A switch in section header (only for sections that are NOT repeating sections with minItems > 1)
  /** When schema has wizards, sections with this id are shown in that wizard. Sections without wizardId go in the first wizard. */
  wizardId?: string;
  /** Detail page: place section in main or sidebar column. */
  columnArea?: 'main' | 'sidebar';
  /** Detail page: grid span when a sidebar is present (`2` = full-width main). */
  colSpan?: number;
}

/** Wizard (stepper step) for multi-step forms. Title/description are translation arrays (same format as TextInput with allowTranslation). */
export interface FormWizard {
  id: string;
  /** Translation array e.g. [{ en: "Identification" }, { fa: "..." }] — same format as TextInput allowTranslation value */
  title: Array<Record<string, string>>;
  /** Optional; same translation-array format */
  description?: Array<Record<string, string>>;
  icon?: string; // Lucide icon name for IconBox
  order?: number;
}

/** Target of a content-type rule (wizard step, section, or field). */
export type ContentTypeObjectType = 'wizard' | 'section' | 'field';

/** Visibility/editability override for a target within a content type. */
export type ContentTypeRuleType = 'read-only' | 'editable' | 'hidden';

/**
 * When a content-type rule sets `required: true`, controls whether the field blocks Save or only Send.
 * Missing / `'always'` = current behavior (required for Save and Send).
 * `'sendOnly'` = optional on Save / Wizard Next; required when Process Send validates.
 */
export type ContentTypeRequiredWhen = 'always' | 'sendOnly';

/**
 * Rule row for a schema content type. `objectId` is the wizard id, section id, or field id.
 * `required`: when set, participates in wizard → section → field override chain over `field.validation.required`.
 * `requiredWhen`: only meaningful when `required === true`; omit means `'always'`.
 */
export interface ContentTypeRule {
  objectType: ContentTypeObjectType;
  objectId: string;
  ruleType: ContentTypeRuleType;
  required?: boolean;
  /** Only applies when `required === true`. Default / omitted: `'always'`. */
  requiredWhen?: ContentTypeRequiredWhen;
  /**
   * Field rules only (`objectType: 'field'`): default submitted value for this field when the form runs under this content type.
   * Ignored for wizard/section rows in practice.
   */
  defaultValue?: unknown;
  /**
   * Field rules only: override picker/repeating `validation.maxItems` for this content type
   * (e.g. Collaborative Task forces a single user role).
   */
  maxItems?: number;
}

/** Named content-type profile (e.g. role-based form behavior) stored on the schema. */
export interface SchemaContentType {
  id: string;
  /** Same shape as wizard titles / TextInput allowTranslation */
  label: Array<Record<string, string>>;
  /** Exactly one content type should be marked as default in a schema. */
  isDefault?: boolean;
  /** Higher number wins when multiple content types match (optional, defaults to list order). */
  activationPriority?: number;
  /**
   * Optional entity types assigned to this content type.
   * Stored as picker selection objects to keep id/label/icon/color.
   */
  entityTypes?: Array<{
    id: string;
    label?: string;
    icon?: string;
    color?: string;
  }>;
  /**
   * Optional user roles (`user-roles` schema) linked to this content type.
   * Multi-select picker selections kept as id/label/icon/color.
   * Ignored when `accessToAllOrganization` is true.
   */
  userRoles?: Array<{
    id: string;
    label?: string;
    icon?: string;
    color?: string;
  }>;
  /**
   * When true, this content type applies to all organization members
   * and user-role selection is not used.
   */
  accessToAllOrganization?: boolean;
  /**
   * Business-rule entity ids for this content type (`/api/data/business-rules`). In local demo storage
   * these come from `USES_BUSINESS_RULE` relations (not from the `schema-content-types` row in all-data).
   * When every linked rule’s root group evaluates true, this content type is selected (first match in array order).
   */
  businessRuleIds?: string[];
  rules: ContentTypeRule[];
}

/** Payload when opening the content-type rule editor from wizard/section/field chrome. */
export interface ContentTypeEditorChromeContext {
  objectType: ContentTypeObjectType;
  objectId: string;
}

// Card-related types
export interface CardSection {
  id: string;
  title: string;
  /** Localized section title: [{"en": "..."}, {"fa": "..."}] */
  titleTranslations?: Array<Record<string, string>>;
  description?: string;
  /** Localized section description; same format as titleTranslations */
  descriptionTranslations?: Array<Record<string, string>>;
  colSpan?: number;
  fieldIds: string[];
}

export interface CardConfig {
  title: string;
  subtitle?: string;
  avatar?: string;
  status?: string;
  rating?: string;
  sections: Array<{
    id: string;
    title: string;
    fields: Array<{
      name: string;
      type: string;
      label: string;
    }>;
  }>;
}

export interface CardMetadata {
  id: string;
  name: string;
  title?: string;
  subtitle?: string;
  description?: string;
  avatar?: {
    field?: string;
    fallback?: string;
    imagePath?: string;
  };
  status?: {
    field?: string;
    colorMap?: Record<string, string>;
  };
  rating?: {
    field?: string;
    maxRating?: number;
    showValue?: boolean;
  };
  sections: Array<{
    id: string;
    title: string;
    width?: string; // Width percentage, defaults to '100%'
    colSpan?: number; // Number of columns to span in grid (1 or 2)
    fieldIds: string[]; // References to form field IDs
    // Section-level layout (overrides individual field displayType if needed)
    layout?: 'grid' | 'list';
    columns?: number;
  }>;
  styling?: {
    variant?: 'default' | 'minimal' | 'elevated' | 'outlined' | 'filled';
    size?: 'sm' | 'md' | 'lg' | 'xl';
    rounded?: boolean;
    shadow?: 'none' | 'sm' | 'md' | 'lg' | 'xl';
  };
  behavior?: {
    clickable?: boolean;
    hoverable?: boolean;
  };
  animations?: {
    stagger?: boolean;
    duration?: number;
    delay?: number;
  };
}

export interface ListMetadata {
  id: string;
  name: string;
  layout: {
    type: 'grid' | 'list';
    columns?: {
      default: number;
      sm?: number;
      md?: number;
      lg?: number;
      xl?: number;
    };
    gap?: number;
  };
  emptyState?: {
    icon: string;
    title: string;
    description: string;
    searchDescription?: string;
  };
  loadingState?: {
    skeleton?: boolean;
    count?: number;
  };
  animations?: {
    stagger?: boolean;
    duration?: number;
    delay?: number;
  };
}

/** String or translation array [{en:"..."}, {fa:"..."}] */
export type TranslatableString = string | Array<Record<string, string>>;

// Detail page types
export interface DetailPageSection {
  id: string;
  /** Section title: string or [{en:"..."}, {fa:"..."}] */
  title: TranslatableString;
  /** Section description: string or translation array */
  description?: TranslatableString;
  colSpan?: number; // Number of columns this section should span in the grid
  fieldIds: string[]; // Field IDs to display as key-value pairs
  columnArea?: 'main' | 'sidebar'; // Which area to place this section in (main or sidebar)
  badgeVariant?: 'default' | 'secondary' | 'outline' | 'destructive' | 'gradient' | 'success' | 'warning' | 'info' | 'muted';
  enforceBadgeVariant?: boolean;
  badgeClickable?: boolean;
  layout?: {
    columns?: number; // Number of columns for the key-value grid inside the card (default: 2)
    gap?: number;
  };
  styling?: {
    variant?: 'default' | 'card' | 'minimal';
    className?: string;
  };
}

export interface ComponentRendererConfig {
  id: string;
  componentType: 'kpi' | 'chart' | 'metric' | 'custom'; // Type of component to render
  componentName?: string; // Name of the custom component (for 'custom' type)
  fieldIds?: string[]; // Field IDs to extract data from
  dataPath?: string; // Path to data in the object (e.g., 'performanceMetrics.onTimeDelivery')
  config?: any; // Component-specific configuration (e.g., KPIIndicator config)
  props?: Record<string, any>; // Additional props to pass to the component
  colSpan?: number; // Number of columns this component should span
}

export interface RepeatingTableRendererConfig {
  id: string;
  schemaId: string;
  sectionId: string;
  columns?: string[]; // Field IDs to display as columns (if empty, show all fields from section)
  title?: string;
  description?: string;
  targetSchema?: string; // Target schema ID for relation-based tables
  relationTypeId?: string; // Relation type ID for relation-based tables
  // Reference-based filtering: filter items based on relation to a reference entity
  referenceSchema?: string; // Schema of the reference entity (e.g., "parameter-groups")
  referenceRelationTypeId?: string; // Relation type ID to filter by (e.g., "HAS_PARAMETER_ITEM", "HAS_STATUS_ITEM")
  referenceEntityId?: string; // ID of the reference entity, supports dynamic context (e.g., "{{formData.id}}")
  tableProperties?: {
    sortingEnabled?: boolean;
    paginationEnabled?: boolean;
    paginationPageSize?: number;
    alwaysShowPagination?: boolean; // If true, always show pagination even with one page (default: false)
    cardColumns?: 1 | 2 | 3; // Number of columns for key-value pairs in cards (default: 2)
    aggregationAlignment?: 'start' | 'center' | 'end'; // Alignment for aggregation values (default: 'end')
    aggregationColumns?: 1 | 2 | 3; // Number of columns for aggregation grid (default: 3, 1 = full width)
    aggregations?: Array<{
      column: string; // Column ID (field ID)
      aggregationTypes: Array<'sum' | 'avg' | 'min' | 'max' | 'first' | 'last' | 'count' | 'countdistinct' | 'stdev'>;
      unit?: string; // Unit to display after the value (e.g., "USD", "%", "kg")
      precision?: number; // Number of decimal places (default: 2)
    }>;
    columnWidths?: Record<string, {
      minWidth?: number;
      maxWidth?: number;
      width?: number;
    }>; // Custom column width configuration by field type (overrides defaults)
  };
  colSpan?: number; // Number of columns this table should span
  columnArea?: 'main' | 'sidebar'; // Which area to place this table in (main or sidebar)
}

export interface QuickAction {
  id: string;
  /** Action label: string or [{en:"..."}, {fa:"..."}] */
  label: TranslatableString;
  variant?: 'default' | 'destructive' | 'outline' | 'secondary' | 'ghost' | 'link' | 'gradient';
  icon?: string; // Icon name to display before the label
  componentType?: 'button' | 'ai-agent-response'; // How the quick action is rendered (default: 'button')
  action: 'goToUrl' | 'openUrl' | 'openFormDialog' | 'openActionForm' | 'runAiAgent' | 'callApi' | 'openMetadataEditor';
  targetSchema?: string; // Required for openFormDialog action
  targetUrl?: string; // Required for goToUrl and openUrl actions
  passItemAsReference?: boolean; // Default: false - if true, pass current schema item as reference to target URL
  /**
   * For `goToUrl` only: when true, Ctrl/Cmd+click or middle-click opens the resolved URL in a new tab;
   * an ordinary left-click still uses in-app navigation (`router.push`).
   * No effect on `openUrl` (that action always opens a new window on left-click).
   */
  openInNewTab?: boolean;
  // Custom submission route for openFormDialog actions
  submitRoute?: string; // Supports dynamic context variables like {{formData.id}}
  submitMethod?: 'POST' | 'PUT' | 'PATCH'; // HTTP method for custom submit route
  passParentDataAs?: string; // Optional key name to include parent entity data in submission payload
  enrichFormData?: boolean; // Whether to enrich form data with parent entity context (default true)
  /**
   * Optional payload template for callApi actions.
   * When provided, the body is built from this template with dynamic context replacement.
   */
  payloadTemplate?: any;
  /**
   * Optional payload override for callApi/openFormDialog actions.
   * For runAiAgent actions, this is passed as the 'body' parameter to the AI agent API.
   * Supports dynamic context replacement via {{formData.*}} and {{formSchema.*}}.
   */
  body?: any;
  /**
   * Optional extra body parameters for runAiAgent actions.
   * This is passed as the 'extra_body' parameter to the AI agent API.
   * Supports dynamic context replacement via {{formData.*}} and {{formSchema.*}}.
   */
  extra_body?: any;
  // Properties for runAiAgent action
  agentId?: string; // ID of the AI agent to run
  selectedFields?: string[]; // Array of field IDs to include in prompt
  selectedSections?: string[]; // Array of section IDs to include in prompt
  additionalSystemPrompt?: string; // Additional system prompt to append to agent's system prompt for extra context
  preloadRoutes?: Array<{
    route: string; // Supports dynamic context variables like {{formData.id}}
    title: string;
    description: string;
    method?: 'GET' | 'POST';
    jsonPath?: string;
    body?: any;
    queryParameters?: Record<string, string>; // Values support dynamic context variables
    outputFormat?: 'json' | 'string' | 'toon' | 'yaml';
    includedFields?: string[];
    /** When true, call via app API (e.g. /api/lookups/fetch/[id]) so the server handles auth to the external URL */
    useIntegratedAuthentication?: boolean;
  }>; // Additional preload routes to fetch before running the agent
  displayType?: 'default' | 'hideForm' | 'showFooter'; // Control what parts of the form to show
  runType?: 'manual' | 'automatic'; // manual: user clicks "Do the Magic", automatic: auto-runs when dialog opens
  /**
   * Default language for AI agent output (e.g., 'en', 'fa', 'ar', 'es', etc.)
   * If not specified, defaults to 'fa' for non-image-generation agents, 'en' for image-generation agents
   */
  language?: string;
  /**
   * Maximum height (in pixels) for the AI agent response container content.
   * If set, the content will be scrollable. If null or 0, content will show in full without scrolling.
   */
  maxHeight?: number | null;
  /**
   * If true, will add encrypted skip_key from localStorage as query parameter to the API call
   * The middleware will decrypt this parameter before the request reaches the route handler
   */
  passSkipKey?: boolean;
  /**
   * When true on a rating-form callApi action, transforms ratings keyvalue into ratingMetrics before PATCH.
   */
  saveAsRatingMetrics?: boolean;
  /** When true on callApi, open OperationResearchResultDialog with response */
  showResultDialog?: boolean;
  resultFormat?: 'yaml' | 'json';
  resultDialogTitle?: string;
  /** Field id to PATCH with result YAML after successful solve */
  saveResultToField?: string;
  /**
   * Placement:
   * - `none` = detail sidebar / overflow only (not list surfaces)
   * - `iconOnly` / `iconAndLabel` = also show on list/card/table/hierarchy surfaces
   * - `repeatingSectionAddButton` = hidden from header/surfaces; drives that section's Add button
   */
  buttonType?: 'none' | 'iconOnly' | 'iconAndLabel' | 'repeatingSectionAddButton';
  /**
   * When `buttonType` is `repeatingSectionAddButton`, id of the repeating section whose Add
   * button should run this action instead of the default nested create.
   */
  repeatingSectionId?: string;
  /**
   * When `buttonType` is `repeatingSectionAddButton`: optional URL template used when a row of that
   * repeating section is edited, instead of opening the regular edit form.
   * Context: `{{referenceData.*}}` = the row being edited, `{{formData.*}}` = the parent record.
   * Opens in a new tab when `openInNewTab` is true.
   * Example: `/business/eqms/change-assessment/{{referenceData.id}}?cmrId={{formData.id}}`
   */
  repeatingSectionEditUrl?: string;
}

export interface DetailPageMetadata {
  sections?: DetailPageSection[]; // Info card sections with key-value pairs
  componentRenderers?: ComponentRendererConfig[]; // Custom components to render (e.g., KPIIndicator)
  tableRenderers?: RepeatingTableRendererConfig[]; // Repeating section tables to render
  quickActions?: QuickAction[]; // Quick action buttons shown in sidebar before badges
  layout?: {
    mainColumns?: number; // Number of columns for main content area (default: 2)
    sidebarColumns?: number; // Number of columns for sidebar (default: 1)
    // totalColumns is calculated automatically as mainColumns + sidebarColumns
    gap?: number;
  };
  header?: {
    showBackButton?: boolean;
    showActions?: boolean;
    actions?: Array<'edit' | 'delete' | 'export'>;
  };
}

/** Normalized default list/sort and grouping for list pages. Use normalizeDefaultSettings() when schema stores array shape. */
export interface DefaultListSettings {
  grouping?: { column: string }[];
  sorting?: { column: string; isAscending: boolean }[];
  dataViews?: Array<'hierarchy' | 'table' | 'list' | 'grid' | 'kanban' | 'quadrant'>;
}

/**
 * Named list view preset (filter + sort + group). At most one may be `isDefault`;
 * none may be default. Applied by DynamicPageRenderer when no URL ?filter= override.
 */
export interface SchemaDefaultView {
  id: string;
  name: string;
  /** Optional localized labels (same translation-array shape as other schema labels). */
  label?: unknown;
  /** Lucide icon name (PascalCase), same as schema/section icons. */
  icon?: string;
  /** ColorPicker option id (e.g. violet, teal). */
  color?: string;
  isDefault?: boolean;
  /** Nested list filter tree (same model as DynamicFilterPane / DataFilterDialog). */
  filter?: FilterGroup | null;
  /** Same shape as DynamicFilterPane sortConfig / defaultSettings.sorting. */
  sorting?: { column: string; isAscending: boolean }[];
  /** Same shape as DynamicFilterPane groupConfig / defaultSettings.grouping. */
  grouping?: { column: string }[];
}

export type SerializationCalendar = 'gregorian' | 'shamsi';

/** Tokens allowed in the pattern string (single-brace syntax). */
export type SerializationPatternTokenId =
  | 'schemaCode'
  | 'companyCode'
  | 'entityTypeCode'
  | 'yearLetter'
  | 'yearCode'
  | 'year'
  | 'year2'
  | 'month'
  | 'day'
  | 'dayOfYear'
  | 'seq';

/** Tokens allowed in resetStrategy (counter scope boundaries). */
export type SerializationResetTokenId = 'company' | 'year' | 'month' | 'day';

/** UI-only segment model (not persisted on schema). */
export type SerializationPatternSegment =
  | { type: 'text'; value: string }
  | { type: 'token'; token: SerializationPatternTokenId; seqLength?: number };

export interface SerializationStrategy {
  companyIdFree?: boolean;
  pattern: string;
  calendar: SerializationCalendar;
  resetStrategy: SerializationResetTokenId[];
}

/** Scope dimensions for schema-level field uniqueness (composite key buckets). */
export type UniquenessScopeDimension = 'year' | 'month' | 'day' | 'company';

export type UniquenessCalendar = 'gregorian' | 'shamsi';

/**
 * One uniqueness rule (composite of `fields`, optionally scoped by time/company).
 * Schemas store `uniquenessStrategy` as an array of these rules.
 */
export interface UniquenessStrategy {
  enabled: boolean;
  fields: string[];
  caseInsensitiveFields?: string[];
  calendar?: UniquenessCalendar;
  scopeStrategy?: UniquenessScopeDimension[];
}

/** Picker selection for attachment extension parameter-items. */
export type AttachmentExtensionPickerRef = {
  id: string;
  label?: string;
  code?: string;
  name?: string;
  icon?: string;
  color?: string;
  [key: string]: unknown;
};

/**
 * Upload constraints for schema-instance attachments when `allowAttachment` is true.
 * Extension tokens are file suffixes (`.pdf`) or MIME patterns (`image/*`, `application/pdf`).
 * Match rule: must hit allowlist; denylist wins on overlap.
 * `*ExtensionItems` hold multi-lookup parameter-item refs used by the schema builder UI.
 */
export interface AttachmentSettings {
  maxFileSizeBytes: number;
  allowedExtensions: string[];
  blockedExtensions: string[];
  allowedExtensionItems?: AttachmentExtensionPickerRef[];
  blockedExtensionItems?: AttachmentExtensionPickerRef[];
}

/** Per–entity-type system-section field UI mode (Config Matrix cell). */
export type EntityTypeSystemFieldMode = 'hidden' | 'visible' | 'required' | 'readonly';

/** Sparse map: entityTypeId → fieldName → mode. Missing cells inherit globals. */
export type EntityTypeSystemFieldConfig = Record<
  string,
  Partial<Record<string, EntityTypeSystemFieldMode>>
>;

/** Owning application ref for a schema (singular schema.application SoT). */
export interface SchemaApplicationRef {
  id: string;
  /** Display name: string or translation array (same format as all-data.json application.name) */
  name: string | Array<Record<string, string>>;
  icon?: string;
  /** Optional sort order within the application (sidebar / app list). */
  sortOrder?: number;
}

/**
 * Compat: 0–1 membership as an array (legacy Genora wire / callers).
 */
export function toApplicationList(
  schema: { application?: SchemaApplicationRef | null } | null | undefined,
): SchemaApplicationRef[] {
  const app = schema?.application;
  if (!app || !app.id) return [];
  return [app];
}

// Main FormSchema interface - supports both naming conventions
export interface FormSchema {
  id: string;
  description?: string;
  // Primary naming (used in data storage)
  singular_name: string;
  plural_name: string;
  /** Localized singular name: array of { langCode: value } e.g. [{"en": "Task"}, {"fa": "وظیفه"}] */
  singular_name_translations?: Array<Record<string, string>>;
  /** Localized plural name: same format as singular_name_translations */
  plural_name_translations?: Array<Record<string, string>>;
  /** Localized schema description; same format as singular_name_translations */
  description_translations?: Array<Record<string, string>>;
  // Compatibility aliases for form-builder FormSchema
  name?: string; // Alias for singular_name
  title?: string; // Alias for plural_name
  icon?: string;
  /** Optional accent/badge color for schema pickers and navigation chrome. */
  color?: string;
  showInNavigation?: boolean;
  /**
   * Schema type selector. Replaces legacy isSystemSchema boolean.
   * - system: platform/system schemas
   * - business: customer/business schemas
   * - action-form: lightweight action-only forms (e.g., reset password)
   */
  schemaType?: 'system' | 'business' | 'action-form';
  /**
   * When true on a system schema, System Administrators may POST/PUT/PATCH/DELETE
   * instances through the application in production (non-demo) mode.
   */
  allowCrudInProduction?: boolean;
  /** When true, included in §14 business-schemas GxP validation package (`21cfrPart11` in JSON). */
  '21cfrPart11'?: boolean;
  /**
   * @deprecated Use schemaType instead. Kept for backward compatibility during migration.
   */
  isSystemSchema?: boolean;
  isNotCompanyBased?: boolean;
  /**
   * When true, shows a multi-company selector in the System Section so
   * records of this schema can be linked to multiple companies.
   * Selected companies are stored in the `relatedCompanies` field of data.
   */
  canSelectMultiCompanies?: boolean;
  /**
   * When true, shows a multi-tenant selector in the System Section so
   * records of this schema can be linked to multiple tenants.
   * Selected tenants are stored in the `relatedTenants` field of data.
   */
  allowDataRelatedTenants?: boolean;
  inactive?: boolean;
  allowDataInactive?: boolean;
  /**
   * When true, shows the table Quick Edit button on `/page/{schemaId}` and enables
   * inline multi-row editing. Default false (hidden when unset).
   */
  enableDataQuickEdit?: boolean;
  /**
   * When true, enables publish UX (e.g. process-versions): system-section `allowPublish` switch
   * and BFF/action-form entry points to gradian-flow.
   */
  allowPublish?: boolean;
  /**
   * With `allowPublish`, when true and the record is published (`isPublished`), treat as read-only in UI
   * (server should reject mutating writes when published unless admin fork).
   */
  immutableWhenPublished?: boolean;
  allowDataForce?: boolean;
  /**
   * When true, shows a bookmark/favorite toggle in the System Section.
   * Stored in data as `isBookmarked` (boolean).
   */
  allowDataBookmark?: boolean;
  /**
   * When true, shows an entity code text field in the System Section.
   * Stored in data as `entityCode` (string).
   */
  allowDataEntityCode?: boolean;
  /**
   * Short uppercase code (2–4 letters) used in entity code serialization patterns.
   */
  schemaCode?: string;
  /**
   * Metadata for backend entity code generation when allowDataEntityCode is true.
   */
  serializationStrategy?: SerializationStrategy;
  /**
   * Schema-level field uniqueness rules (composite key + optional scope per rule).
   * Canonical shape is an array; legacy single objects are coerced on read.
   * Send `null` on sync to clear previously stored strategies.
   */
  uniquenessStrategy?: UniquenessStrategy[] | null;
  allowDataHardDelete?: boolean;
  /**
   * When true, list/query APIs restrict records so each user only sees data they created
   * (`createdBy` matches the current user). Admins may still bypass via explicit filters.
   */
  restrictDataToCreator?: boolean;
  /**
   * When true, shows an "Assigned To" user selector in the System Section.
   * Stored in data as `assignedTo` (typically an array of selection objects from users schema).
   */
  allowDataAssignedTo?: boolean;
  /**
   * When true, shows process-definition assignment fields in the System Section:
   * Approval To Post Level (same options as process-activities Target Post Level)
   * and Require My Approval.
   */
  allowDataAssignedToProcessDefinition?: boolean;
  /**
   * When true, per-record security (schemaAccessMappings + visibleToAllUsers) is enabled.
   * Shows a Security action in row menus and enforces record-level ACL on data APIs.
   */
  allowRowLevelSecurity?: boolean;
  /**
   * When true, enables the Assignment Switcher in list views so records
   * can be filtered by assignee or creator context.
   */
  allowAssignTo?: boolean;
  /**
   * When true, shows a "Due Date" date picker in the System Section.
   * Stored in data as `dueDate` (ISO date string compatible with date input).
   */
  allowDataDueDate?: boolean;
  /**
   * Minimum calendar days from today before a record dueDate may be selected.
   * Null/undefined = no constraint. Example: 7 → earliest date is today + 7 days.
   */
  minimumDistanceToDueDate?: number | null;
  /**
   * When true, shows a "Start Date" date picker in the System Section.
   * Stored in data as `startDate` (ISO date string compatible with date input).
   */
  allowDataStartDate?: boolean;
  /**
   * System-section field names that must be filled when visible on data forms.
   * When unset, `status` and `entityType` default to required when their groups are configured.
   */
  requiredSystemSectionFields?: string[];
  allowHierarchicalParent?: boolean;
  /**
   * When true, create-mode forms show “Fill with AI”, and list toolbars show a
   * bulk AI insert button beside Add (supports nested hierarchical trees).
   * Opt-in; default false.
   */
  allowFillWithAi?: boolean;
  /**
   * When true, schema-instance attachments may be uploaded via the attachments API.
   * Constraints live in `attachmentSettings` (seeded from defaults when enabled).
   */
  allowAttachment?: boolean;
  /**
   * Max size + allow/block extension lists for instance attachments.
   * Present when `allowAttachment` is true; cleared when the flag is turned off.
   */
  attachmentSettings?: AttachmentSettings | null;
  /**
   * When true, shows a timesheet floating overlay on schema instances.
   * Entries are stored in the system `timesheets` schema.
   */
  allowDataTimesheet?: boolean;
  /**
   * When true (and `allowDataTimesheet`), each process Send/Complete actor must
   * have at least one timesheet on the parent record.
   */
  requireDataTimesheet?: boolean;
  /**
   * How many calendar days in the past timesheet segments may start (default 7).
   * Only applies when `allowDataTimesheet` is true.
   */
  timesheetMaxPastDays?: number;
  /**
   * When true, list pages can use Quadrant view (Power/Interest-style matrix)
   * for numeric fields.
   */
  allowQuadrantView?: boolean;
  /**
   * When true, shows a reference-entity picker in the System Section for all records (optional
   * unless the entity type is listed in `requireReferenceOnEntityTypes`).
   */
  allowReferenceEntity?: boolean;
  /**
   * Entity type parameter-items (from `entityTypeGroup`) that require a reference entity on data forms.
   * Stored as an array of picker selection objects.
   */
  requireReferenceOnEntityTypes?: any[];
  /**
   * Per–entity-type overrides for system-section field UI modes.
   * Sparse map: entityTypeId → fieldName → mode. Missing cells inherit globals.
   * Sync payload may send `null` to clear a previously stored map on Genora.
   */
  entityTypeSystemFieldConfig?: EntityTypeSystemFieldConfig | null;
  /**
   * Parent entityTypeId → true means descendants inherit/lock to that parent’s
   * matrix row in Entity Type Configurations. Sync may send `null` to clear.
   */
  entityTypeSystemFieldApplyToHierarchy?: Record<string, boolean> | null;
  /**
   * Optional status group configuration for this schema.
   * When set, forms can show a status selector based on related status items.
   * Stored as an array of selection objects (first item is the primary group).
   * Mutually exclusive with `statusTargetSchema`.
   */
  statusGroup?: any[];
  /**
   * Optional target schema for status options (instances of that schema).
   * Mutually exclusive with `statusGroup`. First item id is the schema id.
   */
  statusTargetSchema?: any[];
  /**
   * Optional entity type group configuration for this schema.
   * When set, forms can show an entity type selector based on related entity type items.
   * Stored as an array of selection objects (first item is the primary group).
   * Mutually exclusive with `entityTypeTargetSchema`.
   */
  entityTypeGroup?: any[];
  /**
   * Optional target schema for entity type options (instances of that schema).
   * Mutually exclusive with `entityTypeGroup`. First item id is the schema id.
   */
  entityTypeTargetSchema?: any[];
  /**
   * Optional entity category group configuration for this schema.
   * When set, forms can show an entity category selector (same parameter-item data source as entity type).
   * Stored as an array of selection objects (first item is the primary group).
   * Mutually exclusive with `entityCategoryTargetSchema`.
   */
  entityCategoryGroup?: any[];
  /**
   * Optional target schema for entity category options (instances of that schema).
   * Mutually exclusive with `entityCategoryGroup`. First item id is the schema id.
   */
  entityCategoryTargetSchema?: any[];
  /**
   * Unified parameter group configuration for this schema.
   * Used by system status/entity type selectors via parameter-items relations.
   * Stored as an array of selection objects (first item is the primary group).
   */
  parameterGroup?: any[];
  /**
   * Optional force group configuration for this schema.
   * Used when force-related controls are enabled in system section.
   * Stored as an array of selection objects.
   */
  forceGroup?: any[];
  /**
   * Optional termination group configuration for this schema.
   * Used by system-section termination reason/group pickers and process-flow reject/cancel.
   * Stored as an array of selection objects (first item is the primary group).
   */
  terminationGroup?: any[];
  /**
   * Optional rating group configuration for this schema.
   * Used by the global rating-form action to load criteria from parameter-items.
   * Mutually exclusive with `ratingTargetSchema`.
   */
  ratingGroup?: any[];
  /**
   * Optional target schema for rating criteria (instances of that schema).
   * Mutually exclusive with `ratingGroup`. First item id is the schema id.
   */
  ratingTargetSchema?: any[];
  /**
   * Optional process configuration for this schema.
   * Stored as an array of selection objects (first item is the selected process).
   */
  process?: any[];
  /** Process-flow orchestration UX (outbox start, send button, steps drawer, table tab). Requires `enabled: true`. */
  processFlow?: {
    enabled?: boolean;
    showInstancesTab?: boolean;
    showSendButton?: boolean;
    showStepsTrigger?: boolean;
    showStatusBox?: boolean;
  };
  /**
   * Optional action permissions for this schema (e.g. from summary=true).
   * When set, action menus whitelist these keys; omit or empty = show all actions the UI provides.
   * Tokens are matched case-insensitively (e.g. access-type ids `VIEW`, `EDIT` or lowercase `view`, `edit`).
   * Coarse lists are interpreted in row menus: `edit` also allows delete; `view` or `edit` allows
   * discussions and audit trail when those handlers exist (extras appear in the ⋮ overflow menu).
   */
  permissions?: string[];
  /**
   * Effective role access for the current caller (set by BFF after ACL).
   * Never send `schemaAccessMappings` to non–schema-admins; use this instead.
   */
  accessLevel?: 'viewer' | 'contributor' | 'admin';
  /**
   * User-role ids eligible for sticky/discussion audience pickers (from
   * `ACCESS_SCHEMA_AUDIENCE` mapping rows, hierarchy expanded). Safe for non-admins.
   */
  audienceRoleIds?: string[];
  /**
   * Repeating schema-access → user-role mappings edited on the Security builder tab.
   * Shape matches checklist instances from checklist-groups
   * `01KZ1MV6A223DN9FPCX108EGS8` (`schemaAccess` + `userRoles` values).
   */
  schemaAccessMappings?: Array<{
    id: string;
    values: Record<string, unknown>;
    checklistGroupId?: string;
  }>;
  /**
   * Parent schema id for CRUD. When set, standalone child list/detail pages are view-only
   * and show a Parent section; edits happen via the parent form or parent FormModal.
   */
  sourceSchemaForCrud?: string;
  /**
   * @deprecated Prefer externalUrlSettings[0].externalBaseUrl. Kept for backward compatibility.
   */
  externalBaseUrl?: string;
  /**
   * @deprecated Prefer externalUrlSettings[0].externalFetchPathTemplate. Kept for backward compatibility.
   */
  externalFetchPathTemplate?: string;
  /**
   * Array of external URL configs. First entry is used for list/detail/fetch.
   * When using externalBaseUrl, passTenants/passCompanies control whether tenant/company context is sent.
   */
  externalUrlSettings?: Array<{
    externalBaseUrl?: string;
    externalFetchPathTemplate?: string;
    passTenants?: boolean;
    passCompanies?: boolean;
  }>;
  /**
   * Optional tenant scoping configuration. When applyToAllTenants is true,
   * the form applies to every tenant and relatedTenants should be ignored.
   * Otherwise, relatedTenants should contain tenant IDs selected via picker.
   */
  applyToAllTenants?: boolean;
  relatedTenants?: Array<{
    id: string;
    label?: string;
    color?: string;
    icon?: string;
  }>;
  /**
   * When true, schema is published for every tenant (mirrors applyToAllTenants).
   * When false, `publishedForTenants` lists the tenants where it is published
   * (empty/missing list = draft for all). System schemas ignore this (always published).
   * When true, any `publishedForTenants` value is ignored (and cleared on sync/save).
   * Legacy: if the boolean is omitted, missing/null `publishedForTenants` means publish-for-all.
   */
  publishForAllTenants?: boolean;
  /**
   * Tenants for which this schema is published (not draft).
   * Only used when `publishForAllTenants` is false. Ignored when `publishForAllTenants` is true.
   * Sync payloads send `null` when publish-for-all so Genora clears remote restrictions.
   */
  publishedForTenants?: Array<{
    id: string;
    label?: string;
    color?: string;
    icon?: string;
  }> | null;
  /**
   * Legacy Genora flag. Record visibility is now driven primarily by role accessLevel:
   * Schema Admin sees all; Contributor/Viewer are dataScope / creator scoped.
   * Kept for backward-compatible payloads and UI toggles.
   */
  visibleToAllUsers?: boolean;
  syncToDatabases?: string[]; // Array of database IDs to sync this schema to
  syncStrategy?: 'schema-only' | 'schema-and-data'; // Sync strategy: schema only or schema and data
  statistics?: {
    maxUpdatedAt?: string | null;
    hasPartition?: boolean;
    isIndexed?: boolean;
    records?: number;
    size?: number; // in megabytes
  };
  fields: FormField[]; // All fields at schema level, each with a sectionId
  sections: FormSection[]; // Sections no longer contain fields
  /** Optional wizard (stepper) steps; when present, sections are grouped by wizardId and rendered as wizard tabs. */
  wizards?: FormWizard[];
  /**
   * Schema-level business rule entity ids (`/api/data/business-rules`). In local demo storage,
   * persisted as `schemas` → `business-rules` edges (`HAS_BUSINESS_RULE`), not on all-schemas.json.
   */
  businessRuleIds?: string[];
  /** Optional content-type profiles (rules layered wizard → section → field). */
  contentTypes?: SchemaContentType[];
  fieldsCount?: number;
  sectionsCount?: number;
  cardMetadata?: CardSection[];
  /**
   * Optional relation-based aggregates for list/detail demo enrichment (default on; set query `includeRelationCalculations=false` to skip).
   * Same shape as optional URL `calculationArray` override entries.
   */
  listRelationCalculations?: RelationCalculationSpec[];
  cardConfig?: CardConfig; // Form-builder specific
  listMetadata?: ListMetadata; // Form-builder specific
  /** Default list/sort and grouping behavior for list pages (e.g. DynamicPageRenderer). Stored as array in JSON; use normalizeDefaultSettings() to consume. */
  defaultSettings?: DefaultListSettings | Array<Record<string, unknown>>;
  /**
   * Named default views combining filter + sort + group (schema builder tab).
   * Optional; at most one entry may have `isDefault: true`.
   */
  defaultViews?: SchemaDefaultView[];
  detailPageMetadata?: DetailPageMetadata;
  layout?: {
    direction?: 'column' | 'row';
    gap?: number;
    spacing?: 'sm' | 'md' | 'lg';
  };
  styling?: {
    variant?: 'default' | 'card' | 'minimal';
    size?: 'sm' | 'md' | 'lg';
    className?: string;
  };
  /**
   * Owning application for this schema (singular SoT, at most one).
   */
  application?: SchemaApplicationRef | null;
  /**
   * Order of this schema within its owning application (sidebar / apps list).
   * Null/undefined → sort A–Z by display name among unordered schemas.
   */
  sortOrderInApplication?: number | null;
  actions?: Array<'submit' | 'cancel' | 'reset'>;
  showActionsInModal?: boolean; // If true, actions will be rendered by Modal component, not in the form itself
  validation?: {
    mode?: 'onChange' | 'onBlur' | 'onSubmit';
    showErrors?: boolean;
    showSuccess?: boolean;
  };
  customButtons?: QuickAction[]; // Custom buttons shown above filter pane in list page
  isCollapsibleSections?: boolean; // If false, sections are always expanded and collapse/expand UI is hidden (default: true)
}

// Form state and data types
export interface FormData {
  [key: string]: any;
}

export interface FormErrors {
  [key: string]: string;
}

export interface FormTouched {
  [key: string]: boolean | boolean[];
}

export interface FormState {
  values: FormData;
  errors: FormErrors;
  touched: FormTouched;
  dirty: boolean;
  isValid: boolean;
  isSubmitting: boolean;
}

/** Save vs Process Send validation intent for form required checks. */
export type FormValidationIntent = 'save' | 'send';

// Form builder specific interfaces
export interface FormActions {
  setValue: (fieldName: string, value: any) => void;
  setError: (fieldName: string, error: string) => void;
  setTouched: (fieldName: string, touched: boolean) => void;
  validateField: (fieldName: string) => boolean;
  validateForm: (
    intent?: FormValidationIntent,
  ) => Promise<{ isValid: boolean; isIncomplete: boolean }>;
  reset: () => void;
  submit: (options?: {
    validationIntent?: FormValidationIntent;
    closeOnSuccess?: boolean;
  }) => Promise<{ isValid: boolean; isIncomplete: boolean }>;
  addRepeatingItem: (sectionId: string) => void;
  removeRepeatingItem: (sectionId: string, index: number) => void;
  /** Current values snapshot, including deferred (commit-on-blur) fields; read-only, does not validate. */
  getValues?: () => FormData;
}

/** Optional: register a getter so this field's value is merged into submission data on submit (e.g. list fields that commit on blur). */
export type DeferredFieldGetter = () => unknown;

export interface FormContextType {
  state: FormState;
  actions: FormActions;
  schema: FormSchema;
  /** When provided, register a field that should be flushed into submission data on submit (used by list/checklist with commitOnBlur). */
  registerDeferredField?: (fieldName: string, getValue: DeferredFieldGetter) => void;
  /** Unregister a deferred field (on unmount). */
  unregisterDeferredField?: (fieldName: string) => void;
  /**
   * Mark the form dirty without writing field values.
   * Used by commitOnBlur list/checklist edits that stay local until submit.
   */
  markDirty?: () => void;
}

/** Discussion config for form discussion button (schemaId + instanceId) */
export interface FormDiscussionConfig {
  schemaId: string;
  instanceId: string;
  currentUserId?: string;
}

export interface FormWrapperProps {
  schema: FormSchema;
  /** When provided in edit mode, shows a Discussions button in the form actions */
  discussionConfig?: FormDiscussionConfig;
  onSubmit: (
    data: FormData,
    options?: { isIncomplete?: boolean; closeOnSuccess?: boolean },
  ) => void | Promise<void | { id?: string; data?: { id?: string } }>;
  onReset?: () => void;
  onCancel?: () => void;
  onFieldChange?: (fieldName: string, value: any) => void;
  /** Called whenever live form values change (including after reset / initial hydrate). */
  onValuesChange?: (values: FormData) => void;
  initialValues?: FormData;
  referenceEntityData?: Record<string, any>;
  /** Parent business schema when rendering an action-form opened from quick actions. */
  parentFormSchema?: FormSchema;
  validationMode?: 'onChange' | 'onBlur' | 'onSubmit';
  disabled?: boolean;
  className?: string;
  children?: React.ReactNode;
  onMount?: (submitFn: () => Promise<{ isValid: boolean; isIncomplete: boolean }>) => void;
  /** Called when form dirty / submit state changes (unsaved warning, modal close lock). */
  onFormStateChange?: (state: { dirty: boolean; isSubmitting: boolean }) => void;
  hideActions?: boolean;
  /**
   * Tooltip / reason when submit is disabled for a lock (e.g. process-flow assignee lock).
   * Shown on the Update button while the action bar remains visible.
   */
  submitDisabledReason?: string | null;
  /** Show Reset in the form action bar. Default false. */
  showReset?: boolean;
  /** Show Cancel in the form action bar. Default false. */
  showCancel?: boolean;
  error?: string | null;
  message?: string | null;
  errorStatusCode?: number;
  onErrorDismiss?: () => void;
  hideCollapseExpandButtons?: boolean; // Hide collapse/expand all buttons
  forceExpandedSections?: boolean; // Force all sections to be expanded
  hideGoToTopButton?: boolean; // Hide go to top button
  /** When true, form fields are wrapped with cursor-target and onElementClick is used for annotation flow (e.g. app builder preview modal). */
  annotationMode?: boolean;
  /** Called when user clicks a form element in annotation mode. formElementId is field name or section[index].fieldName. */
  onElementClick?: (formElementId: string, fieldLabel?: string) => void;
  /** Optional list of field IDs that already have annotations (used in annotation preview UIs). */
  annotatedFields?: string[];
  /**
   * When set with `schema.contentTypes`, resolves read-only / hidden / required for that profile.
   * Omit or null to use schema defaults only.
   */
  activeContentTypeId?: string | null;
  /**
   * When true, ignore all content-type profiles (flow activity, business-rule switch, and schema default).
   * Fields/sections stay fully visible and editable — used for process-flow admin edit bypass.
   */
  suppressContentTypeRules?: boolean;
  /**
   * Builder-only: show settings controls and call back to edit rules for a wizard, section, or field.
   */
  contentTypeEditorChrome?: {
    onOpenRuleEditor: (ctx: ContentTypeEditorChromeContext) => void;
  };
  /**
   * When true, wizard "Next" only advances the step without validating the current step.
   * Use for read-only previews (e.g. content-type profile preview in the schema builder).
   */
  skipWizardStepValidation?: boolean;
  /**
   * Rendered inside the form context at the top of the form body (before alerts/fields).
   * Use for toolbars that call `useFormContext().actions.getValues?.()` (e.g. content-type preview Apply).
   */
  formLeadingToolbar?: React.ReactNode;
  /**
   * Rendered above the first form section (after action bar / alerts).
   * Use for process-flow sticky notes and similar context blocks.
   */
  formBeforeSections?: React.ReactNode;
  /**
   * View-as / change-user target for process-flow sticky create and assignee checks.
   */
  processFlowActingAsUserId?: string;
  /**
   * Inbox row human_task id so Send completes that collaborative subtask
   * (not another open sibling on the same instance).
   */
  processFlowPreferredHumanTaskId?: string;
  /**
   * When true, show the in-form process-flow Send control even if bindings
   * eligibility has not hydrated yet (task-inbox already authorized the action).
   */
  processFlowForceCanSend?: boolean;
  /** Called after a successful process-flow Send from the form toolbar. */
  onProcessFlowSent?: () => void;
  /**
   * Optional field names to visually emphasize with the same dashed border style used by
   * content-type explicit field rules. Useful for rule testing/insight flows.
   */
  highlightedFieldNames?: string[];
  /**
   * When not `false` and the schema has content types with `businessRuleIds`, evaluates linked rules
   * against current values and switches the active content type accordingly.
   */
  autoSwitchContentTypeByBusinessRules?: boolean;
  /**
   * When true with `activeContentTypeId`, merges the flow activity profile with all
   * business-rule-satisfied profiles (stricter field rules win).
   */
  mergeFlowActivityWithBusinessRules?: boolean;
  /**
   * When set, replaces per-profile content-type maps (e.g. merged preview: multiple profiles satisfied by business rules).
   * Field map keys are field **names** (same as `buildContentTypeFieldUiMap`).
   */
  contentTypeMergedPreviewMaps?: {
    fieldUi: Record<
      string,
      {
        hidden: boolean;
        readonly: boolean;
        required: boolean;
        ruleType: ContentTypeRuleType;
        showRuleRequiredInChrome?: boolean;
      }
    >;
    sectionHidden: Record<string, boolean>;
    wizardHints?: Record<
      string,
      {
        hidden: boolean;
        hasExplicitRule: boolean;
        ruleType?: ContentTypeRuleType;
        ruleRequired?: boolean;
      }
    >;
  } | null;
  /**
   * With `contentTypeMergedPreviewMaps`, use this merged rule list for dashed “explicit rule” chrome
   * (same shape as {@link buildContentTypeExplicitRuleFlagsFromRules}). Omit to derive chrome from `activeContentTypeId` only.
   */
  contentTypeMergedPreviewRulesForChrome?: ContentTypeRule[] | null;
  /** When true with merged preview maps, hides dashed “explicit rule” chrome on sections/fields/wizards. */
  suppressContentTypeExplicitRuleChrome?: boolean;
  /**
   * When set, use this ordered list of content-type ids for {@link mergeInitialValuesWithDefaults} / CT field
   * defaults instead of {@link resolveOrderedContentTypeIdsForFieldDefaults}. Use with
   * `autoSwitchContentTypeByBusinessRules={false}` and `contentTypeMergedPreviewMaps` (e.g. schema builder
   * simulate) so defaults follow the **same** satisfied profiles as the merged preview, including when
   * those profiles depend on live form values.
   */
  contentTypeDefaultProfileIdsOverride?: string[];
  /**
   * When true and the schema defines content types, shows “Content types & business rules” in the actions ⋯ menu
   * (next to quick actions) and opens a read-only business-rule / content-type viewer using live form values.
   */
  enableRuntimeBusinessRuleSimulator?: boolean;
  /**
   * Edit-mode entity menu handlers (print uses shared builder; delete / graph / whiteboards from parent).
   * Audit trail opens inside the form (like discussions); `onAuditTrail` is unused.
   */
  entityRowMenuHandlers?: {
    onDelete?: () => void;
    onAuditTrail?: () => void;
    onGraphAnalysis?: () => void;
    onWhiteboards?: () => void;
  };
}

export interface FormSectionProps {
  section: FormSection;
  schema: FormSchema; // Schema needed to get fields for the section
  values: FormData;
  errors: FormErrors;
  touched: FormTouched;
  onChange: (fieldName: string, value: any) => void;
  /** Sync relation section rows for validation without marking the form dirty */
  onSyncSectionValue?: (fieldName: string, value: any) => void;
  onBlur: (fieldName: string) => void;
  onFocus: (fieldName: string) => void;
  disabled?: boolean;
  repeatingItems?: any[];
  onAddRepeatingItem?: () => void;
  onRemoveRepeatingItem?: (index: number) => void;
  initialState?: 'expanded' | 'collapsed'; // New prop for initial state
  isExpanded?: boolean; // Controlled expanded state
  onToggleExpanded?: () => void; // Callback to toggle expanded state
  addItemError?: string | Array<Record<string, string>> | null; // Error message to display under the Add button (string or translation array)
  refreshRelationsTrigger?: number; // Trigger to refresh relations (increments when relations change)
  isAddingItem?: boolean; // Whether the add item modal is currently open (for loading state)
  /** Pending relation IDs from picker selection (deferred until form save) */
  pendingSelectedIds?: string[];
  /** Entity data for pending selected items (id -> entity) */
  pendingSelectedEntities?: Record<string, any>;
  /** Pending relation IDs from add flow (deferred until form save) */
  pendingAddedIds?: string[];
  /** Entity data for pending added items (id -> entity) */
  pendingAddedEntities?: Record<string, any>;
  /** Called when user selects from picker - stores IDs for deferred relation creation */
  onAddPendingSelected?: (sectionId: string, ids: string[], entities?: any[]) => void;
  /** Called when user removes a pending item - if wasAdded, also deletes the orphan entity */
  onRemovePending?: (sectionId: string, targetId: string, wasAdded: boolean) => void;
  /** Called when Bulk AI Generator creates incomplete entities for this section */
  onBulkAiItemsCreated?: (sectionId: string, entities: any[]) => void;
  /** When true, wrap each field in a cursor-target div and call onElementClick on click (for annotation flow). */
  annotationMode?: boolean;
  /** Called when user clicks a form element in annotation mode. formElementId is field name or section[index].fieldName. */
  onElementClick?: (formElementId: string, fieldLabel?: string) => void;
  /** Optional list of field IDs that already have annotations (used in annotation preview UIs). */
  annotatedFields?: string[];
  /** Effective display state from active content type (by field name, including repeating paths). */
  contentTypeFieldUi?: Record<
    string,
    {
      hidden: boolean;
      readonly: boolean;
      required: boolean;
      ruleType: ContentTypeRuleType;
      showRuleRequiredInChrome?: boolean;
      /** Content-type field rule override for picker/multiselect max items. */
      maxItems?: number;
    }
  >;
  contentTypeEditorChrome?: {
    onOpenRuleEditor: (ctx: ContentTypeEditorChromeContext) => void;
  };
  /** When true, section body is replaced by a hidden placeholder (content-type hidden on section or wizard). */
  contentTypeSectionHidden?: boolean;
  /** Active content-type rule row for this section (builder preview icons). */
  contentTypeSectionRulePreview?: { ruleType: ContentTypeRuleType; ruleRequired?: boolean } | null;
  /** True when this section has its own rule row for the active content type (dashed border hint). */
  contentTypeSectionHasExplicitRule?: boolean;
  /** Field names that have their own rule row for the active content type (dashed border hint). */
  contentTypeExplicitFieldRule?: Record<string, boolean>;
  /** Business-rule / simulate highlights (dashed border); separate from content-type explicit rules. */
  highlightedFieldRuleMap?: Record<string, boolean>;
  /** Field names rendered by FormSystemSection — hide duplicates from schema sections */
  systemSectionFieldNames?: ReadonlySet<string>;
}

export interface RepeatingSectionProps {
  section: FormSection;
  items: any[];
  onAdd: () => void;
  onRemove: (index: number) => void;
  renderItem: (item: any, index: number) => React.ReactNode;
  values: FormData;
  errors: FormErrors;
  touched: FormTouched;
  onChange: (fieldName: string, value: any) => void;
  onBlur: (fieldName: string) => void;
  onFocus: (fieldName: string) => void;
  disabled?: boolean;
}

/**
 * Optional fields on **process-version** (and similar) record payloads after Flow integration.
 * Stored with form data JSON, not on `FormSchema` itself.
 */
export interface ProcessVersionPublishFields {
  isPublished?: boolean;
  publishedAt?: string;
  publishedBy?: unknown;
  description?: string;
  inactive?: boolean;
  flowDefinitionKey?: string;
  flowDefinitionVersion?: string;
  lastPublishError?: unknown;
  /** Record-level gate for showing publish UI when schema `allowPublish` is true. */
  allowPublish?: boolean;
}

// Relation data interface for all-data-relations.json
export interface DataRelation {
  id: string;
  sourceSchema: string;
  sourceId: string;
  targetSchema: string;
  targetId: string;
  relationTypeId: string;
  /**
   * Optional field identifier (form field id) that owns this relation.
   * Used primarily for HAS_FIELD_VALUE relations to map back to specific fields.
   */
  fieldId?: string;
  /**
   * Row/display order on the edge.
   * Used for HAS_KEY_VALUE_DATA and for connectToSchema repeating-section relations when allowReorder is enabled.
   */
  sortOrder?: number;
  /**
   * When true, this edge is the current/active relation among siblings
   * (same source + relationTypeId). Radio behavior on Genora writes.
   */
  isCurrent?: boolean;
  /** Optional default flag on the relation edge (Genora parity). */
  default?: boolean;
  /** Logical instance id for HAS_KEY_VALUE_DATA edges (matches key-value instance `id`). */
  instanceId?: string;
  /**
   * Soft-delete flag for relations.
   * When true, relation is kept for history but should be treated as inactive.
   */
  inactive?: boolean;
  /** User who soft-deleted this relation (live graph / demo parity). */
  deletedBy?: string;
  /** ISO timestamp when the relation was soft-deleted. */
  deletedAt?: string;
  /**
   * Incomplete flag for relations.
   * When true, indicates that the target entity is incomplete.
   */
  incomplete?: boolean;
  createdAt?: string;
  updatedAt?: string;
  // Direction indicator for API responses - indicates whether this relation is from the perspective of source or target
  direction?: 'source' | 'target';
}
