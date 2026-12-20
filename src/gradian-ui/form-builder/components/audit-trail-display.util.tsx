'use client';

import React from 'react';
import { Check, Minus, Pencil, Plus, X } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/gradian-ui/shared/utils';
import { BadgeRenderer, type BadgeItem } from '@/gradian-ui/form-builder/form-elements/utils/badge-viewer';
import { IconRenderer } from '@/gradian-ui/shared/utils/icon-renderer';
import { resolveDisplayLabel } from '@/gradian-ui/shared/utils/translation-utils';
import type {
  AuditChangeKind,
  AuditModification,
  AuditTrailEntry,
} from '@/gradian-ui/form-builder/utils/audit-trail-types';
import type { FormField, FormSchema } from '@/gradian-ui/schema-manager/types/form-schema';
import { getSectionTranslatedTitle } from '@/gradian-ui/schema-manager/utils/schema-utils';
import { formatFieldValue } from '@/gradian-ui/data-display/table/utils/field-formatters';
import { formatDate, formatLocalDateIso } from '@/gradian-ui/shared/utils/date-utils';
import { getSystemSectionFields } from '@/gradian-ui/form-builder/configs/system-section-fields';
import { SYSTEM_FIELDS_BASE } from '@/gradian-ui/shared/utils/field-label';

/**
 * System-section / metadata keys shown in the AuditTrailDialog “System & metadata”
 * panel. Keep aligned with Genora AUDITABLE_SYSTEM_SECTION_FIELDS (+ UI-only keys).
 */
export const AUDIT_SYSTEM_SECTION_FIELD_KEYS = [
  ...SYSTEM_FIELDS_BASE.map((field) => field.name),
  'inactive',
  'isForce',
  'isTestData',
  'forceReason',
  'forceGroup',
  'terminationGroup',
  'terminationReason',
  'approvalToPostLevel',
  'requireMyApproval',
  'referenceEntity',
  'parent',
  'relatedCompanies',
  'relatedTenants',
  'allCompanies',
  'allTenants',
  'allowPublish',
  'isBookmarked',
  'integrationId',
  'businessId',
  'incomplete',
] as const;

const SYSTEM_FIELD_KEYS = new Set<string>(AUDIT_SYSTEM_SECTION_FIELD_KEYS);

export function isAuditSystemField(fieldKey: string): boolean {
  return SYSTEM_FIELD_KEYS.has(fieldKey);
}

export function isAuditValueEmpty(value: unknown): boolean {
  if (value === null || value === undefined) return true;
  if (typeof value === 'string') return value.trim() === '';
  if (Array.isArray(value)) return value.length === 0;
  return false;
}

export function classifyAuditChange(oldValue: unknown, newValue: unknown): AuditChangeKind {
  const oldEmpty = isAuditValueEmpty(oldValue);
  const newEmpty = isAuditValueEmpty(newValue);
  if (oldEmpty && !newEmpty) return 'added';
  if (!oldEmpty && newEmpty) return 'removed';
  return 'changed';
}

export function findSchemaField(schema: FormSchema, fieldKey: string): FormField | null {
  return schema?.fields?.find((f) => f.name === fieldKey || f.id === fieldKey) ?? null;
}

/** Schema field, or a runtime system-section field when the key is not in schema.fields. */
export function findAuditDisplayField(
  schema: FormSchema,
  fieldKey: string,
): FormField | null {
  const fromSchema = findSchemaField(schema, fieldKey);
  if (fromSchema) return fromSchema;
  if (!isAuditSystemField(fieldKey)) return null;
  try {
    const systemFields = getSystemSectionFields(schema, {});
    const match = systemFields.find(
      (entry) => entry.field?.name === fieldKey || entry.field?.id === fieldKey,
    );
    return match?.field ?? null;
  } catch {
    return null;
  }
}

function isPickerLikeValue(value: unknown): boolean {
  if (value === null || value === undefined) return false;
  const items = Array.isArray(value) ? value : [value];
  if (items.length === 0) return false;
  return items.every(
    (item) =>
      typeof item === 'object' &&
      item !== null &&
      ('id' in item || 'label' in item || 'icon' in item || 'color' in item)
  );
}

