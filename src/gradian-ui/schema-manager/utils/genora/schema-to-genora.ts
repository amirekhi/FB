import type { FormField, FormSchema, FormSection, FormWizard } from '../../types/form-schema';
import {
  exportKeywordForComponent,
  GENORA_ALLOW_FLAG_TO_SCHEMA_KEY,
  resolveFormComponent,
} from './genora-types';
import {
  formulaToExpression,
  quote,
  resolveUnit,
  serializeJsonBlock,
  sortByOrder,
} from './genora-dsl-helpers';
import { hasGenoraExtensions, pickGenoraExtensions } from './genora-extensions';
import { resolveDisplayLabel } from '@/gradian-ui/shared/utils/translation-utils';

function exportFieldSource(field: FormField, propIndent: string, lines: string[]): void {
  const target = field.targetSchema?.trim();
  if (!target) return;
  const ref = (field as FormField & { referenceEntityId?: string }).referenceEntityId?.trim();
  lines.push(ref ? `${propIndent}source ${target} ${quote(ref)}` : `${propIndent}source ${target}`);
}

function exportFieldOptions(field: FormField, propIndent: string, lines: string[]): void {
  if (!Array.isArray(field.options) || field.options.length === 0) return;
  lines.push(`${propIndent}options`);
  for (const opt of field.options) {
    const id = String(opt.id ?? opt.value ?? '').trim();
    const label = String(opt.label ?? id).trim();
    if (!id) continue;
    const parts = [`${propIndent}  option ${id} ${quote(label)}`];
    if (opt.color) parts.push(`color ${opt.color}`);
    if (opt.icon) parts.push(`icon ${opt.icon}`);
    if (opt.disabled) parts.push('disabled');
    lines.push(parts.join(' '));
  }
}

function exportFieldScalars(field: FormField, propIndent: string, lines: string[]): void {
  const v = field.validation ?? {};
  const keyword = exportKeywordForComponent(field.component);

  if (field.component !== resolveFormComponent(keyword)) {
    lines.push(`${propIndent}type ${field.component}`);
  }

  if (field.id?.trim()) lines.push(`${propIndent}id ${field.id.trim()}`);
  if (field.order !== undefined) lines.push(`${propIndent}order ${field.order}`);
  if (field.colSpan !== undefined) lines.push(`${propIndent}colSpan ${field.colSpan}`);
  if (field.hidden) lines.push(`${propIndent}hidden`);
  if (field.disabled) lines.push(`${propIndent}disabled`);
  if (field.inactive) lines.push(`${propIndent}inactive`);
  if (v.required) lines.push(`${propIndent}required`);
  if (field.readonly) lines.push(`${propIndent}readonly`);
  if (v.minLength !== undefined) lines.push(`${propIndent}minLength ${v.minLength}`);
  if (v.maxLength !== undefined) lines.push(`${propIndent}maxLength ${v.maxLength}`);
  if (v.pattern !== undefined && v.pattern !== null) {
    lines.push(`${propIndent}pattern ${quote(String(v.pattern))}`);
  }
  if (v.min !== undefined && v.min !== null && v.min !== '') lines.push(`${propIndent}min ${v.min}`);
  if (v.max !== undefined && v.max !== null && v.max !== '') lines.push(`${propIndent}max ${v.max}`);
  if (v.step !== undefined && v.step !== null && v.step !== '') lines.push(`${propIndent}step ${v.step}`);

  if (typeof field.placeholder === 'string' && field.placeholder.trim()) {
    lines.push(`${propIndent}placeholder ${quote(field.placeholder.trim())}`);
  }
  if (field.displayType && field.displayType !== 'text') {
    lines.push(`${propIndent}displayType ${field.displayType}`);
  }
  if (field.role) lines.push(`${propIndent}role ${field.role}`);
  if (field.defaultValue !== undefined) {
    lines.push(
      `${propIndent}defaultValue ${quote(
        typeof field.defaultValue === 'string'
          ? field.defaultValue
          : JSON.stringify(field.defaultValue),
      )}`,
    );
  }
  if ((field as FormField & { addButtonText?: string }).addButtonText) {
    lines.push(
      `${propIndent}addButtonText ${quote((field as FormField & { addButtonText?: string }).addButtonText!)}`,
    );
  }
  if (field.sourceUrl) lines.push(`${propIndent}sourceUrl ${quote(field.sourceUrl)}`);
  if (field.pageSize !== undefined) lines.push(`${propIndent}pageSize ${field.pageSize}`);
  if (field.mustSelectLeaves) lines.push(`${propIndent}mustSelectLeaves`);
  if (field.allowTranslation) lines.push(`${propIndent}allowTranslation`);
  if (field.includeInSearch) lines.push(`${propIndent}includeInSearch`);

  if (field.displayType === 'currency' || field.formulaConfig?.format === 'currency') {
    lines.push(`${propIndent}format currency`);
  } else if (field.formulaConfig?.format && field.formulaConfig.format !== 'number') {
    lines.push(`${propIndent}format ${field.formulaConfig.format}`);
  }
  const unit = resolveUnit(field.formulaConfig?.unit);
  if (unit) lines.push(`${propIndent}unit ${unit}`);

  if (field.metadata && Object.keys(field.metadata).length > 0) {
    lines.push(`${propIndent}json metadata`);
    lines.push(...serializeJsonBlock(field.metadata, propIndent));
  }
}

