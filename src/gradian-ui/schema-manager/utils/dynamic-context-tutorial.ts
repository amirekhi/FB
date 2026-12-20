/**
 * Developer-facing catalog for {{dynamic}} template placeholders used in
 * field defaults, source URLs, query params, more-info URLs, and related config.
 */

export type DynamicTutorialCategoryId =
  | 'overview'
  | 'now'
  | 'appContext'
  | 'formData'
  | 'userData'
  | 'referenceData'
  | 'pageData'
  | 'formSchema'
  | 'field'
  | 'threshold'
  | 'graph'
  | 'formRelation';

export type DynamicTutorialUsage =
  | 'defaultValue'
  | 'sourceUrl'
  | 'queryParams'
  | 'moreInfo'
  | 'excludeIds'
  | 'any';

export interface DynamicTutorialSample {
  /** Exact template string developers can paste */
  template: string;
  /** Example resolved value (illustrative) */
  resultExample: string;
  /** Short explanation */
  description: string;
}

export interface DynamicTutorialCategory {
  id: DynamicTutorialCategoryId;
  title: string;
  summary: string;
  /** Surfaces where this category commonly appears */
  usages: DynamicTutorialUsage[];
  /** Field components that should pin this category first */
  recommendedForComponents: string[];
  samples: DynamicTutorialSample[];
  notes?: string[];
}

function normalizeComponent(component: string | undefined): string {
  return (component ?? '').trim().toLowerCase().replace(/_/g, '-');
}

const DATE_COMPONENTS = new Set([
  'date',
  'datetime',
  'datetime-local',
  'datetime-input',
  'datetime-picker-calendar',
  'date-picker-calendar',
  'time',
]);

const PICKER_COMPONENTS = new Set([
  'picker',
  'popup-picker',
  'multi-select',
  'multiselect',
  'select',
  'badge-selector',
  'checkbox-list',
  'radio',
  'toggle-group',
]);

const TEXT_COMPONENTS = new Set([
  'text',
  'textarea',
  'name',
  'email',
  'url',
  'phone',
  'number',
  'hidden',
]);

