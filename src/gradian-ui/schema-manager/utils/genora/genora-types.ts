/** Minimal Genora form-schema DSL types and component keyword maps. */

import type { FormField, FormSchema } from '../../types/form-schema';

export type GenoraSchemaType = NonNullable<FormSchema['schemaType']>;

/** `allow <token>` in Genora DSL → FormSchema flag */
export const GENORA_ALLOW_FLAG_TO_SCHEMA_KEY: Record<string, keyof FormSchema> = {
  startDate: 'allowDataStartDate',
  dueDate: 'allowDataDueDate',
  assignedTo: 'allowDataAssignedTo',
  assignedToProcessDefinition: 'allowDataAssignedToProcessDefinition',
  inactive: 'allowDataInactive',
  bookmark: 'allowDataBookmark',
  entityCode: 'allowDataEntityCode',
  force: 'allowDataForce',
  hardDelete: 'allowDataHardDelete',
  relatedTenants: 'allowDataRelatedTenants',
  publish: 'allowPublish',
  rowLevelSecurity: 'allowRowLevelSecurity',
  assignTo: 'allowAssignTo',
  referenceEntity: 'allowReferenceEntity',
  hierarchicalParent: 'allowHierarchicalParent',
  fillWithAi: 'allowFillWithAi',
  attachment: 'allowAttachment',
  timesheet: 'allowDataTimesheet',
  requireTimesheet: 'requireDataTimesheet',
};

/** Token-light Genora field type keywords (preferred in DSL). */
export type GenoraFieldType =
  | 'text'
  | 'textarea'
  | 'markdown'
  | 'number'
  | 'slider'
  | 'lookup'
  | 'singleChoice'
  | 'multipleChoice'
  | 'formula'
  | 'date'
  | 'datetime'
  | 'switch'
  | 'checkbox'
  | 'file'
  | 'radio';

/** Every supported form field component id. */
export const ALL_FORM_COMPONENTS = [
  'text',
  'search-input',
  'email',
  'tel',
  'number',
  'slider',
  'password',
  'apiKey',
  'url',
  'textarea',
  'markdown',
  'markdown-input',
  'ai-response',
  'json',
  'survey-response',
  'graph',
  'opc-designer',
  'template-designer',
  'whiteboard',
  'whiteboard-scene',
  'presentation-slider',
  'select',
  'multi-select',
  'checkbox',
  'checkbox-list',
  'radio',
  'radio-toggle',
  'date',
  'datetime-local',
  'datetime',
  'file',
  'picker',
  'popup-picker',
  'icon',
  'image-text',
  'image-viewer',
  'name',
  'avatar',
  'color-picker',
  'shape-picker',
  'rating',
  'badge',
  'countdown',
  'schedule',
  'cron-schedule',
  'code-viewer',
  'list-input',
  'language-selector',
  'key-value',
  'key-value-input',
  'keyValue',
  'keyvalueinput',
  'sortable-selector',
  'tag-input',
  'toggle',
  'toggle-group',
  'switch',
  'signature-pad',
  'formula',
  'risk-action-priority',
  'checklist',
  'swipe-button',
  'coupon',
  'coupon-reveal',
  'letter-template',
] as const satisfies readonly FormField['component'][];

export type FormComponentId = (typeof ALL_FORM_COMPONENTS)[number];

const FORM_COMPONENT_SET = new Set<string>(ALL_FORM_COMPONENTS);

export function isFormComponentKeyword(token: string): token is FormComponentId {
  return FORM_COMPONENT_SET.has(token);
}

