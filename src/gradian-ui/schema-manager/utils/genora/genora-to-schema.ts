import type { FormField, FormSchema, FormSection, FormWizard } from '../../types/form-schema';
import {
  expressionToFormula,
  indentOf,
  parseBool,
  parseJsonBlock,
  parseNumber,
  unquote,
} from './genora-dsl-helpers';
import { mergeGenoraExtensions } from './genora-extensions';
import {
  GENORA_ALLOW_FLAG_TO_SCHEMA_KEY,
  isFieldLineKeyword,
  resolveFormComponent,
  type GenoraParseResult,
  type GenoraSchemaType,
} from './genora-types';

interface DraftWizard {
  id: string;
  title: string;
  icon?: string;
  order?: number;
}

interface DraftSection {
  id: string;
  title: string;
  order: number;
  columns?: number;
  icon?: string;
  wizardId?: string;
  description?: string;
  isRepeatingSection?: boolean;
  repeatingConfig?: FormSection['repeatingConfig'];
}

interface DraftField {
  keyword: string;
  name: string;
  label: string;
  sectionId: string;
  componentOverride?: string;
  fieldId?: string;
  order?: number;
  colSpan?: number;
  hidden?: boolean;
  disabled?: boolean;
  inactive?: boolean;
  /** DSL shorthand; maps to FormField `validation.required` (never a top-level FormField.required). */
  required?: boolean;
  readonly?: boolean;
  minLength?: number;
  maxLength?: number;
  pattern?: string;
  min?: number;
  max?: number;
  step?: number;
  format?: string;
  displayType?: FormField['displayType'];
  role?: FormField['role'];
  defaultValue?: string;
  unit?: string;
  expression?: string;
  placeholder?: string;
  targetSchema?: string;
  referenceEntityId?: string;
  sourceUrl?: string;
  pageSize?: number;
  mustSelectLeaves?: boolean;
  allowTranslation?: boolean;
  includeInSearch?: boolean;
  addButtonText?: string;
  metadata?: Record<string, unknown>;
  options?: Array<{ id: string; label: string; value: string; color?: string; icon?: string; disabled?: boolean }>;
}

function parseHeader(line: string): { id: string; label: string } | null {
  const m = /^schema\s+([a-zA-Z0-9_-]+)\s*(.*)$/.exec(line.trim());
  if (!m) return null;
  const id = m[1];
  const rest = m[2]?.trim() ?? '';
  const label = rest ? unquote(rest) : id;
  return { id, label };
}

function parseSectionHead(line: string): { id: string; title: string; attrs: string[] } | null {
  const m = /^section\s+([a-zA-Z0-9_-]+)\s*(.*)$/.exec(line.trim());
  if (!m) return null;
  const id = m[1];
  const rest = m[2]?.trim() ?? '';
  if (!rest) return { id, title: id, attrs: [] };
  const quoted = /^"([^"]*)"(?:\s+(.*))?$/.exec(rest);
  if (quoted) {
    return { id, title: unquote(`"${quoted[1]}"`), attrs: (quoted[2] ?? '').trim().split(/\s+/).filter(Boolean) };
  }
  const parts = rest.split(/\s+/);
  return { id, title: parts[0] ?? id, attrs: parts.slice(1) };
}

function parseWizardHead(line: string): { id: string; title: string; attrs: string[] } | null {
  const m = /^wizard\s+([a-zA-Z0-9_-]+)\s*(.*)$/.exec(line.trim());
  if (!m) return null;
  const id = m[1];
  const rest = m[2]?.trim() ?? '';
  if (!rest) return { id, title: id, attrs: [] };
  const quoted = /^"([^"]*)"(?:\s+(.*))?$/.exec(rest);
  if (quoted) {
    return { id, title: unquote(`"${quoted[1]}"`), attrs: (quoted[2] ?? '').trim().split(/\s+/).filter(Boolean) };
  }
  const parts = rest.split(/\s+/);
  return { id, title: parts[0] ?? id, attrs: parts.slice(1) };
}