export const DYNAMIC_CONTEXT_TUTORIAL_CATEGORIES: DynamicTutorialCategory[] = [
  {
    id: 'overview',
    title: 'Overview',
    summary:
      'Templates use {{contextKey.path}} syntax and are resolved when a new record is created, when URLs are fetched, and when more-info links open. Unresolved placeholders become empty strings.',
    usages: ['any'],
    recommendedForComponents: [],
    samples: [
      {
        template: '{{appContext.selectedCompanyId}}',
        resultExample: '01K94V4PJSFKCXS6AVX07P86N5',
        description: 'Company id from the active company store.',
      },
      {
        template: '{{formData.status.id}}',
        resultExample: 'OPEN',
        description: 'Nested form value; pickers resolve to the first selected item’s id.',
      },
      {
        template: '{{now}}',
        resultExample: '2026-10-23T12:00:00.000Z',
        description: 'Current timestamp as ISO datetime (ideal for datetime defaults).',
      },
    ],
    notes: [
      'Enable “Dynamic template” on Default value to type placeholders instead of using the field control.',
      'Same replacer powers sourceUrl, queryParams, moreInfo.url, excludeIds, and dashboard dataSourceUrl.',
      'Dot paths support nested objects; arrays are treated as their first element when you access a property (e.g. formData.part.id).',
    ],
  },
  {
    id: 'now',
    title: 'Date & time — {{now}}',
    summary:
      'Use for date / datetime defaults that should be “now” or an offset from now when the form opens.',
    usages: ['defaultValue'],
    recommendedForComponents: [...DATE_COMPONENTS],
    samples: [
      {
        template: '{{now}}',
        resultExample: '2026-10-23T12:00:00.000Z',
        description: 'Exact current moment (ISO). Datetime fields store ISO; date fields parse the calendar day.',
      },
      {
        template: '{{now+1H}}',
        resultExample: '2026-10-23T13:00:00.000Z',
        description: 'One hour ahead. Unit H = hours (h also accepted).',
      },
      {
        template: '{{now-30m}}',
        resultExample: '2026-10-23T11:30:00.000Z',
        description: 'Thirty minutes earlier. Unit m = minutes (case-sensitive).',
      },
      {
        template: '{{now+15s}}',
        resultExample: '2026-10-23T12:00:15.000Z',
        description: 'Fifteen seconds ahead. Unit s = seconds.',
      },
      {
        template: '{{now+1D}}',
        resultExample: '2026-10-24T12:00:00.000Z',
        description: 'Tomorrow. Unit D / d = days.',
      },
      {
        template: '{{now+1M}}',
        resultExample: '2026-11-23T12:00:00.000Z',
        description: 'One calendar month ahead. Unit M = months (uppercase).',
      },
      {
        template: '{{now+1Y}}',
        resultExample: '2027-10-23T12:00:00.000Z',
        description: 'One year ahead. Unit Y / y = years.',
      },
    ],
    notes: [
      'Syntax: {{now}} or {{now±Nunit}} with a single offset (e.g. {{now+1H}}, {{now-7D}}).',
      'Units: H/h hours · m minutes · s seconds · M months · D/d days · Y/y years.',
      'Do not mix units in one token (no {{now+1H30m}}); use one offset per placeholder.',
    ],
  },
  {
    id: 'appContext',
    title: 'App context — {{appContext.*}}',
    summary:
      'Tenant, company, and signed-in user from global stores. Best for picker defaults (current user) and company-scoped URLs.',
    usages: ['defaultValue', 'sourceUrl', 'queryParams', 'moreInfo', 'excludeIds'],
    recommendedForComponents: [...PICKER_COMPONENTS],
    samples: [
      {
        template: '{{appContext.currentUser}}',
        resultExample: '[{ id: "01K…", label: "Ada Lovelace" }]',
        description:
          'Current user id. On picker / select defaults this is coerced to a selected option array with label.',
      },
      {
        template: '{{appContext.currentUserId}}',
        resultExample: '01KBF8N88CG4YPK6VDNQAE420Z',
        description: 'Alias of userId — bare id string (also works for pickers).',
      },
      {
        template: '{{appContext.user.email}}',
        resultExample: 'ada@example.com',
        description: 'Nested property on the user object.',
      },
      {
        template: '{{appContext.selectedCompanyId}}',
        resultExample: '01K94V4PJSFKCXS6AVX07P86N5',
        description: 'Active company id — common in queryParams and lookup URLs.',
      },
      {
        template: '{{appContext.companyName}}',
        resultExample: 'CinnaGen',
        description: 'Display name of the selected company.',
      },
      {
        template: '{{appContext.tenantId}}',
        resultExample: '42',
        description: 'Active tenant id.',
      },
      {
        template: '{{appContext.username}}',
        resultExample: 'ada',
        description: 'Signed-in username.',
      },
    ],
    notes: [
      'Aliases: currentUser ≈ user, currentUserId ≈ userId.',
      'When a picker default is exactly {{appContext.currentUser}} (or user / userId aliases), the form fills a proper selection object.',
      'Example deviation field: Detected By → {{appContext.currentUser}}.',
    ],
  },
  {
    id: 'formData',
    title: 'Form values — {{formData.*}}',
    summary:
      'Other fields on the same form (or repeating-row values). Useful for dependent defaults, URLs, and query params.',
    usages: ['defaultValue', 'sourceUrl', 'queryParams', 'moreInfo'],
    recommendedForComponents: [...TEXT_COMPONENTS, ...PICKER_COMPONENTS],
    samples: [
      {
        template: '{{formData.name}}',
        resultExample: 'Batch deviation #12',
        description: 'Plain text / number field by name.',
      },
      {
        template: '{{formData.part.id}}',
        resultExample: '10697',
        description: 'First selected picker item id (even if the value is stored as an array).',
      },
      {
        template: '{{formData.status.[0].id}}',
        resultExample: 'OPEN',
        description: 'Explicit array index access.',
      },
      {
        template: '/api/lookups/options/…?PartIDs={{formData.part.id}}',
        resultExample: '/api/lookups/options/…?PartIDs=10697',
        description: 'Embed in sourceUrl or queryParams for dependent lookups.',
      },
    ],
    notes: [
      'Use the field’s `name` (API key), not its label or id.',
      'On create, formData may still be empty when defaults first resolve — prefer appContext / now for true “initial” defaults.',
    ],
  },
  {
    id: 'userData',
    title: 'User data — {{userData.*}}',
    summary:
      'The signed-in user object placed into the form dynamic context (same person as appContext.user, available as userData).',
    usages: ['defaultValue', 'sourceUrl', 'queryParams'],
    recommendedForComponents: [...TEXT_COMPONENTS, ...PICKER_COMPONENTS],
    samples: [
      {
        template: '{{userData.email}}',
        resultExample: 'ada@example.com',
        description: 'Email from the form user context.',
      },
      {
        template: '{{userData.id}}',
        resultExample: '01KBF8N88CG4YPK6VDNQAE420Z',
        description: 'User id — similar to {{appContext.userId}}.',
      },
      {
        template: '{{userData.username}}',
        resultExample: 'ada',
        description: 'Username string.',
      },
    ],
    notes: [
      'Prefer {{appContext.currentUser}} for user picker defaults (label enrichment).',
      'userData is synced when the form mounts from the user store.',
    ],
  },
  {
    id: 'referenceData',
    title: 'Reference entity — {{referenceData.*}}',
    summary:
      'Parent / reference entity payload when creating a related record (e.g. child form opened from a detail page).',
    usages: ['defaultValue', 'sourceUrl', 'queryParams'],
    recommendedForComponents: [...TEXT_COMPONENTS, ...DATE_COMPONENTS, ...PICKER_COMPONENTS],
    samples: [
      {
        template: '{{referenceData.username}}',
        resultExample: 'jdoe',
        description: 'Copy a property from the reference entity into a text default.',
      },
      {
        template: '{{referenceData.firstName}} {{referenceData.lastName}}',
        resultExample: 'Jane Doe',
        description: 'Combine multiple placeholders in one string default.',
      },
      {
        template: '{{referenceData.issueDate}}',
        resultExample: '2026-09-01',
        description: 'Date carried from the parent record.',
      },
    ],
    notes: [
      'Only populated when the form is opened with referenceEntityData (related create flows).',
      'Translation arrays on reference fields resolve to the active locale label when possible.',
    ],
  },
  {
    id: 'pageData',
    title: 'Page / URL — {{pageData.*}}',
    summary: 'Browser location: host, path, and query string parameters.',
    usages: ['sourceUrl', 'queryParams', 'moreInfo', 'defaultValue'],
    recommendedForComponents: [...TEXT_COMPONENTS],
    samples: [
      {
        template: '{{pageData.query.inquiry_id}}',
        resultExample: 'inq-100',
        description: 'Query parameter from the current URL.',
      },
      {
        template: '{{pageData.pathname}}',
        resultExample: '/page/quality-event-records',
        description: 'Current path.',
      },
      {
        template: '{{pageData.host}}',
        resultExample: 'localhost:3000',
        description: 'Host including port.',
      },
      {
        template: '{{pageData.origin}}',
        resultExample: 'http://localhost:3000',
        description: 'Full origin.',
      },
    ],
    notes: ['pageData is read fresh from window.location in the browser.'],
  },
  {
    id: 'formSchema',
    title: 'Schema metadata — {{formSchema.*}} / {{parentFormSchema.*}}',
    summary: 'Active form schema (and optional parent schema) metadata such as id or name.',
    usages: ['sourceUrl', 'queryParams', 'defaultValue'],
    recommendedForComponents: [...TEXT_COMPONENTS],
    samples: [
      {
        template: '{{formSchema.id}}',
        resultExample: 'quality-event-records',
        description: 'Current schema id.',
      },
      {
        template: '{{formSchema.name}}',
        resultExample: 'Quality Event Records',
        description: 'Schema display name when present.',
      },
      {
        template: '{{parentFormSchema.id}}',
        resultExample: 'investigations',
        description: 'Parent schema when editing nested / related forms.',
      },
    ],
  },
  {
    id: 'field',
    title: 'Current field — {{field.value}}',
    summary:
      'Value of the field being rendered — mainly for moreInfo URLs so the modal can open the selected entity.',
    usages: ['moreInfo'],
    recommendedForComponents: [...PICKER_COMPONENTS, ...TEXT_COMPONENTS],
    samples: [
      {
        template: '/business/scm/parts/{{field.value}}',
        resultExample: '/business/scm/parts/000002772',
        description: 'More-info URL with the current field value (comma-separated ids for multi pickers).',
      },
      {
        template: '/business/scm/parts/{{field.value}}?company={{appContext.selectedCompanyId}}',
        resultExample: '/business/scm/parts/000002772?company=01K…',
        description: 'Combine field value with app context.',
      },
    ],
    notes: ['{{form.value}} is accepted as an alias of {{field.value}} in more-info URL resolution.'],
  },
  {
    id: 'threshold',
    title: 'Thresholds — {{threshold.*}}',
    summary: 'Per-band caption placeholders when rendering field threshold UI (from / to).',
    usages: ['any'],
    recommendedForComponents: ['number', 'slider', 'progress'],
    samples: [
      {
        template: '{{threshold.from}}',
        resultExample: '0',
        description: 'Lower bound of the active threshold band.',
      },
      {
        template: '{{threshold.to}}',
        resultExample: '100',
        description: 'Upper bound of the active threshold band.',
      },
    ],
    notes: ['Only available when threshold context is passed by the threshold renderer.'],
  },
  {
    id: 'graph',
    title: 'Graph navigation — {{nodeData.*}} / scalars',
    summary: 'Graph designer / expand URL templates: active node, relation type, and target schema.',
    usages: ['sourceUrl', 'queryParams'],
    recommendedForComponents: ['graph', 'opc-designer', 'picker'],
    samples: [
      {
        template: '{{nodeData.id}}',
        resultExample: '01KNODE…',
        description: 'Active graph node entity id.',
      },
      {
        template: '{{relationTypeId}}',
        resultExample: 'HAS_FIELD_VALUE',
        description: 'Selected relation type (scalar placeholder, no path).',
      },
      {
        template: '{{otherSchema}}',
        resultExample: 'users',
        description: 'Target schema id for expand templates.',
      },
      {
        template: '{{fieldId}}',
        resultExample: 'detected-by',
        description: 'Picker field id for HAS_FIELD_VALUE expands.',
      },
    ],
  },
  {
    id: 'formRelation',
    title: 'Relations (async) — {{formRelation.*}}',
    summary:
      'Resolved via replaceDynamicContextAsync for relation-backed URLs (not available in sync defaultValue resolution).',
    usages: ['sourceUrl', 'queryParams'],
    recommendedForComponents: [...PICKER_COMPONENTS],
    samples: [
      {
        template: '/api/all-relations/services/{{formRelation.services.id}}/service-scopes',
        resultExample: '/api/all-relations/services/svc-1/service-scopes',
        description: 'Async relation placeholder for dependent API routes.',
      },
    ],
    notes: [
      'Use for source URLs that must wait on related entities — not for synchronous field defaultValue.',
      'Prefer sync keys (formData / appContext / now) for defaults.',
    ],
  },
];