export const COMPONENT_TO_GENORA: Partial<Record<FormField['component'], GenoraFieldType | FormComponentId>> = {
  text: 'text',
  textarea: 'textarea',
  markdown: 'markdown',
  'markdown-input': 'markdown',
  number: 'number',
  slider: 'slider',
  picker: 'lookup',
  'popup-picker': 'lookup',
  select: 'singleChoice',
  radio: 'radio',
  'radio-toggle': 'radio',
  'toggle-group': 'singleChoice',
  toggle: 'switch',
  'multi-select': 'multipleChoice',
  'checkbox-list': 'multipleChoice',
  'tag-input': 'multipleChoice',
  email: 'email',
  tel: 'tel',
  url: 'url',
  password: 'password',
  name: 'name',
  rating: 'rating',
  formula: 'formula',
  'risk-action-priority': 'risk-action-priority',
  date: 'date',
  datetime: 'datetime',
  'datetime-local': 'datetime',
  switch: 'switch',
  checkbox: 'checkbox',
  file: 'file',
  'search-input': 'search-input',
  'list-input': 'list-input',
  'language-selector': 'language-selector',
  'key-value': 'key-value',
  'key-value-input': 'key-value-input',
  keyValue: 'keyValue',
  keyvalueinput: 'keyvalueinput',
  'sortable-selector': 'sortable-selector',
  'signature-pad': 'signature-pad',
  checklist: 'checklist',
  'swipe-button': 'swipe-button',
  coupon: 'coupon',
  'coupon-reveal': 'coupon',
  'letter-template': 'letter-template',
  'code-viewer': 'code-viewer',
  'color-picker': 'color-picker',
  'shape-picker': 'shape-picker',
  'image-text': 'image-text',
  'image-viewer': 'image-viewer',
  avatar: 'avatar',
  badge: 'badge',
  countdown: 'countdown',
  schedule: 'schedule',
  'cron-schedule': 'schedule',
  icon: 'icon',
  graph: 'graph',
  'opc-designer': 'opc-designer',
  'template-designer': 'template-designer',
  whiteboard: 'whiteboard',
  'whiteboard-scene': 'whiteboard-scene',
  'presentation-slider': 'presentation-slider',
  'ai-response': 'ai-response',
  json: 'json',
  'survey-response': 'survey-response',
  apiKey: 'apiKey',
};

export const GENORA_TO_COMPONENT: Record<GenoraFieldType, FormField['component']> = {
  text: 'text',
  textarea: 'textarea',
  markdown: 'markdown',
  number: 'number',
  slider: 'slider',
  lookup: 'picker',
  singleChoice: 'select',
  multipleChoice: 'multi-select',
  formula: 'formula',
  date: 'date',
  datetime: 'datetime',
  switch: 'switch',
  checkbox: 'checkbox',
  file: 'file',
  radio: 'radio',
};

/** Convenience aliases accepted in Genora DSL field lines. */
export const GENORA_FIELD_KEYWORD_ALIASES: Record<string, string> = {
  integer: 'number',
  attachment: 'file',
  'coupon-reveal': 'coupon',
};

export function resolveGenoraFieldKeyword(keyword: string): string {
  return GENORA_FIELD_KEYWORD_ALIASES[keyword] ?? keyword;
}

export function getCanonicalComponentForGenoraType(
  genoraType: GenoraFieldType,
): FormField['component'] {
  return GENORA_TO_COMPONENT[genoraType];
}

export function exportKeywordForComponent(component: FormField['component']): string {
  return String(COMPONENT_TO_GENORA[component] ?? component);
}

export function resolveFormComponent(
  keyword: string,
  componentOverride?: string,
): FormField['component'] {
  const override = componentOverride?.trim();
  if (override && isFormComponentKeyword(override)) {
    return override;
  }
  const resolved = resolveGenoraFieldKeyword(keyword);
  if (isFormComponentKeyword(resolved)) {
    return resolved;
  }
  if (resolved in GENORA_TO_COMPONENT) {
    return GENORA_TO_COMPONENT[resolved as GenoraFieldType];
  }
  return 'text';
}

export function needsComponentTypeHint(
  component: FormField['component'],
  keyword: string,
): boolean {
  const canonical = getCanonicalComponentForGenoraType(keyword as GenoraFieldType);
  if (keyword in GENORA_TO_COMPONENT) {
    return component !== canonical;
  }
  return keyword !== component;
}

export interface GenoraFenceMeta {
  schemaId?: string;
  instanceId?: string;
}

export interface GenoraValuesDoc {
  schemaId: string;
  instanceId?: string;
  values: Record<string, unknown>;
}

export interface GenoraParseResult<T> {
  ok: boolean;
  data?: T;
  error?: string;
}

/** Reserved top-level / structural DSL tokens (not field keywords). */
export const GENORA_RESERVED_KEYWORDS = new Set([
  'schema',
  'section',
  'wizard',
  'allow',
  'display',
  'plural',
  'description',
  'icon',
  'extensions',
  'repeating',
  'options',
  'option',
  'values',
  'schemaType',
  'showInNavigation',
  'schemaCode',
  'json',
]);

export function isFieldLineKeyword(token: string): boolean {
  if (GENORA_RESERVED_KEYWORDS.has(token)) return false;
  if (token in GENORA_FIELD_KEYWORD_ALIASES) return true;
  if (token in GENORA_TO_COMPONENT) return true;
  return isFormComponentKeyword(token);
}