function parseField(line: string): { keyword: string; name: string; label: string } | null {
  const m = /^([a-zA-Z][a-zA-Z0-9-]*)\s+([a-zA-Z_][a-zA-Z0-9_]*)\s*(.*)$/.exec(line.trim());
  if (!m) return null;
  if (!isFieldLineKeyword(m[1])) return null;
  const keyword = m[1];
  const name = m[2];
  const rest = m[3]?.trim() ?? '';
  return { keyword, name, label: rest ? unquote(rest) : name };
}

function parseOption(line: string): { id: string; label: string; color?: string; icon?: string; disabled?: boolean } | null {
  const m = /^option\s+([a-zA-Z0-9_-]+)\s*(.*)$/.exec(line.trim());
  if (!m) return null;
  const id = m[1];
  const rest = m[2]?.trim() ?? '';
  let label = id;
  let tail = rest;
  const quoted = /^"([^"]*)"(?:\s+(.*))?$/.exec(rest);
  if (quoted) {
    label = unquote(`"${quoted[1]}"`);
    tail = quoted[2] ?? '';
  } else if (rest) {
    const parts = rest.split(/\s+/);
    label = parts[0] ?? id;
    tail = parts.slice(1).join(' ');
  }
  const out: { id: string; label: string; color?: string; icon?: string; disabled?: boolean } = {
    id,
    label,
  };
  if (tail.includes('disabled')) out.disabled = true;
  const colorMatch = /\bcolor\s+([a-zA-Z0-9_-]+)/.exec(tail);
  if (colorMatch) out.color = colorMatch[1];
  const iconMatch = /\bicon\s+([a-zA-Z0-9_-]+)/.exec(tail);
  if (iconMatch) out.icon = iconMatch[1];
  return out;
}

function applySectionAttrs(section: DraftSection, attrs: string[]): void {
  for (let i = 0; i < attrs.length; i++) {
    const token = attrs[i];
    if (token === 'columns' && attrs[i + 1]) {
      section.columns = parseNumber(attrs[++i]);
      continue;
    }
    if (token === 'order' && attrs[i + 1]) {
      const order = parseNumber(attrs[++i]);
      if (order !== undefined) section.order = order;
      continue;
    }
    if (token === 'icon' && attrs[i + 1]) {
      section.icon = attrs[++i];
      continue;
    }
    if (token === 'wizard' && attrs[i + 1]) {
      section.wizardId = attrs[++i];
      continue;
    }
    if (token === 'description' && attrs[i + 1]) {
      section.description = unquote(attrs[++i]);
    }
  }
}

function applyWizardAttrs(wizard: DraftWizard, attrs: string[]): void {
  for (let i = 0; i < attrs.length; i++) {
    const token = attrs[i];
    if (token === 'icon' && attrs[i + 1]) {
      wizard.icon = attrs[++i];
      continue;
    }
    if (token === 'order' && attrs[i + 1]) {
      wizard.order = parseNumber(attrs[++i]);
    }
  }
}