export function getRecommendedTutorialCategoryIds(
  component: string | undefined,
): DynamicTutorialCategoryId[] {
  const normalized = normalizeComponent(component);
  const recommended = DYNAMIC_CONTEXT_TUTORIAL_CATEGORIES.filter(
    (cat) => cat.id !== 'overview' && cat.recommendedForComponents.includes(normalized),
  ).map((cat) => cat.id);

  if (DATE_COMPONENTS.has(normalized) && !recommended.includes('now')) {
    recommended.unshift('now');
  }
  if (PICKER_COMPONENTS.has(normalized) && !recommended.includes('appContext')) {
    recommended.unshift('appContext');
  }

  return recommended;
}

export function getInitialTutorialCategoryId(
  component: string | undefined,
): DynamicTutorialCategoryId {
  const recommended = getRecommendedTutorialCategoryIds(component);
  return recommended[0] ?? 'overview';
}

export function getTutorialCategory(
  id: DynamicTutorialCategoryId,
): DynamicTutorialCategory | undefined {
  return DYNAMIC_CONTEXT_TUTORIAL_CATEGORIES.find((cat) => cat.id === id);
}

export function describeComponentForTutorial(component: string | undefined): string {
  const normalized = normalizeComponent(component);
  if (!normalized) return 'this field';
  if (DATE_COMPONENTS.has(normalized)) return `a ${normalized} (date/time) field`;
  if (PICKER_COMPONENTS.has(normalized)) return `a ${normalized} (selection) field`;
  return `a ${normalized} field`;
}
