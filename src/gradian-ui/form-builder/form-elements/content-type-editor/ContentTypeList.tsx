'use client';

import React, { useMemo } from 'react';
import { CircleHelp, Eye, LayoutTemplate, Pencil, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/gradian-ui/shared/utils';
import type { SchemaContentType } from '@/gradian-ui/schema-manager/types/form-schema';
import { getT, resolveFromTranslationsArray } from '@/gradian-ui/shared/utils/translation-utils';
import { TRANSLATION_KEYS } from '@/gradian-ui/shared/translations';
import { isContentTypeIncomplete } from '@/gradian-ui/form-builder/utils/content-type-completeness.util';
import { EntityTypeBadge } from './entity-type-badge';
import { useRoleLabels } from '@/gradian-ui/process-flow-admin/hooks/use-role-labels';
import { getValidBadgeVariant } from '@/gradian-ui/data-display/utils/badge-variant-mapper';

type Props = {
  list: SchemaContentType[];
  previewId: string | null;
  language: string;
  defaultLang: string;
  readonly: boolean;
  hideDefaultSelector?: boolean;
  allowPreviewSelectionWhenReadonly?: boolean;
  allowPreviewModalWhenReadonly?: boolean;
  allowRulesInsightWhenReadonly?: boolean;
  allowEntityTypePickerWhenReadonly?: boolean;
  defaultLabel: string;
  previewFormLabel: string;
  previewRulesLabel: string;
  hasEntityTypeGroup: boolean;
  /** `ruleId` → short label for linked business rules on cards */
  businessRuleLabels?: Record<string, string>;
  onSetDefault: (id: string) => void;
  onSetActivePreview: (id: string) => void;
  onOpenPreviewModal: (id: string) => void;
  /** Opens end-user form preview with content-type rules applied (no builder annotations). */
  onOpenRulesPreviewModal: (id: string) => void;
  onOpenRulesInsight: (id: string) => void;
  onOpenEntityTypePicker: (id: string) => void;
  onOpenBusinessRulesPicker?: (id: string) => void;
  onEdit?: (id: string) => void;
  onDelete?: (id: string) => void;
};

export function ContentTypeList({
  list,
  previewId,
  language,
  defaultLang,
  readonly,
  hideDefaultSelector = false,
  allowPreviewSelectionWhenReadonly = false,
  allowPreviewModalWhenReadonly = false,
  allowRulesInsightWhenReadonly = false,
  allowEntityTypePickerWhenReadonly = false,
  defaultLabel,
  previewFormLabel,
  previewRulesLabel,
  hasEntityTypeGroup,
  businessRuleLabels,
  onSetDefault,
  onSetActivePreview,
  onOpenPreviewModal,
  onOpenRulesPreviewModal,
  onOpenRulesInsight,
  onOpenEntityTypePicker,
  onOpenBusinessRulesPicker,
  onEdit,
  onDelete,
}: Props) {
  const activeLabel = getT(TRANSLATION_KEYS.LABEL_ACTIVE, language, defaultLang);
  const incompleteLabel = getT(TRANSLATION_KEYS.FIELD_LABEL_INCOMPLETE, language, defaultLang);
  const deleteLabel = getT(TRANSLATION_KEYS.BUTTON_DELETE, language, defaultLang);
  const editLabel = getT(TRANSLATION_KEYS.BUTTON_EDIT, language, defaultLang);
  const accessAllOrgLabel = getT(TRANSLATION_KEYS.SCHEMA_CONTENT_TYPE_ACCESS_ALL_ORG, language, defaultLang);

  // Resolve content-type user-role ids → localized labels once, for the compact “Roles” badge.
  const allRoleIds = useMemo(() => {
    const out = new Set<string>();
    for (const ct of list) {
      const roles = Array.isArray(ct.userRoles) ? ct.userRoles : [];
      for (const role of roles) {
        const id = String(role?.id ?? '').trim();
        if (id) out.add(id);
      }
    }
    return Array.from(out);
  }, [list]);

  const fetchedRoleLabels = useRoleLabels(allRoleIds);

  return (
    <ul className="text-xs space-y-2">
      {list.map((ct) => {
        const lab = resolveFromTranslationsArray(ct.label, language, defaultLang) || ct.id;
        const active = ct.id === previewId;
        const incomplete = isContentTypeIncomplete(ct);
        const canSelectPreview = !readonly || allowPreviewSelectionWhenReadonly;
        const canOpenRulesInsight = !readonly || allowRulesInsightWhenReadonly;
        const canOpenEntityTypePicker = !readonly || allowEntityTypePickerWhenReadonly;
        const canOpenPreviewModal = !readonly || allowPreviewModalWhenReadonly;
        const canOpenRulesPreview = !readonly || allowPreviewModalWhenReadonly || allowRulesInsightWhenReadonly;
        const canPickBusinessRules = Boolean(onOpenBusinessRulesPicker) && (!readonly || allowRulesInsightWhenReadonly);
        const brIds = ct.businessRuleIds ?? [];
        const userRoles = ct.userRoles ?? [];
        return (
          <li
            key={ct.id}
            className={cn(
              'flex items-center gap-2 rounded-xl border px-2 py-1.5',
              incomplete
                ? 'border-amber-300 dark:border-amber-500/60 bg-amber-50/80 dark:bg-amber-950/30 ring-1 ring-amber-200/80 dark:ring-amber-500/30'
                : 'border-slate-200/90 dark:border-slate-700/80 bg-slate-100 dark:bg-slate-800',
              active &&
                !incomplete &&
                'bg-violet-200/50 dark:bg-violet-800/40 font-medium',
              active &&
                incomplete &&
                'ring-2 ring-amber-400/70 dark:ring-amber-500/50 font-medium',
            )}
          >
            {!hideDefaultSelector ? (
              <label className="inline-flex items-center gap-1.5 shrink-0 cursor-pointer self-start mt-1">
                <input
                  type="radio"
                  name="schema-content-type-default"
                  className="h-4 w-4 cursor-pointer accent-violet-600 disabled:cursor-not-allowed"
                  checked={Boolean(ct.isDefault)}
                  disabled={readonly}
                  onChange={() => onSetDefault(ct.id)}
                  aria-label={`${defaultLabel}: ${lab}`}
                />
                <span className="text-[11px] text-slate-600 dark:text-slate-300 select-none">{defaultLabel}</span>
              </label>
            ) : null}
            <button
              type="button"
              disabled={!canSelectPreview}
              className={cn(
                'min-w-0 flex-1 text-start rounded-xl px-2 py-1.5 transition-colors flex flex-col items-start',
                !canSelectPreview && 'opacity-70 cursor-default',
              )}
              onClick={() => onSetActivePreview(ct.id)}
            >
              <span className="inline-flex items-center gap-1.5 flex-wrap min-w-0">
                <span
                  className={cn(
                    'font-sans font-bold break-all min-w-0',
                    incomplete && 'text-amber-800 dark:text-amber-200',
                  )}
                  dir="auto"
                >
                  {lab}
                </span>
                {incomplete ? (
                  <Badge variant="warning" className="text-[10px] px-1.5 py-0 shrink-0">
                    {incompleteLabel}
                  </Badge>
                ) : null}
              </span>
              <span className="mt-0.5 inline-flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400 flex-wrap">
                <span>{(ct.rules?.length ?? 0)} rules</span>
                <span
                  role="button"
                  tabIndex={canOpenRulesInsight ? 0 : -1}
                  aria-disabled={!canOpenRulesInsight}
                  className={cn(
                    'inline-flex items-center justify-center rounded-sm transition-colors',
                    'hover:text-violet-700 dark:hover:text-violet-300',
                    !canOpenRulesInsight && 'opacity-70 cursor-default',
                  )}
                  aria-label={`Rules insight — ${lab}`}
                  title={`Rules insight — ${lab}`}
                  onClick={(e) => {
                    if (!canOpenRulesInsight) return;
                    e.stopPropagation();
                    onOpenRulesInsight(ct.id);
                  }}
                  onKeyDown={(e) => {
                    if (!canOpenRulesInsight) return;
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      e.stopPropagation();
                      onOpenRulesInsight(ct.id);
                    }
                  }}
                >
                  <CircleHelp className="h-3.5 w-3.5" />
                </span>
                {hasEntityTypeGroup ? (
                  <span
                    role="button"
                    tabIndex={canOpenEntityTypePicker ? 0 : -1}
                    aria-disabled={!canOpenEntityTypePicker}
                    className={cn(
                      'inline-flex items-center rounded-md border border-slate-300/80 dark:border-slate-600/80 px-1.5 py-0.5 text-[11px]',
                      'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/70',
                      !canOpenEntityTypePicker && 'opacity-70 cursor-default',
                    )}
                    aria-label={`Entity types — ${lab}`}
                    title={`Entity types — ${lab}`}
                    onClick={(e) => {
                      if (!canOpenEntityTypePicker) return;
                      e.stopPropagation();
                      onOpenEntityTypePicker(ct.id);
                    }}
                    onKeyDown={(e) => {
                      if (!canOpenEntityTypePicker) return;
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        e.stopPropagation();
                        onOpenEntityTypePicker(ct.id);
                      }
                    }}
                  >
                    Entity types: {(ct.entityTypes?.length ?? 0) > 0 ? ct.entityTypes?.length : 0}
                  </span>
                ) : null}
                {hasEntityTypeGroup && (ct.entityTypes?.length ?? 0) > 0 ? (
                  <span className="inline-flex items-center gap-1">
                    {(ct.entityTypes ?? []).slice(0, 3).map((entityType) => (
                      <EntityTypeBadge key={`inline-${ct.id}-${entityType.id}`} entityType={entityType} compact />
                    ))}
                    {(ct.entityTypes?.length ?? 0) > 3 ? <span>+{(ct.entityTypes?.length ?? 0) - 3}</span> : null}
                  </span>
                ) : null}
                {onOpenBusinessRulesPicker ? (
                  <span
                    role="button"
                    tabIndex={canPickBusinessRules ? 0 : -1}
                    aria-disabled={!canPickBusinessRules}
                    className={cn(
                      'inline-flex items-center gap-1 rounded-md border border-slate-300/80 dark:border-slate-600/80 px-1.5 py-0.5 text-[11px]',
                      'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/70',
                      active &&
                        'border-violet-400/70 bg-violet-50/90 text-violet-900 shadow-sm dark:border-violet-500/50 dark:bg-violet-950/45 dark:text-violet-100',
                      !canPickBusinessRules && 'opacity-70 cursor-default',
                    )}
                    aria-label={`Business rules — ${lab}`}
                    title={
                      active
                        ? `${activeLabel} · ${brIds.length} linked business rule${brIds.length !== 1 ? 's' : ''}`
                        : `Business rules — ${lab}`
                    }
                    onClick={(e) => {
                      if (!canPickBusinessRules) return;
                      e.stopPropagation();
                      onOpenBusinessRulesPicker(ct.id);
                    }}
                    onKeyDown={(e) => {
                      if (!canPickBusinessRules) return;
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        e.stopPropagation();
                        onOpenBusinessRulesPicker(ct.id);
                      }
                    }}
                  >
                    <span>Rules: {brIds.length}</span>
                    {active ? (
                      <>
                        <span className="text-slate-400 dark:text-violet-300/70" aria-hidden>
                          ·
                        </span>
                        <span className="text-[9px] font-semibold uppercase tracking-wide text-violet-700 dark:text-violet-200">
                          {activeLabel}
                        </span>
                      </>
                    ) : null}
                  </span>
                ) : null}
                {brIds.length > 0 ? (
                  <span className="inline-flex flex-wrap items-center gap-1 text-[10px] text-violet-700/90 dark:text-violet-300/90">
                    {brIds.slice(0, 4).map((rid) => (
                      <span
                        key={`${ct.id}-br-${rid}`}
                        className="max-w-[140px] truncate rounded bg-violet-100/80 px-1 py-0.5 dark:bg-violet-900/40"
                        title={businessRuleLabels?.[rid] || rid}
                      >
                        {businessRuleLabels?.[rid] || rid.slice(0, 8)}
                      </span>
                    ))}
                    {brIds.length > 4 ? <span>+{brIds.length - 4}</span> : null}
                  </span>
                ) : null}
                {userRoles.length > 0 ? (
                  <span className="inline-flex flex-wrap items-center gap-1.5 rounded-md border border-slate-300/80 dark:border-slate-600/80 px-1.5 py-0.5 text-[11px] text-slate-700 dark:text-slate-300">
                    <span className="shrink-0">Roles:</span>
                    <span className="inline-flex flex-wrap items-center gap-1">
                      {userRoles.slice(0, 3).map((role) => {
                        const roleId = String(role?.id ?? '').trim();
                        if (!roleId) return null;

                        const resolvedLabel = fetchedRoleLabels[roleId] || role.label || roleId;
                        const color = role.color ? String(role.color) : undefined;
                        const isHexColor = Boolean(color?.startsWith('#'));
                        const badgeVariant = color && !isHexColor ? getValidBadgeVariant(color) : undefined;

                        if (badgeVariant) {
                          return (
                            <Badge
                              key={`${ct.id}-role-${roleId}`}
                              variant={badgeVariant}
                              className="max-w-[140px] px-2 py-0.5 text-[10px] font-normal"
                              title={resolvedLabel}
                            >
                              <span className="truncate">{resolvedLabel}</span>
                            </Badge>
                          );
                        }

                        return (
                          <span
                            key={`${ct.id}-role-${roleId}`}
                            className="inline-flex max-w-[140px] items-center rounded-md border border-slate-300/60 px-2 py-0.5 text-[10px] font-normal dark:border-slate-600/60"
                            style={
                              isHexColor && color
                                ? {
                                    backgroundColor: `${color}18`,
                                    borderInlineStart: `3px solid ${color}`,
                                  }
                                : undefined
                            }
                            title={resolvedLabel}
                          >
                            <span className="truncate">{resolvedLabel}</span>
                          </span>
                        );
                      })}
                      {userRoles.length > 3 ? (
                        <span className="text-[10px] font-normal">+{userRoles.length - 3}</span>
                      ) : null}
                    </span>
                  </span>
                ) : ct.accessToAllOrganization ? (
                  <span className="inline-flex items-center rounded-md border border-emerald-300/80 dark:border-emerald-600/80 px-1.5 py-0.5 text-[11px] text-emerald-800 dark:text-emerald-200">
                    {accessAllOrgLabel}
                  </span>
                ) : null}
              </span>
            </button>
            <div className="flex items-center gap-1 shrink-0 self-center">
              {!readonly ? (
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="h-8 w-8 shrink-0 text-red-600 hover:text-red-700 hover:bg-red-50 dark:text-red-400 dark:hover:text-red-300 dark:hover:bg-red-950/40"
                  aria-label={`${deleteLabel} — ${lab}`}
                  title={`${deleteLabel} — ${lab}`}
                  onClick={(e) => {
                    e.stopPropagation();
                    onDelete?.(ct.id);
                  }}
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              ) : null}
              {!readonly ? (
                <Button
                  type="button"
                  variant="square"
                  size="icon"
                  className="shrink-0"
                  aria-label={`${editLabel} — ${lab}`}
                  title={`${editLabel} — ${lab}`}
                  onClick={(e) => {
                    e.stopPropagation();
                    onEdit?.(ct.id);
                  }}
                >
                  <Pencil className="h-4 w-4" />
                </Button>
              ) : null}
              <Button
                type="button"
                variant="square"
                size="icon"
                disabled={!canOpenRulesPreview}
                className="shrink-0"
                aria-label={`${previewRulesLabel} — ${lab}`}
                title={`${previewRulesLabel} — ${lab}`}
                onClick={() => onOpenRulesPreviewModal(ct.id)}
              >
                <Eye className="h-4 w-4" />
              </Button>
              <Button
                type="button"
                variant="square"
                size="icon"
                disabled={!canOpenPreviewModal}
                className="shrink-0"
                aria-label={`${previewFormLabel} — ${lab}`}
                title={`${previewFormLabel} — ${lab}`}
                onClick={() => onOpenPreviewModal(ct.id)}
              >
                <LayoutTemplate className="h-4 w-4" />
              </Button>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