function toFormField(draft: DraftField, index: number): FormField {
  const component = resolveFormComponent(draft.keyword, draft.componentOverride);
  const field: FormField = {
    id: draft.fieldId?.trim() || `genora-${draft.name}-${index}`,
    name: draft.name,
    label: draft.label,
    sectionId: draft.sectionId,
    component,
    order: draft.order ?? index,
    validation: {},
  };

  if (draft.required) field.validation!.required = true;
  if (draft.readonly) field.readonly = true;
  if (draft.minLength !== undefined) field.validation!.minLength = draft.minLength;
  if (draft.maxLength !== undefined) field.validation!.maxLength = draft.maxLength;
  if (draft.pattern) field.validation!.pattern = draft.pattern;
  if (draft.min !== undefined) field.validation!.min = draft.min;
  if (draft.max !== undefined) field.validation!.max = draft.max;
  if (draft.step !== undefined) field.validation!.step = draft.step;
  if (draft.placeholder) field.placeholder = draft.placeholder;
  if (draft.colSpan !== undefined) field.colSpan = draft.colSpan;
  if (draft.hidden) field.hidden = true;
  if (draft.disabled) field.disabled = true;
  if (draft.inactive) field.inactive = true;
  if (draft.displayType) field.displayType = draft.displayType;
  if (draft.role) field.role = draft.role;
  if (draft.allowTranslation) field.allowTranslation = true;
  if (draft.includeInSearch) field.includeInSearch = true;
  if (draft.sourceUrl) field.sourceUrl = draft.sourceUrl;
  if (draft.pageSize !== undefined) field.pageSize = draft.pageSize;
  if (draft.mustSelectLeaves) field.mustSelectLeaves = true;
  if (draft.addButtonText) {
    (field as FormField & { addButtonText?: string }).addButtonText = draft.addButtonText;
  }
  if (draft.defaultValue !== undefined) {
    try {
      field.defaultValue = JSON.parse(draft.defaultValue);
    } catch {
      field.defaultValue = draft.defaultValue;
    }
  }

  if (draft.format === 'currency') {
    field.displayType = 'currency';
  } else if (draft.format === 'percentage') {
    field.displayType = 'percentage';
  }

  if (
    component === 'picker' ||
    component === 'popup-picker' ||
    component === 'select' ||
    component === 'multi-select' ||
    component === 'radio' ||
    component === 'radio-toggle' ||
    component === 'toggle-group' ||
    component === 'checkbox-list' ||
    component === 'tag-input'
  ) {
    if (draft.targetSchema) field.targetSchema = draft.targetSchema;
    if (draft.referenceEntityId) {
      (field as FormField & { referenceEntityId?: string }).referenceEntityId = draft.referenceEntityId;
    }
    // Genora DSL only emits `source parameter-items "<groupId>"` — restore relation defaults.
    if (field.targetSchema === 'parameter-items' && draft.referenceEntityId) {
      field.referenceSchema = field.referenceSchema || 'parameter-groups';
      field.referenceRelationTypeId = field.referenceRelationTypeId || 'HAS_PARAMETER_ITEM';
    }
  }

  if (component === 'formula') {
    field.formula = draft.expression ? expressionToFormula(draft.expression) : '';
    field.formulaConfig = {
      showEditor: false,
      ...(draft.format === 'currency' ? { format: 'currency' as const } : {}),
      ...(draft.format === 'percentage' ? { format: 'percentage' as const } : {}),
      ...(draft.unit ? { unit: draft.unit } : {}),
    };
    // Do not set field.readonly — FormulaField already keeps the value input read-only.
    // Mapping readonly → disabled would disable formula viewer / refresh actions in embeds.
  } else if (draft.unit) {
    field.formulaConfig = { ...(field.formulaConfig ?? {}), unit: draft.unit };
  }

  if (draft.metadata) field.metadata = draft.metadata;
  if (draft.options?.length) {
    field.options = draft.options.map((o) => ({
      id: o.id,
      label: o.label,
      value: o.value,
      ...(o.color ? { color: o.color } : {}),
      ...(o.icon ? { icon: o.icon } : {}),
      ...(o.disabled ? { disabled: true } : {}),
    }));
  }

  return field;
}

