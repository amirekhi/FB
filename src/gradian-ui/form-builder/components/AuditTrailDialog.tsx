'use client';

import React, { useMemo } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import {
  ArrowDown,
  ArrowRight,
  BadgeCheck,
  ChevronRight,
  Fingerprint,
  Minus,
  Pencil,
  Plus,
  RefreshCw,
  ScrollText,
  ShieldCheck,
  UserRound,
  Users,
} from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/gradian-ui/shared/utils';
import { useAuditTrail } from '@/gradian-ui/form-builder/hooks/use-audit-trail';
import { useAuditTrailUsers } from '@/gradian-ui/form-builder/hooks/use-audit-trail-users';
import { AvatarUser } from '@/gradian-ui/data-display/components/AvatarUser';
import { toAvatarUser } from '@/gradian-ui/process-flow-admin/instance-steps-timeline/utils/avatar-user.util';
import {
  toStepUserDisplay,
  type ProcessFlowStepUserDisplay,
} from '@/gradian-ui/process-flow-admin/utils/process-flow-step-user.util';
import type {
  AuditChangeKind,
  AuditModification,
  AuditTrailEntry,
} from '@/gradian-ui/form-builder/utils/audit-trail-types';
import type { FormSchema } from '@/gradian-ui/schema-manager/types/form-schema';
import { useLanguageStore } from '@/stores/language.store';
import {
  getT,
  getDefaultLanguage,
} from '@/gradian-ui/shared/utils/translation-utils';
import { TRANSLATION_KEYS } from '@/gradian-ui/shared/translations';
import {
  formatFullDate,
  formatRelativeTime,
  isLocaleRTL,
} from '@/gradian-ui/shared/utils/date-utils';
import { getSchemaTranslatedSingularName } from '@/gradian-ui/schema-manager/utils/schema-utils';
import { resolveDisplayedFieldLabel } from '@/gradian-ui/shared/utils/entity-system-field-label';
import { getFieldLabel } from '@/gradian-ui/shared/utils/field-label';
import { IconRenderer } from '@/gradian-ui/shared/utils/icon-renderer';
import { IconBox } from '@/gradian-ui/form-builder/form-elements/components/IconBox';
import {
  CHANGE_KIND_META,
  classifyAuditChange,
  findAuditDisplayField,
  groupAuditEntriesByDay,
  groupModificationsBySection,
  isAuditSystemField,
  renderAuditFieldValue,
  summarizeAuditTrail,
} from './audit-trail-display.util';

export interface AuditTrailDialogProps {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  schemaId: string;
  instanceId: string;
  schema: FormSchema;
  title?: string;
  userResolver?: (userId: string) => { name?: string; avatarUrl?: string };
  className?: string;
}

function truncateMiddle(s: string, head = 10, tail = 8): string {
  if (s.length <= head + tail + 3) return s;
  return `${s.slice(0, head)}…${s.slice(-tail)}`;
}

function changeKindLabel(
  kind: AuditChangeKind,
  language: string,
  defaultLang: string
): string {
  if (kind === 'added') {
    return getT(TRANSLATION_KEYS.AUDIT_TRAIL_CHANGE_ADDED, language, defaultLang);
  }
  if (kind === 'removed') {
    return getT(TRANSLATION_KEYS.AUDIT_TRAIL_CHANGE_REMOVED, language, defaultLang);
  }
  return getT(TRANSLATION_KEYS.AUDIT_TRAIL_CHANGE_UPDATED, language, defaultLang);
}

function withCount(template: string, count: number): string {
  return template.replace(/\{\{count\}\}/g, String(count));
}