function exportField(field: FormField, indent: string): string[] {
  const keyword = exportKeywordForComponent(field.component);
  const lines: string[] = [`${indent}${keyword} ${field.name} ${quote(resolveDisplayLabel(field.label) || field.name)}`];
  const propIndent = `${indent}  `;

  exportFieldScalars(field, propIndent, lines);

  if (
    field.component === 'picker' ||
    field.component === 'popup-picker' ||
    field.component === 'select' ||
    field.component === 'multi-select' ||
    field.component === 'radio' ||
    field.component === 'radio-toggle' ||
    field.component === 'toggle-group' ||
    field.component === 'checkbox-list' ||
    field.component === 'tag-input'
  ) {
    exportFieldSource(field, propIndent, lines);
  }

  if (field.component === 'formula') {
    const expr = formulaToExpression(field.formula);
    if (expr) lines.push(`${propIndent}expression ${quote(expr)}`);
  }

  exportFieldOptions(field, propIndent, lines);
  return lines;
}

function exportWizard(wizard: FormWizard, lines: string[]): void {
  const title =
    Array.isArray(wizard.title) && wizard.title[0]
      ? (wizard.title[0].en ?? Object.values(wizard.title[0])[0] ?? wizard.id)
      : wizard.id;
  const parts = [`  wizard ${wizard.id} ${quote(String(title))}`];
  if (wizard.icon) parts.push(`icon ${wizard.icon}`);
  if (wizard.order !== undefined) parts.push(`order ${wizard.order}`);
  lines.push(parts.join(' '));
}

function exportSection(section: FormSection, lines: string[]): void {
  const parts = [`  section ${section.id} ${quote(section.title || section.id)}`];
  if (section.columns !== undefined && section.columns !== 2) parts.push(`columns ${section.columns}`);
  if (section.order !== undefined) parts.push(`order ${section.order}`);
  if (section.icon) parts.push(`icon ${section.icon}`);
  if (section.wizardId) parts.push(`wizard ${section.wizardId}`);
  if (section.description) parts.push(`description ${quote(section.description)}`);
  lines.push(parts.join(' '));

  if (section.isRepeatingSection && section.repeatingConfig) {
    const rc = section.repeatingConfig;
    lines.push('    repeating');
    if (rc.fieldRelationType) lines.push(`      fieldRelationType ${rc.fieldRelationType}`);
    if (rc.targetSchema) lines.push(`      targetSchema ${rc.targetSchema}`);
    if (rc.relationTypeId) lines.push(`      relationTypeId ${rc.relationTypeId}`);
    if (rc.minItems !== undefined) lines.push(`      minItems ${rc.minItems}`);
    if (rc.maxItems !== undefined) lines.push(`      maxItems ${rc.maxItems}`);
    if (rc.addType) lines.push(`      addType ${rc.addType}`);
    if (rc.deleteType) lines.push(`      deleteType ${rc.deleteType}`);
    if (rc.isUnique) lines.push('      isUnique');
    if (rc.allowReorder) lines.push('      allowReorder');
    if (rc.enableAddWithAi) lines.push('      enableAddWithAi');
  }
}