function applyFieldProperty(draft: DraftField, trimmed: string): boolean {
  if (trimmed.startsWith('type ')) {
    draft.componentOverride = trimmed.slice('type '.length).trim();
    return true;
  }
  if (trimmed.startsWith('id ')) {
    draft.fieldId = trimmed.slice('id '.length).trim();
    return true;
  }
  if (trimmed.startsWith('order ')) {
    draft.order = parseNumber(trimmed.slice('order '.length));
    return true;
  }
  if (trimmed.startsWith('colSpan ')) {
    draft.colSpan = parseNumber(trimmed.slice('colSpan '.length));
    return true;
  }
  if (trimmed === 'hidden') {
    draft.hidden = true;
    return true;
  }
  if (trimmed === 'disabled') {
    draft.disabled = true;
    return true;
  }
  if (trimmed === 'inactive') {
    draft.inactive = true;
    return true;
  }
  if (trimmed === 'required') {
    draft.required = true;
    return true;
  }
  if (trimmed === 'readonly') {
    draft.readonly = true;
    return true;
  }
  if (trimmed === 'mustSelectLeaves') {
    draft.mustSelectLeaves = true;
    return true;
  }
  if (trimmed === 'allowTranslation') {
    draft.allowTranslation = true;
    return true;
  }
  if (trimmed === 'includeInSearch') {
    draft.includeInSearch = true;
    return true;
  }
  if (trimmed.startsWith('minLength ')) {
    draft.minLength = parseNumber(trimmed.slice('minLength '.length));
    return true;
  }
  if (trimmed.startsWith('maxLength ')) {
    draft.maxLength = parseNumber(trimmed.slice('maxLength '.length));
    return true;
  }
  if (trimmed.startsWith('pattern ')) {
    draft.pattern = unquote(trimmed.slice('pattern '.length).trim());
    return true;
  }
  if (trimmed.startsWith('min ')) {
    draft.min = parseNumber(trimmed.slice(4).trim());
    return true;
  }
  if (trimmed.startsWith('max ')) {
    draft.max = parseNumber(trimmed.slice(4).trim());
    return true;
  }
  if (trimmed.startsWith('step ')) {
    draft.step = parseNumber(trimmed.slice(5).trim());
    return true;
  }
  if (trimmed.startsWith('format ')) {
    draft.format = trimmed.slice(7).trim();
    return true;
  }
  if (trimmed.startsWith('displayType ')) {
    draft.displayType = trimmed.slice('displayType '.length).trim() as FormField['displayType'];
    return true;
  }
  if (trimmed.startsWith('role ')) {
    draft.role = trimmed.slice('role '.length).trim() as FormField['role'];
    return true;
  }
  if (trimmed.startsWith('unit ')) {
    draft.unit = unquote(trimmed.slice(5).trim());
    return true;
  }
  if (trimmed.startsWith('expression ')) {
    draft.expression = unquote(trimmed.slice('expression '.length).trim());
    return true;
  }
  if (trimmed.startsWith('placeholder ')) {
    draft.placeholder = unquote(trimmed.slice('placeholder '.length).trim());
    return true;
  }
  if (trimmed.startsWith('defaultValue ')) {
    draft.defaultValue = unquote(trimmed.slice('defaultValue '.length).trim());
    return true;
  }
  if (trimmed.startsWith('addButtonText ')) {
    draft.addButtonText = unquote(trimmed.slice('addButtonText '.length).trim());
    return true;
  }
  if (trimmed.startsWith('sourceUrl ')) {
    draft.sourceUrl = unquote(trimmed.slice('sourceUrl '.length).trim());
    return true;
  }
  if (trimmed.startsWith('pageSize ')) {
    draft.pageSize = parseNumber(trimmed.slice('pageSize '.length));
    return true;
  }
  if (trimmed.startsWith('source ')) {
    const rest = trimmed.slice('source '.length).trim();
    const sm = /^([a-zA-Z0-9_-]+)\s*(.*)$/.exec(rest);
    if (sm) {
      draft.targetSchema = sm[1];
      const ref = sm[2]?.trim();
      if (ref) draft.referenceEntityId = unquote(ref);
    }
    return true;
  }
  return false;
}

/**
 * Parse a Genora form-schema document into FormSchema.
 * Supports `extensions json` for non-form metadata round-trip.
 */