function resolveFieldLabel(
  modification: AuditModification,
  schema: FormSchema,
  language: string,
  defaultLang: string
): { label: string; icon?: string } {
  const field = findAuditDisplayField(schema, modification.field);
  if (field) {
    return {
      label: resolveDisplayedFieldLabel(field, schema, language, defaultLang),
      icon: typeof field.icon === 'string' ? field.icon : undefined,
    };
  }
  if (modification.label?.trim()) {
    return { label: modification.label.trim() };
  }
  if (isAuditSystemField(modification.field)) {
    return {
      label: getFieldLabel(schema, modification.field, language, defaultLang),
    };
  }
  return {
    label: `${getT(TRANSLATION_KEYS.AUDIT_TRAIL_UNKNOWN_FIELD, language, defaultLang)} (${modification.field})`,
  };
}

function resolveEntryUserDisplay(
  entry: AuditTrailEntry,
  userMap: Record<string, ProcessFlowStepUserDisplay>,
  language: string,
  defaultLang: string,
  userResolver?: AuditTrailDialogProps['userResolver'],
): ProcessFlowStepUserDisplay | undefined {
  const fromMap = userMap[entry.modified_by];
  const fromEmbedded = entry.modified_by_user
    ? toStepUserDisplay(
        entry.modified_by_user,
        entry.modified_by || String(entry.modified_by_user.id ?? ''),
        language,
        defaultLang
      )
    : undefined;
  const resolved = userResolver?.(entry.modified_by);
  const fromResolver = resolved
    ? {
        id: entry.modified_by,
        displayName: resolved.name?.trim() || entry.modified_by,
        postTitle: '',
        avatarUrl: resolved.avatarUrl,
      }
    : undefined;
  const preferHydrated =
    fromMap &&
    fromMap.displayName.trim() &&
    fromMap.displayName !== entry.modified_by
      ? fromMap
      : undefined;
  return preferHydrated ?? fromEmbedded ?? fromMap ?? fromResolver;
}