function exportSchemaAttributes(schema: FormSchema, lines: string[]): void {
  const schemaType =
    schema.schemaType ?? (schema.isSystemSchema ? ('system' as const) : undefined);
  if (schemaType && schemaType !== 'business') {
    lines.push(`  schemaType ${schemaType}`);
  }
  if (schema.plural_name?.trim() && schema.plural_name !== `${schema.singular_name}s`) {
    lines.push(`  plural ${quote(schema.plural_name.trim())}`);
  }
  if (schema.description?.trim()) {
    lines.push(`  description ${quote(schema.description.trim())}`);
  }
  if (schema.icon?.trim()) {
    lines.push(`  icon ${schema.icon.trim()}`);
  }
  if (schema.showInNavigation === true) {
    lines.push('  showInNavigation true');
  } else if (schema.showInNavigation === false) {
    lines.push('  showInNavigation false');
  }
  if (schema.schemaCode?.trim()) {
    lines.push(`  schemaCode ${schema.schemaCode.trim()}`);
  }
  const app = schema.application;
  if (app?.id?.trim()) {
    const appId = app.id.trim();
    const appName =
      typeof app.name === 'string'
        ? app.name.trim()
        : Array.isArray(app.name) && app.name[0]
          ? String(Object.values(app.name[0])[0] ?? '').trim()
          : '';
    if (appName && appName !== appId) {
      lines.push(`  application ${appId} ${quote(appName)}`);
    } else {
      lines.push(`  application ${appId}`);
    }
  }

  for (const [token, key] of Object.entries(GENORA_ALLOW_FLAG_TO_SCHEMA_KEY)) {
    if (schema[key] === true) {
      lines.push(`  allow ${token}`);
    }
  }
}

/**
 * Export a FormSchema to Genora form-schema DSL.
 * Non-form metadata is preserved in an `extensions json` block for lossless round-trip.
 */
export function exportSchemaToGenora(schema: FormSchema): string {
  const id = schema.id?.trim() || 'untitled';
  const label = schema.singular_name?.trim() || id;
  const lines: string[] = [`schema ${id} ${quote(label)}`];

  exportSchemaAttributes(schema, lines);

  const wizards = sortByOrder(schema.wizards ?? []);
  if (wizards.length > 0) {
    for (const wizard of wizards) {
      exportWizard(wizard, lines);
    }
  } else if (Array.isArray(schema.wizards) && schema.wizards.length === 0) {
    // no-op
  }

  const sections = sortByOrder((schema.sections ?? []).filter((s) => !s.inactive));
  const fields = (schema.fields ?? []).filter((f) => !f.inactive);

  for (const section of sections) {
    lines.push('');
    exportSection(section, lines);
    const sectionFields = sortByOrder(fields.filter((f) => f.sectionId === section.id));
    for (const field of sectionFields) {
      lines.push('');
      lines.push(...exportField(field, '    '));
    }
  }

  const sectionIds = new Set(sections.map((s) => s.id));
  const orphans = sortByOrder(fields.filter((f) => !sectionIds.has(f.sectionId)));
  if (orphans.length > 0) {
    lines.push('');
    lines.push(`  section general-fields ${quote('Fields')}`);
    for (const field of orphans) {
      lines.push('');
      lines.push(...exportField(field, '    '));
    }
  }

  const extensions = pickGenoraExtensions(schema);
  if (hasGenoraExtensions(extensions)) {
    lines.push('');
    lines.push('  extensions json');
    lines.push(...serializeJsonBlock(extensions, '  '));
  }

  return `${lines.join('\n').trimEnd()}\n`;
}

/** @internal exported for tests */
export function _formulaToExpression(formula: string | undefined): string | undefined {
  return formulaToExpression(formula);
}