function toBadgeItems(
  value: unknown,
  language: string,
  defaultLang: string
): BadgeItem[] {
  const items = Array.isArray(value) ? value : [value];
  return items.map((item, index) => {
    const row = item as Record<string, unknown>;
    const id = String(row.id ?? row.value ?? index);
    const label =
      resolveDisplayLabel(row.label ?? row.name ?? row.title, language, defaultLang) ||
      id;
    const iconName = typeof row.icon === 'string' ? row.icon : undefined;
    return {
      id,
      label,
      icon: iconName ? (
        <IconRenderer iconName={iconName} className="h-3 w-3 shrink-0" />
      ) : undefined,
      color: typeof row.color === 'string' ? row.color : undefined,
      original: item,
    };
  });
}

function renderPrimitiveValue(
  value: unknown,
  language: string,
  defaultLang: string,
  yesLabel: string,
  noLabel: string,
  emptyLabel: string
): React.ReactNode {
  if (isAuditValueEmpty(value)) {
    return (
      <span className="text-xs italic text-muted-foreground">{emptyLabel}</span>
    );
  }

  if (typeof value === 'boolean') {
    return (
      <Badge
        variant="outline"
        className={cn(
          'gap-1 rounded-lg px-2 py-0.5 font-medium',
          value
            ? 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-200'
            : 'border-slate-200 bg-slate-50 text-slate-600 dark:border-slate-600 dark:bg-slate-800/60 dark:text-slate-300'
        )}
      >
        {value ? (
          <Check className="h-3 w-3" aria-hidden />
        ) : (
          <X className="h-3 w-3" aria-hidden />
        )}
        {value ? yesLabel : noLabel}
      </Badge>
    );
  }

  if (typeof value === 'number') {
    return (
      <span className="text-sm font-medium tabular-nums text-foreground">
        {value.toLocaleString(language)}
      </span>
    );
  }

  if (typeof value === 'string') {
    return (
      <span className="block min-w-0 text-sm leading-relaxed text-foreground wrap-break-word" dir="auto">
        {value}
      </span>
    );
  }

  if (isPickerLikeValue(value)) {
    return (
      <BadgeRenderer
        items={toBadgeItems(value, language, defaultLang)}
        maxBadges={12}
        badgeVariant="outline"
        animate={false}
        className="flex flex-wrap gap-1.5"
      />
    );
  }

  if (typeof value === 'object') {
    return (
      <pre className="max-w-full min-w-0 whitespace-pre-wrap wrap-break-word rounded-lg bg-muted/40 px-2 py-1.5 font-mono text-[11px] leading-relaxed text-muted-foreground">
        {JSON.stringify(value, null, 2)}
      </pre>
    );
  }

  return (
    <span className="block min-w-0 text-sm leading-relaxed text-foreground wrap-break-word" dir="auto">
      {String(value)}
    </span>
  );
}

export function renderAuditFieldValue({
  value,
  field,
  schema,
  instanceId,
  fieldKey,
  language,
  defaultLang,
  yesLabel,
  noLabel,
  emptyLabel,
  emphasize = false,
}: {
  value: unknown;
  field: FormField | null;
  schema: FormSchema;
  instanceId: string;
  fieldKey: string;
  language: string;
  defaultLang: string;
  yesLabel: string;
  noLabel: string;
  emptyLabel: string;
  emphasize?: boolean;
}): React.ReactNode {
  if (field) {
    const row = { id: instanceId, [field.name]: value, [fieldKey]: value };
    const formatted = formatFieldValue(field, value, row, true, undefined, schema);
    if (formatted != null && formatted !== false) {
      return (
        <div
          className={cn(
            'min-w-0 text-sm leading-relaxed wrap-break-word',
            emphasize && 'font-medium text-foreground'
          )}
        >
          {formatted}
        </div>
      );
    }
  }

  return (
    <div className={cn(emphasize && 'font-medium')}>
      {renderPrimitiveValue(value, language, defaultLang, yesLabel, noLabel, emptyLabel)}
    </div>
  );
}

export const CHANGE_KIND_META: Record<
  AuditChangeKind,
  {
    icon: React.ComponentType<{ className?: string }>;
    badgeClass: string;
  }