function ModificationCard({
  modification,
  schema,
  instanceId,
  language,
  defaultLang,
  yesLabel,
  noLabel,
  emptyLabel,
  idx,
  entryId,
}: {
  modification: AuditModification;
  schema: FormSchema;
  instanceId: string;
  language: string;
  defaultLang: string;
  yesLabel: string;
  noLabel: string;
  emptyLabel: string;
  idx: number;
  entryId: string;
}) {
  const reduceMotion = useReducedMotion();
  const changeKind = classifyAuditChange(modification.oldValue, modification.newValue);
  const { label, icon } = resolveFieldLabel(modification, schema, language, defaultLang);
  const field = findAuditDisplayField(schema, modification.field);
  const kindMeta = CHANGE_KIND_META[changeKind];
  const KindIcon = kindMeta.icon;
  const isSystem = isAuditSystemField(modification.field);

  const oldNode = renderAuditFieldValue({
    value: modification.oldValue,
    field,
    schema,
    instanceId,
    fieldKey: modification.field,
    language,
    defaultLang,
    yesLabel,
    noLabel,
    emptyLabel,
  });

  const newNode = renderAuditFieldValue({
    value: modification.newValue,
    field,
    schema,
    instanceId,
    fieldKey: modification.field,
    language,
    defaultLang,
    yesLabel,
    noLabel,
    emptyLabel,
    emphasize: true,
  });

  return (
    <motion.li
      key={`${entryId}-${modification.field}-${idx}`}
      initial={reduceMotion ? false : { opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.18, delay: reduceMotion ? 0 : idx * 0.02 }}
      className={cn(
        'overflow-hidden rounded-lg border bg-background/80',
        isSystem
          ? 'border-border/60'
          : 'border-border/80'
      )}
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/60 px-3 py-2">
        <div className="flex min-w-0 items-center gap-2">
          {icon ? (
            <IconBox name={icon} color="slate" size="sm" variant="flat" />
          ) : (
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-muted text-muted-foreground">
              <ChevronRight className="h-3.5 w-3.5" aria-hidden />
            </span>
          )}
          <div className="min-w-0">
            <p className="truncate text-sm font-medium text-foreground">{label}</p>
            {isSystem ? (
              <p className="font-mono text-[10px] text-muted-foreground">{modification.field}</p>
            ) : null}
          </div>
        </div>
        <Badge
          variant="outline"
          className={cn('shrink-0 gap-1 rounded-md px-2 py-0.5 text-[11px] font-semibold', kindMeta.badgeClass)}
        >
          <KindIcon className="h-3 w-3" aria-hidden />
          {changeKindLabel(changeKind, language, defaultLang)}
        </Badge>
      </div>

      {changeKind === 'added' ? (
        <div className="space-y-1.5 px-3 py-2.5">
          <span className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
            {getT(TRANSLATION_KEYS.AUDIT_TRAIL_NEW_VALUE, language, defaultLang)}
          </span>
          <div className="min-w-0 overflow-hidden rounded-md border border-emerald-200/70 bg-emerald-50/50 px-3 py-2 dark:border-emerald-500/20 dark:bg-emerald-500/5">
            {newNode}
          </div>
        </div>
      ) : changeKind === 'removed' ? (
        <div className="space-y-1.5 px-3 py-2.5">
          <span className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
            {getT(TRANSLATION_KEYS.AUDIT_TRAIL_OLD_VALUE, language, defaultLang)}
          </span>
          <div className="min-w-0 overflow-hidden rounded-md border border-rose-200/70 bg-rose-50/40 px-3 py-2 line-through decoration-rose-300/80 dark:border-rose-500/20 dark:bg-rose-500/5">
            {oldNode}
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-2 px-3 py-2.5 md:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] md:items-stretch">
          <div className="min-w-0 space-y-1.5">
            <span className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
              {getT(TRANSLATION_KEYS.AUDIT_TRAIL_OLD_VALUE, language, defaultLang)}
            </span>
            <div className="min-h-[2.75rem] min-w-0 overflow-hidden rounded-md border border-border/70 bg-muted/40 px-3 py-2">
              {oldNode}
            </div>
          </div>
          <div className="flex items-center justify-center md:px-0.5">
            <span
              className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-border/70 bg-muted/50 text-muted-foreground"
              aria-hidden
            >
              <ArrowDown className="h-3.5 w-3.5 md:hidden" />
              <ArrowRight className="hidden h-3.5 w-3.5 md:inline rtl:rotate-180" />
            </span>
          </div>
          <div className="min-w-0 space-y-1.5">
            <span className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
              {getT(TRANSLATION_KEYS.AUDIT_TRAIL_NEW_VALUE, language, defaultLang)}
            </span>
            <div className="min-h-[2.75rem] min-w-0 overflow-hidden rounded-md border border-teal-200/70 bg-teal-50/40 px-3 py-2 dark:border-teal-500/20 dark:bg-teal-500/5">
              {newNode}
            </div>
          </div>
        </div>
      )}
    </motion.li>
  );
}