export function importSchemaFromGenora(text: string): GenoraParseResult<FormSchema> {
  const raw = text.replace(/\r\n/g, '\n').trim();
  if (!raw) return { ok: false, error: 'Empty genora-form document' };

  const lines = raw.split('\n');
  let header: { id: string; label: string } | null = null;
  let schemaType: GenoraSchemaType | undefined;
  let pluralName: string | undefined;
  let description: string | undefined;
  let icon: string | undefined;
  let showInNavigation: boolean | undefined;
  let schemaCode: string | undefined;
  let application: FormSchema['application'] | undefined;
  const allowFlags: Partial<Record<keyof FormSchema, boolean>> = {};
  let displayWizard = false;

  const wizards: DraftWizard[] = [];
  /** Last declared wizard — used when sections omit an explicit `wizard <id>` attr (interleaved DSL). */
  let activeWizardId: string | undefined;
  /**
   * Declaration shape:
   * - `wizards-first`: all wizard lines appear before any section (common AI pattern)
   * - `interleaved`: a wizard appears after at least one section
   */
  let wizardLayout: 'none' | 'wizards-first' | 'interleaved' = 'none';
  let sawSection = false;
  let anyExplicitSectionWizard = false;
  const sections: DraftSection[] = [];
  const drafts: DraftField[] = [];

  let currentSection: DraftSection | null = null;
  let currentField: DraftField | null = null;
  let inOptions = false;
  let inRepeating = false;
  let repeatingConfig: NonNullable<FormSection['repeatingConfig']> = {};
  let sectionOrder = 0;
  let fieldOrder = 0;
  let extensions: Partial<FormSchema> | undefined;

  const flushField = () => {
    if (currentField) {
      drafts.push(currentField);
      currentField = null;
      inOptions = false;
    }
  };

  const flushSection = () => {
    flushField();
    if (currentSection) {
      if (inRepeating) {
        currentSection.isRepeatingSection = true;
        currentSection.repeatingConfig = repeatingConfig;
        inRepeating = false;
        repeatingConfig = {};
      }
      sections.push(currentSection);
      currentSection = null;
    }
  };

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (!line.trim() || line.trim().startsWith('#')) continue;
    const indent = indentOf(line);
    const trimmed = line.trim();

    if (!header) {
      header = parseHeader(trimmed);
      if (!header) return { ok: false, error: `Expected schema header at line ${i + 1}` };
      continue;
    }

    if (trimmed === 'extensions json') {
      flushSection();
      const parsed = parseJsonBlock(lines, i + 1, indent);
      if (!parsed) return { ok: false, error: `Invalid extensions json at line ${i + 1}` };
      extensions = parsed.value as Partial<FormSchema>;
      i = parsed.nextIndex - 1;
      continue;
    }

    if (indent <= 2 && trimmed.startsWith('display ')) {
      const mode = trimmed.slice('display '.length).trim();
      displayWizard = mode === 'wizard';
      continue;
    }

    if (indent <= 2 && trimmed.startsWith('schemaType ')) {
      const value = trimmed.slice('schemaType '.length).trim();
      if (value === 'system' || value === 'business' || value === 'action-form') {
        schemaType = value;
      }
      continue;
    }

    if (indent <= 2 && trimmed.startsWith('plural ')) {
      pluralName = unquote(trimmed.slice('plural '.length).trim());
      continue;
    }

    if (indent <= 2 && trimmed.startsWith('description ')) {
      description = unquote(trimmed.slice('description '.length).trim());
      continue;
    }

    if (indent <= 2 && trimmed.startsWith('icon ')) {
      icon = trimmed.slice('icon '.length).trim();
      continue;
    }

    if (indent <= 2 && trimmed.startsWith('showInNavigation ')) {
      showInNavigation = parseBool(trimmed.slice('showInNavigation '.length));
      continue;
    }

    if (indent <= 2 && trimmed.startsWith('schemaCode ')) {
      schemaCode = trimmed.slice('schemaCode '.length).trim();
      continue;
    }

    if (indent <= 2 && trimmed.startsWith('application ')) {
      const rest = trimmed.slice('application '.length).trim();
      const idMatch = /^([a-zA-Z0-9_-]+)\s*(.*)$/.exec(rest);
      if (idMatch) {
        const appId = idMatch[1];
        const nameRest = idMatch[2]?.trim() ?? '';
        application = {
          id: appId,
          name: nameRest ? unquote(nameRest) : appId,
        };
      }
      continue;
    }

    if (indent <= 2 && trimmed.startsWith('allow ')) {
      const token = trimmed.slice('allow '.length).trim();
      const key = GENORA_ALLOW_FLAG_TO_SCHEMA_KEY[token];
      if (key) allowFlags[key] = true;
      continue;
    }

    const wizardHead = parseWizardHead(trimmed);
    if (wizardHead && indent <= 2) {
      const wizard: DraftWizard = { id: wizardHead.id, title: wizardHead.title };
      applyWizardAttrs(wizard, wizardHead.attrs);
      wizards.push(wizard);
      activeWizardId = wizard.id;
      if (sawSection) {
        wizardLayout = 'interleaved';
      } else if (wizardLayout === 'none') {
        wizardLayout = 'wizards-first';
      }
      continue;
    }

    const sectionHead = parseSectionHead(trimmed);
    if (sectionHead && indent <= 2) {
      flushSection();
      sawSection = true;
      currentSection = {
        id: sectionHead.id,
        title: sectionHead.title,
        order: sectionOrder++,
        columns: 2,
      };
      applySectionAttrs(currentSection, sectionHead.attrs);
      if (currentSection.wizardId) {
        anyExplicitSectionWizard = true;
      } else if (wizardLayout === 'interleaved' && activeWizardId) {
        // Interleaved: sections under the most recently declared wizard.
        currentSection.wizardId = activeWizardId;
      }
      continue;
    }

    if (trimmed === 'repeating' && currentSection) {
      inRepeating = true;
      repeatingConfig = {};
      continue;
    }

    if (inRepeating && currentSection && indent >= 4) {
      if (trimmed.startsWith('fieldRelationType ')) {
        repeatingConfig.fieldRelationType = trimmed.slice('fieldRelationType '.length).trim() as NonNullable<
          FormSection['repeatingConfig']
        >['fieldRelationType'];
        continue;
      }
      if (trimmed.startsWith('targetSchema ')) {
        repeatingConfig.targetSchema = trimmed.slice('targetSchema '.length).trim();
        continue;
      }
      if (trimmed.startsWith('relationTypeId ')) {
        repeatingConfig.relationTypeId = trimmed.slice('relationTypeId '.length).trim();
        continue;
      }
      if (trimmed.startsWith('minItems ')) {
        repeatingConfig.minItems = parseNumber(trimmed.slice('minItems '.length));
        continue;
      }
      if (trimmed.startsWith('maxItems ')) {
        repeatingConfig.maxItems = parseNumber(trimmed.slice('maxItems '.length));
        continue;
      }
      if (trimmed.startsWith('addType ')) {
        repeatingConfig.addType = trimmed.slice('addType '.length).trim() as NonNullable<
          FormSection['repeatingConfig']
        >['addType'];
        continue;
      }
      if (trimmed.startsWith('deleteType ')) {
        repeatingConfig.deleteType = trimmed.slice('deleteType '.length).trim() as NonNullable<
          FormSection['repeatingConfig']
        >['deleteType'];
        continue;
      }
      if (trimmed === 'isUnique') {
        repeatingConfig.isUnique = true;
        continue;
      }
      if (trimmed === 'allowReorder') {
        repeatingConfig.allowReorder = true;
        continue;
      }
      if (trimmed === 'enableAddWithAi') {
        repeatingConfig.enableAddWithAi = true;
        continue;
      }
      // Field lines nested under `repeating` (indent > 4) are invalid Genora —
      // fields must be section-level siblings of the repeating block.
      if (indent > 4 && parseField(trimmed)) {
        return {
          ok: false,
          error:
            `Unexpected field under repeating at line ${i + 1}: ${trimmed}. ` +
            'Put field lines at the same indent as other section fields (siblings of `repeating`), ' +
            'not nested under the repeating config block.',
        };
      }
    }

    const fieldHead = parseField(trimmed);
    if (fieldHead && indent <= 4) {
      flushField();
      if (!currentSection) {
        currentSection = {
          id: 'main',
          title: 'Main',
          order: sectionOrder++,
          columns: 2,
        };
      }
      currentField = {
        keyword: fieldHead.keyword,
        name: fieldHead.name,
        label: fieldHead.label,
        sectionId: currentSection.id,
        order: fieldOrder++,
        options: [],
      };
      inOptions = false;
      continue;
    }

    if (!currentField) {
      if (currentSection && indent >= 4) {
        if (trimmed.startsWith('wizard ')) {
          const wizardId = trimmed.slice('wizard '.length).trim().split(/\s+/)[0];
          if (wizardId) {
            currentSection.wizardId = wizardId;
            anyExplicitSectionWizard = true;
          }
          continue;
        }
        if (trimmed.startsWith('description ')) {
          currentSection.description = unquote(trimmed.slice('description '.length).trim());
          continue;
        }
        if (trimmed.startsWith('icon ')) {
          currentSection.icon = trimmed.slice('icon '.length).trim();
          continue;
        }
        if (trimmed.startsWith('columns ')) {
          currentSection.columns = parseNumber(trimmed.slice('columns '.length));
          continue;
        }
        if (trimmed.startsWith('order ')) {
          const order = parseNumber(trimmed.slice('order '.length));
          if (order !== undefined) currentSection.order = order;
          continue;
        }
      }
      if (trimmed.startsWith('json metadata') && indent >= 4) {
        continue;
      }
      return { ok: false, error: `Unexpected content at line ${i + 1}: ${trimmed}` };
    }

    if (trimmed === 'json metadata') {
      const parsed = parseJsonBlock(lines, i + 1, indent);
      if (!parsed) return { ok: false, error: `Invalid field metadata json at line ${i + 1}` };
      currentField.metadata = parsed.value as Record<string, unknown>;
      i = parsed.nextIndex - 1;
      continue;
    }

    if (applyFieldProperty(currentField, trimmed)) {
      continue;
    }

    if (trimmed === 'options') {
      inOptions = true;
      continue;
    }

    if (inOptions) {
      const opt = parseOption(trimmed);
      if (!opt) return { ok: false, error: `Invalid option at line ${i + 1}` };
      currentField.options = currentField.options ?? [];
      currentField.options.push({
        id: opt.id,
        label: opt.label,
        value: opt.id,
        color: opt.color,
        icon: opt.icon,
        disabled: opt.disabled,
      });
      continue;
    }

    continue;
  }

  flushSection();

  if (!header) return { ok: false, error: 'Missing schema header' };

  const fields = drafts.map((d, idx) => toFormField(d, idx));

  let resolvedWizards: FormWizard[] | undefined;
  if (wizards.length > 0) {
    resolvedWizards = wizards.map((w, index) => ({
      id: w.id,
      title: [{ en: w.title }],
      order: w.order ?? index,
      ...(w.icon ? { icon: w.icon } : {}),
    }));
    const sortedWizards = [...resolvedWizards].sort(
      (a, b) => (a.order ?? 0) - (b.order ?? 0),
    );
    const unbound = sections.filter((s) => !s.wizardId);

    if (
      !anyExplicitSectionWizard &&
      wizardLayout === 'wizards-first' &&
      unbound.length === sections.length &&
      unbound.length > 0
    ) {
      // AI often lists every wizard, then every section, with no `wizard <id>` on sections.
      if (unbound.length === sortedWizards.length) {
        for (let i = 0; i < unbound.length; i++) {
          unbound[i].wizardId = sortedWizards[i].id;
        }
      } else {
        // Uneven counts: keep sections on the first wizard (same as display-wizard fallback).
        const fallbackId = sortedWizards[0]?.id;
        if (fallbackId) {
          for (const s of unbound) s.wizardId = fallbackId;
        }
      }
    } else {
      const fallbackId = sortedWizards[0]?.id;
      if (fallbackId) {
        for (const s of sections) {
          if (!s.wizardId) s.wizardId = fallbackId;
        }
      }
    }
  } else if (displayWizard) {
    resolvedWizards = [
      {
        id: 'wizard-main',
        title: [{ en: header.label }],
        order: 0,
        icon: 'Sparkles',
      },
    ];
    for (const s of sections) {
      if (!s.wizardId) s.wizardId = resolvedWizards[0].id;
    }
  }

  const formSections: FormSection[] = sections.map((s) => ({
    id: s.id,
    title: s.title,
    order: s.order,
    columns: s.columns ?? 2,
    ...(s.icon ? { icon: s.icon } : {}),
    ...(s.description ? { description: s.description } : {}),
    ...(s.wizardId ? { wizardId: s.wizardId } : {}),
    ...(s.isRepeatingSection
      ? { isRepeatingSection: true, repeatingConfig: s.repeatingConfig }
      : {}),
  }));

  const baseSchema: FormSchema = {
    id: header.id,
    singular_name: header.label,
    plural_name: pluralName ?? `${header.label}s`,
    ...(description ? { description } : {}),
    ...(icon ? { icon } : {}),
    ...(showInNavigation !== undefined ? { showInNavigation } : {}),
    ...(schemaCode ? { schemaCode } : {}),
    ...(application ? { application } : {}),
    schemaType: schemaType ?? 'business',
    fields,
    sections: formSections,
    ...(resolvedWizards ? { wizards: resolvedWizards } : {}),
  };

  const schema: FormSchema = mergeGenoraExtensions(
    { ...baseSchema, ...allowFlags } as FormSchema,
    extensions,
  );

  return { ok: true, data: schema };
}

/** @internal */
export function _expressionToFormula(expr: string): string {
  return expressionToFormula(expr);
}