> = {
  added: {
    icon: Plus,
    badgeClass:
      'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-200',
  },
  removed: {
    icon: Minus,
    badgeClass:
      'border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-200',
  },
  changed: {
    icon: Pencil,
    badgeClass:
      'border-amber-200 bg-amber-50 text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-100',
  },
};

export type AuditTrailInsight = {
  versionCount: number;
  contributorCount: number;
  fieldChangeCount: number;
  added: number;
  removed: number;
  changed: number;
  verifiedCount: number;
};

export function summarizeAuditTrail(entries: AuditTrailEntry[]): AuditTrailInsight {
  const contributors = new Set<string>();
  let added = 0;
  let removed = 0;
  let changed = 0;
  let fieldChangeCount = 0;
  let verifiedCount = 0;

  for (const entry of entries) {
    if (entry.modified_by?.trim()) contributors.add(entry.modified_by.trim());
    if (entry.checksum?.trim() || entry.update_electronic_sign?.trim()) {
      verifiedCount += 1;
    }
    for (const mod of entry.modifications ?? []) {
      fieldChangeCount += 1;
      const kind = classifyAuditChange(mod.oldValue, mod.newValue);
      if (kind === 'added') added += 1;
      else if (kind === 'removed') removed += 1;
      else changed += 1;
    }
  }

  return {
    versionCount: entries.length,
    contributorCount: contributors.size,
    fieldChangeCount,
    added,
    removed,
    changed,
    verifiedCount,
  };
}

export type AuditDayGroup = {
  dayKey: string;
  label: string;
  entries: AuditTrailEntry[];
};

/** Group newest-first entries into calendar-day buckets for timeline reading. */
export function groupAuditEntriesByDay(
  entries: AuditTrailEntry[],
  language: string,
): AuditDayGroup[] {
  const groups: AuditDayGroup[] = [];
  const indexByDay = new Map<string, number>();

  for (const entry of entries) {
    const recorded = entry.recorded_at ? new Date(entry.recorded_at) : null;
    const valid = recorded && !Number.isNaN(recorded.getTime());
    const dayKey = valid ? formatLocalDateIso(recorded!) : 'unknown';
    const label = valid ? formatDate(recorded!, language) : '—';

    const existing = indexByDay.get(dayKey);
    if (existing === undefined) {
      indexByDay.set(dayKey, groups.length);
      groups.push({ dayKey, label, entries: [entry] });
    } else {
      groups[existing].entries.push(entry);
    }
  }

  return groups;
}

export type AuditSectionGroup = {
  sectionId: string;
  title: string;
  icon?: string;
  modifications: AuditModification[];
};

/** Group business-field modifications by schema section order. */
export function groupModificationsBySection(
  modifications: AuditModification[],
  schema: FormSchema,
  language: string,
  defaultLang: string,
  otherLabel: string,
): AuditSectionGroup[] {
  const sectionOrder = new Map<string, number>();
  (schema.sections ?? []).forEach((section, index) => {
    if (section?.id) sectionOrder.set(section.id, index);
  });

  const buckets = new Map<string, AuditSectionGroup>();

  for (const mod of modifications) {
    const field = findSchemaField(schema, mod.field);
    const sectionId = field?.sectionId?.trim() || '__other__';
    const section = (schema.sections ?? []).find((s) => s.id === sectionId);
    const title = section
      ? getSectionTranslatedTitle(section, language, otherLabel) || otherLabel
      : otherLabel;
    const existing = buckets.get(sectionId);
    if (existing) {
      existing.modifications.push(mod);
    } else {
      buckets.set(sectionId, {
        sectionId,
        title,
        icon: typeof section?.icon === 'string' ? section.icon : undefined,
        modifications: [mod],
      });
    }
  }

  return [...buckets.values()].sort((a, b) => {
    const aOrder = sectionOrder.has(a.sectionId)
      ? sectionOrder.get(a.sectionId)!
      : Number.MAX_SAFE_INTEGER;
    const bOrder = sectionOrder.has(b.sectionId)
      ? sectionOrder.get(b.sectionId)!
      : Number.MAX_SAFE_INTEGER;
    if (aOrder !== bOrder) return aOrder - bOrder;
    return a.title.localeCompare(b.title);
  });
}