function AuditInsightStrip({
  insight,
  language,
  defaultLang,
}: {
  insight: ReturnType<typeof summarizeAuditTrail>;
  language: string;
  defaultLang: string;
}) {
  const chips = [
    {
      key: 'versions',
      label: withCount(
        getT(TRANSLATION_KEYS.AUDIT_TRAIL_VERSIONS_COUNT, language, defaultLang),
        insight.versionCount
      ),
      icon: BadgeCheck,
      className: 'text-foreground',
    },
    {
      key: 'people',
      label: withCount(
        getT(TRANSLATION_KEYS.AUDIT_TRAIL_CONTRIBUTORS, language, defaultLang),
        insight.contributorCount
      ),
      icon: Users,
      className: 'text-foreground',
    },
    {
      key: 'added',
      label: `${insight.added} ${getT(TRANSLATION_KEYS.AUDIT_TRAIL_CHANGE_ADDED, language, defaultLang).toLowerCase()}`,
      icon: Plus,
      className: 'text-emerald-700 dark:text-emerald-300',
      hide: insight.added === 0,
    },
    {
      key: 'updated',
      label: `${insight.changed} ${getT(TRANSLATION_KEYS.AUDIT_TRAIL_CHANGE_UPDATED, language, defaultLang).toLowerCase()}`,
      icon: Pencil,
      className: 'text-amber-800 dark:text-amber-200',
      hide: insight.changed === 0,
    },
    {
      key: 'removed',
      label: `${insight.removed} ${getT(TRANSLATION_KEYS.AUDIT_TRAIL_CHANGE_REMOVED, language, defaultLang).toLowerCase()}`,
      icon: Minus,
      className: 'text-rose-700 dark:text-rose-300',
      hide: insight.removed === 0,
    },
    {
      key: 'sealed',
      label: withCount(
        getT(TRANSLATION_KEYS.AUDIT_TRAIL_VERIFIED_COUNT, language, defaultLang),
        insight.verifiedCount
      ),
      icon: ShieldCheck,
      className: 'text-teal-700 dark:text-teal-300',
      hide: insight.verifiedCount === 0,
    },
  ].filter((chip) => !chip.hide);

  return (
    <div className="shrink-0 border-b border-border/70 bg-muted/25 px-3 py-2.5 sm:px-4">
      <div className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-0.5 [scrollbar-width:thin]">
        {chips.map((chip) => {
          const Icon = chip.icon;
          return (
            <div
              key={chip.key}
              className={cn(
                'inline-flex shrink-0 items-center gap-1.5 rounded-full border border-border/70 bg-background/90 px-2.5 py-1 text-[11px] font-medium tabular-nums shadow-sm',
                chip.className
              )}
            >
              <Icon className="h-3 w-3 opacity-80" aria-hidden />
              <span className="whitespace-nowrap">{chip.label}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function AuditEntryCard({
  entry,
  schema,
  instanceId,
  language,
  defaultLang,
  userDisplay,
  yesLabel,
  noLabel,
  emptyLabel,
  isLatest,
}: {
  entry: AuditTrailEntry;
  schema: FormSchema;
  instanceId: string;
  language: string;
  defaultLang: string;
  userDisplay?: ProcessFlowStepUserDisplay;
  yesLabel: string;
  noLabel: string;
  emptyLabel: string;
  isLatest?: boolean;
}) {
  const recorded = entry.recorded_at ? new Date(entry.recorded_at) : null;
  const relative =
    recorded && !Number.isNaN(recorded.getTime())
      ? formatRelativeTime(recorded, { localeCode: language })
      : '';
  const full =
    recorded && !Number.isNaN(recorded.getTime())
      ? formatFullDate(recorded, language)
      : '';

  const hasIntegrity =
    Boolean(entry.checksum?.trim()) || Boolean(entry.update_electronic_sign?.trim());

  const { businessMods, systemMods, sectionGroups } = useMemo(() => {
    const mods = entry.modifications ?? [];
    const business: AuditModification[] = [];
    const system: AuditModification[] = [];
    for (const mod of mods) {
      if (isAuditSystemField(mod.field)) system.push(mod);
      else business.push(mod);
    }
    const otherLabel = getT(
      TRANSLATION_KEYS.AUDIT_TRAIL_OTHER_FIELDS,
      language,
      defaultLang
    );
    return {
      businessMods: business,
      systemMods: system,
      sectionGroups: groupModificationsBySection(
        business,
        schema,
        language,
        defaultLang,
        otherLabel
      ),
    };
  }, [entry.modifications, schema, language, defaultLang]);

  const fieldsCountLabel = withCount(
    getT(TRANSLATION_KEYS.AUDIT_TRAIL_FIELDS_COUNT, language, defaultLang),
    (entry.modifications ?? []).length
  );

  return (
    <article
      className={cn(
        'overflow-hidden rounded-xl border bg-card shadow-sm',
        isLatest
          ? 'border-teal-300/70 ring-1 ring-teal-500/15 dark:border-teal-500/40'
          : 'border-border/80'
      )}
    >
      <div className="border-b border-border/70 px-3 py-3 sm:px-3.5">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="flex min-w-0 flex-wrap items-center gap-1.5">
            <Badge
              variant="secondary"
              className="shrink-0 gap-1 rounded-md px-2 py-0.5 text-[11px] font-semibold tabular-nums"
            >
              <BadgeCheck className="h-3 w-3 text-teal-700 dark:text-teal-300" aria-hidden />
              v{entry.version}
            </Badge>
            {isLatest ? (
              <Badge
                variant="outline"
                className="rounded-md border-teal-200 bg-teal-50/80 px-1.5 py-0 text-[10px] font-semibold text-teal-800 dark:border-teal-500/30 dark:bg-teal-500/10 dark:text-teal-200"
              >
                {getT(TRANSLATION_KEYS.AUDIT_TRAIL_LATEST, language, defaultLang)}
              </Badge>
            ) : null}
            {hasIntegrity ? (
              <Badge
                variant="outline"
                className="gap-1 rounded-md border-emerald-200/80 bg-emerald-50/80 px-1.5 py-0 text-[10px] font-medium text-emerald-800 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-200"
              >
                <ShieldCheck className="h-3 w-3" aria-hidden />
                {getT(TRANSLATION_KEYS.AUDIT_TRAIL_VERIFIED, language, defaultLang)}
              </Badge>
            ) : null}
            <span className="text-[11px] text-muted-foreground tabular-nums">{fieldsCountLabel}</span>
          </div>
          <div className="text-end text-[11px] text-muted-foreground">
            {relative ? (
              <span className="font-medium tabular-nums" title={full}>
                {relative}
              </span>
            ) : null}
            {full ? (
              <span className="ms-1.5 block tabular-nums opacity-70 sm:ms-0 sm:mt-0.5">
                {full}
              </span>
            ) : null}
          </div>
        </div>

        <div className="mt-2.5 flex items-center gap-2.5">
          {userDisplay ? (
            <AvatarUser user={toAvatarUser(userDisplay)} size="sm" showDialog={false} avatarType="user" />
          ) : (
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-muted text-muted-foreground">
              <UserRound className="h-4 w-4" aria-hidden />
            </span>
          )}
          <div className="min-w-0">
            <p className="truncate text-sm font-medium text-foreground">
              {userDisplay?.displayName?.trim() || truncateMiddle(entry.modified_by, 12, 10)}
            </p>
            {userDisplay?.postTitle?.trim() ? (
              <p className="truncate text-[11px] text-muted-foreground">{userDisplay.postTitle}</p>
            ) : (
              <p className="text-[10px] uppercase tracking-wide text-muted-foreground">
                {getT(TRANSLATION_KEYS.AUDIT_TRAIL_MODIFIED_BY, language, defaultLang)}
              </p>
            )}
          </div>
        </div>
      </div>

      <div className="space-y-3 px-3 py-3 sm:px-3.5">
        {sectionGroups.length > 0 ? (
          <div className="space-y-3">
            {sectionGroups.map((group) => (
              <section key={group.sectionId} className="space-y-2">
                <div className="flex items-center gap-2">
                  {group.icon ? (
                    <IconRenderer iconName={group.icon} className="h-3.5 w-3.5 text-muted-foreground" />
                  ) : null}
                  <h4 className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                    {group.title}
                  </h4>
                  <span className="h-px flex-1 bg-border/70" aria-hidden />
                  <span className="text-[10px] tabular-nums text-muted-foreground">
                    {group.modifications.length}
                  </span>
                </div>
                <ul className="space-y-2">
                  {group.modifications.map((mod, idx) => (
                    <ModificationCard
                      key={`${entry.audit_trail_id}-${group.sectionId}-${mod.field}-${idx}`}
                      modification={mod}
                      schema={schema}
                      instanceId={instanceId}
                      language={language}
                      defaultLang={defaultLang}
                      yesLabel={yesLabel}
                      noLabel={noLabel}
                      emptyLabel={emptyLabel}
                      idx={idx}
                      entryId={entry.audit_trail_id}
                    />
                  ))}
                </ul>
              </section>
            ))}
          </div>
        ) : businessMods.length === 0 ? (
          <p className="text-xs text-muted-foreground">
            {getT(TRANSLATION_KEYS.AUDIT_TRAIL_CHANGED_FIELDS, language, defaultLang)}
          </p>
        ) : null}

        {systemMods.length > 0 ? (
          <details className="group rounded-lg border border-dashed border-border/80 bg-muted/20">
            <summary className="flex cursor-pointer list-none items-center gap-2 px-3 py-2 text-xs font-semibold text-muted-foreground outline-none hover:text-foreground [&::-webkit-details-marker]:hidden">
              <IconRenderer iconName="Settings2" className="h-3.5 w-3.5" />
              {getT(TRANSLATION_KEYS.AUDIT_TRAIL_SYSTEM_FIELDS, language, defaultLang)}
              <Badge variant="secondary" className="ms-auto rounded-md px-1.5 py-0 text-[10px] tabular-nums">
                {systemMods.length}
              </Badge>
            </summary>
            <ul className="space-y-2 border-t border-border/60 px-3 py-2.5">
              {systemMods.map((mod, idx) => (
                <ModificationCard
                  key={`${entry.audit_trail_id}-sys-${mod.field}-${idx}`}
                  modification={mod}
                  schema={schema}
                  instanceId={instanceId}
                  language={language}
                  defaultLang={defaultLang}
                  yesLabel={yesLabel}
                  noLabel={noLabel}
                  emptyLabel={emptyLabel}
                  idx={idx}
                  entryId={entry.audit_trail_id}
                />
              ))}
            </ul>
          </details>
        ) : null}
      </div>

      {hasIntegrity ? (
        <details className="group border-t border-border/70 px-3 py-2 sm:px-3.5">
          <summary className="flex cursor-pointer list-none items-center gap-2 text-xs font-semibold text-muted-foreground outline-none hover:text-foreground [&::-webkit-details-marker]:hidden">
            <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" aria-hidden />
            {getT(TRANSLATION_KEYS.AUDIT_TRAIL_INTEGRITY, language, defaultLang)}
            <ChevronRight className="ms-auto h-3.5 w-3.5 transition-transform group-open:rotate-90" aria-hidden />
          </summary>
          <div className="mt-2 space-y-2 pb-1 text-xs">
            {entry.checksum ? (
              <div className="flex gap-2 rounded-md bg-muted/50 px-2.5 py-2 font-mono">
                <Fingerprint className="mt-0.5 h-3.5 w-3.5 shrink-0 text-muted-foreground" aria-hidden />
                <div className="min-w-0">
                  <div className="text-[10px] uppercase text-muted-foreground">
                    {getT(TRANSLATION_KEYS.AUDIT_TRAIL_CHECKSUM, language, defaultLang)}
                  </div>
                  <div className="break-all">{entry.checksum}</div>
                </div>
              </div>
            ) : null}
            {entry.update_electronic_sign ? (
              <div className="flex gap-2 rounded-md bg-muted/50 px-2.5 py-2 font-mono">
                <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-muted-foreground" aria-hidden />
                <div className="min-w-0">
                  <div className="text-[10px] uppercase text-muted-foreground">
                    {getT(
                      TRANSLATION_KEYS.AUDIT_TRAIL_ELECTRONIC_SIGN,
                      language,
                      defaultLang
                    )}
                  </div>
                  <div className="break-all">{entry.update_electronic_sign}</div>
                </div>
              </div>
            ) : null}
          </div>
        </details>
      ) : null}
    </article>
  );
}

export const AuditTrailDialog: React.FC<AuditTrailDialogProps> = ({
  isOpen,
  onOpenChange,
  schemaId,
  instanceId,
  schema,
  title,
  userResolver,
  className,
}) => {
  const language = useLanguageStore((s) => s.language) ?? getDefaultLanguage();
  const defaultLang = getDefaultLanguage();
  const scrollDir = isLocaleRTL(language) ? 'rtl' : 'ltr';
  const reduceMotion = useReducedMotion();

  const { entries, isLoading, error, refetch } = useAuditTrail({
    schemaId,
    instanceId,
    enabled: isOpen && Boolean(schemaId && instanceId),
  });

  const { userMap } = useAuditTrailUsers(entries);

  const dialogTitle =
    title ?? getT(TRANSLATION_KEYS.AUDIT_TRAIL_DIALOG_TITLE, language, defaultLang);

  const subtitleIdDisplay =
    instanceId.length > 24 ? truncateMiddle(instanceId, 12, 10) : instanceId;
  const subtitle = getT(
    TRANSLATION_KEYS.AUDIT_TRAIL_DIALOG_SUBTITLE,
    language,
    defaultLang
  ).replace(/\{\{id\}\}/g, subtitleIdDisplay);

  const entityLabel =
    schema == null
      ? ''
      : getSchemaTranslatedSingularName(
          schema,
          language,
          (typeof schema.singular_name === 'string' && schema.singular_name) ||
            schema.name ||
            schema.id ||
            'Record'
        );

  const yesLabel = getT(TRANSLATION_KEYS.AUDIT_TRAIL_YES, language, defaultLang);
  const noLabel = getT(TRANSLATION_KEYS.AUDIT_TRAIL_NO, language, defaultLang);
  const emptyLabel = getT(TRANSLATION_KEYS.AUDIT_TRAIL_EMPTY_VALUE, language, defaultLang);

  const schemaIcon =
    typeof schema?.icon === 'string' && schema.icon.trim() ? schema.icon.trim() : undefined;

  const insight = useMemo(() => summarizeAuditTrail(entries), [entries]);
  const dayGroups = useMemo(
    () => groupAuditEntriesByDay(entries, language),
    [entries, language]
  );
  const latestEntryId = entries[0]?.audit_trail_id;

  return (
    <Dialog open={isOpen} onOpenChange={onOpenChange}>
      <DialogContent
        // FormModal uses elevatedStack=4; without this, audit trail opens behind it.
        elevated
        elevatedStack={4}
        className={cn(
          'flex max-h-[min(92vh,880px)] w-[min(96vw,56rem)] max-w-5xl flex-col gap-0 overflow-hidden p-0',
          className,
        )}
        onClick={(e) => e.stopPropagation()}
        onMouseDown={(e) => e.stopPropagation()}
      >
        <DialogHeader className="flex shrink-0 flex-row items-center justify-between gap-3 border-b border-border/80 px-3 py-3 pe-12 sm:px-4">
          <div className="flex min-w-0 items-center gap-2.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-teal-500/10 text-teal-700 dark:text-teal-300">
              {schemaIcon ? (
                <IconRenderer iconName={schemaIcon} className="h-4 w-4" />
              ) : (
                <ScrollText className="h-4 w-4" aria-hidden />
              )}
            </div>
            <div className="min-w-0">
              <DialogTitle className="truncate text-base font-semibold">{dialogTitle}</DialogTitle>
              <p className="truncate text-xs text-muted-foreground" dir="auto">
                {entityLabel ? `${entityLabel} · ${subtitle}` : subtitle}
              </p>
            </div>
          </div>
          <Button
            size="icon"
            variant="ghost"
            type="button"
            className="h-8 w-8 shrink-0 rounded-lg"
            disabled={isLoading}
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              refetch();
            }}
            onMouseDown={(e) => e.stopPropagation()}
            title={getT(TRANSLATION_KEYS.BUTTON_REFRESH, language, defaultLang)}
          >
            <RefreshCw className={cn('h-4 w-4', isLoading && 'animate-spin')} aria-hidden />
          </Button>
        </DialogHeader>

        {!isLoading && !error && entries.length > 0 ? (
          <AuditInsightStrip
            insight={insight}
            language={language}
            defaultLang={defaultLang}
          />
        ) : null}

        <div
          className="min-h-0 flex-1 overflow-y-auto overscroll-y-contain px-3 py-3 sm:px-4 sm:py-4"
          dir={scrollDir}
        >
          {error ? (
            <div className="flex flex-col items-center justify-center gap-3 py-12 text-center">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-destructive/10 text-destructive">
                <ScrollText className="h-6 w-6" aria-hidden />
              </div>
              <p className="text-sm text-destructive">
                {getT(TRANSLATION_KEYS.AUDIT_TRAIL_ERROR_LOAD, language, defaultLang)}
              </p>
              <p className="text-xs text-muted-foreground">{error}</p>
              <Button size="sm" variant="outline" type="button" onClick={() => refetch()}>
                {getT(TRANSLATION_KEYS.AUDIT_TRAIL_RETRY, language, defaultLang)}
              </Button>
            </div>
          ) : isLoading ? (
            <div className="space-y-3">
              <Skeleton className="h-10 w-full rounded-full" />
              {[1, 2, 3].map((i) => (
                <Skeleton key={i} className="h-36 w-full rounded-xl" />
              ))}
            </div>
          ) : entries.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-3 py-16 text-center">
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-muted text-muted-foreground">
                <ScrollText className="h-7 w-7" aria-hidden />
              </div>
              <p className="text-sm text-muted-foreground">
                {getT(TRANSLATION_KEYS.AUDIT_TRAIL_EMPTY, language, defaultLang)}
              </p>
            </div>
          ) : (
            <div className="space-y-5 pb-2">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                {getT(TRANSLATION_KEYS.AUDIT_TRAIL_TIMELINE, language, defaultLang)}
              </p>

              {dayGroups.map((day) => (
                <section key={day.dayKey} className="space-y-3">
                  <div className="sticky top-0 z-[1] -mx-1 flex items-center gap-2 bg-background/95 px-1 py-1 backdrop-blur supports-[backdrop-filter]:bg-background/80">
                    <span className="rounded-md border border-border/70 bg-muted/40 px-2 py-0.5 text-[11px] font-semibold tabular-nums text-foreground">
                      {day.label}
                    </span>
                    <span className="h-px flex-1 bg-border/70" aria-hidden />
                    <span className="text-[10px] tabular-nums text-muted-foreground">
                      {day.entries.length}
                    </span>
                  </div>

                  <ol className="relative space-y-3 ps-3 sm:ps-4">
                    <span
                      className="absolute inset-y-1 start-[5px] w-px bg-border sm:start-[7px]"
                      aria-hidden
                    />
                    {day.entries.map((entry, entryIndex) => (
                      <motion.li
                        key={entry.audit_trail_id}
                        initial={reduceMotion ? false : { opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{
                          duration: 0.22,
                          delay: reduceMotion ? 0 : entryIndex * 0.04,
                        }}
                        className="relative"
                      >
                        <span
                          className={cn(
                            'absolute start-[5px] top-5 z-[1] h-2.5 w-2.5 -translate-x-1/2 rounded-full border-2 border-background rtl:translate-x-1/2 sm:start-[7px]',
                            entry.audit_trail_id === latestEntryId
                              ? 'bg-teal-500'
                              : 'bg-slate-400 dark:bg-slate-500'
                          )}
                          aria-hidden
                        />
                        <AuditEntryCard
                          entry={entry}
                          schema={schema}
                          instanceId={instanceId}
                          language={language}
                          defaultLang={defaultLang}
                          userDisplay={resolveEntryUserDisplay(
                            entry,
                            userMap,
                            language,
                            defaultLang,
                            userResolver
                          )}
                          yesLabel={yesLabel}
                          noLabel={noLabel}
                          emptyLabel={emptyLabel}
                          isLatest={entry.audit_trail_id === latestEntryId}
                        />
                      </motion.li>
                    ))}
                  </ol>
                </section>
              ))}
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
};

AuditTrailDialog.displayName = 'AuditTrailDialog';
