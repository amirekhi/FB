'use client';

import { memo, startTransition, useCallback, useEffect, useMemo, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Modal } from '@/gradian-ui/data-display/components/Modal';
import {
  ConfigMatrix,
  type ConfigMatrixCellContext,
  type ConfigMatrixRow,
} from '@/gradian-ui/data-display/matrix/ConfigMatrix';
import { Badge } from '@/gradian-ui/form-builder/form-elements/components/Badge';
import { IconRenderer } from '@/gradian-ui/shared/utils/icon-renderer';
import {
  ENTITY_TYPE_SYSTEM_FIELD_MODES,
  isEntityTypeSystemFieldMode,
  listEntityTypeConfigMatrixFieldIds,
  resolveMatrixCellMode,
  syncRequireReferenceOnEntityTypes,
  type EntityTypeConfigMatrixFieldId,
} from '@/gradian-ui/form-builder/utils/entity-type-system-field-config.util';
import {
  buildEntityTypeParentById,
  buildLockedEntityTypeIdSet,
  filterNestedEntityTypeOptionsBySearch,
  findApplyToHierarchyAncestorId,
  materializeEntityTypeSystemFieldConfig,
  normalizeApplyToHierarchyMap,
  type EntityTypeApplyToHierarchyMap,
} from '@/gradian-ui/form-builder/utils/entity-type-hierarchy-config.util';
import {
  buildNestedEntityTypeOptions,
  extractParentId,
  type NestedEntityTypeOption,
} from '@/gradian-ui/form-builder/utils/nested-entity-type-options.util';
import type {
  EntityTypeSystemFieldConfig,
  EntityTypeSystemFieldMode,
  FormSchema,
} from '@/gradian-ui/schema-manager/types/form-schema';
import { getParentIdFromEntity } from '@/gradian-ui/schema-manager/utils/hierarchy-utils';
import { firstPickerId } from '@/gradian-ui/form-builder/utils/resolve-system-lookup-source.util';
import { apiRequest } from '@/gradian-ui/shared/utils/api';
import { TRANSLATION_KEYS } from '@/gradian-ui/shared/translations';
import {
  getDefaultLanguage,
  getT,
  resolveDisplayLabel,
} from '@/gradian-ui/shared/utils/translation-utils';
import { useLanguageStore } from '@/stores/language.store';
import { Skeleton } from '@/components/ui/skeleton';
import { resolveEntitySystemFieldLabel } from '@/gradian-ui/shared/utils/entity-system-field-label';
import { resolveEntityFieldRawValue } from '@/gradian-ui/shared/utils/json-utils';
import { cn } from '@/gradian-ui/shared/utils';

export type EntityTypeSystemFieldConfigDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  schema: FormSchema;
  canEdit: boolean;
  /** Draft-only apply via schema builder `onUpdate` (no immediate Genora PUT). */
  onApply: (updates: Partial<FormSchema>) => void;
};

type ModeLabels = Record<EntityTypeSystemFieldMode, string>;

const ModeSelectCell = memo(function ModeSelectCell({
  value,
  disabled,
  onChange,
  modeLabels,
}: {
  value: EntityTypeSystemFieldMode;
  disabled?: boolean;
  onChange: (next: EntityTypeSystemFieldMode) => void;
  modeLabels: ModeLabels;
}) {
  return (
    <Select
      value={value}
      onValueChange={(next) => {
        if (isEntityTypeSystemFieldMode(next)) onChange(next);
      }}
      disabled={disabled}
    >
      <SelectTrigger className="h-9 min-w-[7.5rem] text-xs">
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {ENTITY_TYPE_SYSTEM_FIELD_MODES.map((mode) => (
          <SelectItem key={mode} value={mode} className="text-xs">
            {modeLabels[mode]}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
});

const MATRIX_SKELETON_ROW_DEPTHS = [0, 1, 1, 2, 0, 1, 0, 1] as const;
const MATRIX_SKELETON_COL_COUNT = 6;

function EntityTypeConfigMatrixSkeleton({ columnCount = MATRIX_SKELETON_COL_COUNT }: { columnCount?: number }) {
  const cols = Math.max(3, Math.min(columnCount, 8));

  return (
    <div className="space-y-3" aria-hidden>
      <Skeleton className="h-10 w-full rounded-full" />
      <div className="overflow-hidden rounded-[1.75rem] border border-slate-200 bg-white shadow-sm dark:border-slate-700 dark:bg-slate-900/60">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] border-collapse text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/90 dark:border-slate-700 dark:bg-slate-800/70">
                <th
                  scope="col"
                  className="sticky start-0 z-20 min-w-[10.5rem] w-[13rem] max-w-[16rem] bg-slate-50/95 px-3 py-2.5 text-start backdrop-blur dark:bg-slate-800/95"
                >
                  <Skeleton className="h-3 w-24 rounded-full" />
                </th>
                {Array.from({ length: cols }, (_, i) => (
                  <th key={`sk-h-${i}`} scope="col" className="min-w-[8.5rem] px-2 py-2.5 text-start">
                    <Skeleton className="h-3 w-20 rounded-full" />
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {MATRIX_SKELETON_ROW_DEPTHS.map((depth, rowIndex) => (
                <tr
                  key={`sk-r-${rowIndex}`}
                  className={cn(
                    'border-b border-slate-100 last:border-b-0 dark:border-slate-800',
                    rowIndex % 2 === 1 && 'bg-slate-50/40 dark:bg-slate-800/25',
                  )}
                >
                  <th
                    scope="row"
                    className={cn(
                      'sticky start-0 z-10 max-w-[16rem] bg-white px-3 py-2.5 text-start backdrop-blur dark:bg-slate-900/90',
                      rowIndex % 2 === 1 && 'bg-slate-50/95 dark:bg-slate-800/80',
                    )}
                  >
                    <div
                      className="flex min-w-0 flex-col gap-1.5"
                      style={depth > 0 ? { paddingInlineStart: `${depth * 1.05}rem` } : undefined}
                    >
                      <Skeleton
                        className={cn(
                          'h-7 rounded-full',
                          depth === 0 ? 'w-[9.5rem]' : depth === 1 ? 'w-28' : 'w-24',
                        )}
                      />
                      {depth === 0 ? (
                        <div className="flex items-center gap-2">
                          <Skeleton className="h-4 w-7 rounded-full" />
                          <Skeleton className="h-2.5 w-24 rounded-full" />
                        </div>
                      ) : null}
                    </div>
                  </th>
                  {Array.from({ length: cols }, (_, colIndex) => (
                    <td key={`sk-c-${rowIndex}-${colIndex}`} className="px-2 py-1.5 align-middle">
                      <Skeleton className="h-9 w-full min-w-[7.5rem] rounded-md" />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

function mapRowsToNestedOptions(
  rows: unknown[],
  language: string,
): NestedEntityTypeOption[] {
  const defaultLang = getDefaultLanguage();
  const mapped = rows
    .map((row) => {
      const item = (row ?? {}) as Record<string, unknown>;
      const optionId = String(item.id ?? item.value ?? '').trim();
      const labelRaw =
        resolveEntityFieldRawValue(item, 'label') ??
        resolveEntityFieldRawValue(item, 'title') ??
        item.name ??
        item.id ??
        '';
      const label =
        resolveDisplayLabel(labelRaw, language, defaultLang).trim() ||
        (typeof labelRaw === 'string' ? labelRaw.trim() : '');
      const iconRaw = resolveEntityFieldRawValue(item, 'icon') ?? item.icon;
      const colorRaw = resolveEntityFieldRawValue(item, 'color') ?? item.color;
      return {
        id: optionId,
        label,
        color: colorRaw != null && String(colorRaw).trim() ? String(colorRaw).trim() : undefined,
        icon: iconRaw != null && String(iconRaw).trim() ? String(iconRaw).trim() : undefined,
        parentId: getParentIdFromEntity(item) ?? extractParentId(item.parent),
      };
    })
    .filter((opt) => opt.id);
  return buildNestedEntityTypeOptions(mapped);
}

async function fetchTargetSchemaNestedOptions(
  schemaId: string,
  language: string,
): Promise<NestedEntityTypeOption[]> {
  const id = String(schemaId ?? '').trim();
  if (!id) return [];
  const response = await apiRequest<any>(`/api/data/${encodeURIComponent(id)}`);
  const rows: unknown[] = Array.isArray(response)
    ? response
    : Array.isArray(response?.data)
      ? response.data
      : [];
  return mapRowsToNestedOptions(rows, language);
}

async function fetchParameterGroupNestedOptions(
  groupId: string,
  language: string,
): Promise<NestedEntityTypeOption[]> {
  const id = String(groupId ?? '').trim();
  if (!id) return [];
  const res = await fetch(
    `/api/all-relations/parameter-groups/${encodeURIComponent(id)}/parameter-items/HAS_PARAMETER_ITEM`,
    {
      method: 'GET',
      cache: 'no-store',
      credentials: 'same-origin',
      headers: { Accept: 'application/json' },
    },
  );
  if (!res.ok) {
    throw new Error(`Failed to load parameter group items (${res.status})`);
  }
  const payload = (await res.json()) as { data?: unknown[] };
  const groups: unknown[] = Array.isArray(payload?.data) ? payload.data : [];
  const bucket = (groups.find((g) => (g as { schema?: string })?.schema === 'parameter-items') ??
    groups[0]) as { data?: unknown[] } | undefined;
  const rows: unknown[] = Array.isArray(bucket?.data) ? bucket.data : [];
  return mapRowsToNestedOptions(rows, language);
}

function matrixFieldLabel(
  fieldId: EntityTypeConfigMatrixFieldId,
  language: string,
  defaultLang: string,
): string {
  switch (fieldId) {
    case 'referenceEntity':
      return (
        getT(TRANSLATION_KEYS.SCHEMA_ENTITY_TYPE_CONFIG_COL_REFERENCE, language, defaultLang) ||
        'Reference Entity'
      );
    case 'assignedTo':
      return getT(TRANSLATION_KEYS.LABEL_ASSIGNED_TO, language, defaultLang) || 'Assigned To';
    case 'dueDate':
      return getT(TRANSLATION_KEYS.LABEL_DUE_DATE, language, defaultLang) || 'Due Date';
    case 'startDate':
      return getT(TRANSLATION_KEYS.LABEL_START_DATE, language, defaultLang) || 'Start Date';
    case 'parent':
      return getT(TRANSLATION_KEYS.LABEL_PARENT_HIERARCHICAL, language, defaultLang) || 'Parent';
    case 'isForce':
      return getT(TRANSLATION_KEYS.LABEL_FORCE, language, defaultLang) || 'Force';
    default:
      return fieldId;
  }
}

export function EntityTypeSystemFieldConfigDialog({
  open,
  onOpenChange,
  schema,
  canEdit,
  onApply,
}: EntityTypeSystemFieldConfigDialogProps) {
  const language = useLanguageStore((s) => s.language) ?? getDefaultLanguage();
  const defaultLang = getDefaultLanguage();
  const [draft, setDraft] = useState<EntityTypeSystemFieldConfig>({});
  const [applyDraft, setApplyDraft] = useState<EntityTypeApplyToHierarchyMap>({});
  const [rows, setRows] = useState<NestedEntityTypeOption[]>([]);
  const [searchInput, setSearchInput] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const entityTypeGroupId = firstPickerId(schema.entityTypeGroup) ?? '';
  const entityTypeTargetSchemaId = firstPickerId(schema.entityTypeTargetSchema) ?? '';
  const hasEntityTypeSource = Boolean(entityTypeGroupId || entityTypeTargetSchemaId);

  const modeLabels = useMemo<ModeLabels>(
    () => ({
      hidden: getT(TRANSLATION_KEYS.SCHEMA_ENTITY_TYPE_FIELD_MODE_HIDDEN, language, defaultLang) || 'Hidden',
      visible: getT(TRANSLATION_KEYS.SCHEMA_ENTITY_TYPE_FIELD_MODE_VISIBLE, language, defaultLang) || 'Visible',
      required:
        getT(TRANSLATION_KEYS.SCHEMA_ENTITY_TYPE_FIELD_MODE_REQUIRED, language, defaultLang) ||
        'Visible + required',
      readonly:
        getT(TRANSLATION_KEYS.SCHEMA_ENTITY_TYPE_FIELD_MODE_READONLY, language, defaultLang) || 'Readonly',
    }),
    [language, defaultLang],
  );

  const applyLabel =
    getT(TRANSLATION_KEYS.SCHEMA_ENTITY_TYPE_CONFIG_APPLY_TO_HIERARCHY, language, defaultLang) ||
    'Apply to hierarchy';
  const applyHint =
    getT(TRANSLATION_KEYS.SCHEMA_ENTITY_TYPE_CONFIG_APPLY_TO_HIERARCHY_HINT, language, defaultLang) ||
    'When on, children inherit this row and stay locked until you turn it off.';
  const searchPlaceholder =
    getT(TRANSLATION_KEYS.SCHEMA_ENTITY_TYPE_CONFIG_SEARCH_PLACEHOLDER, language, defaultLang) ||
    'Search entity types…';

  const columns = useMemo(
    () =>
      listEntityTypeConfigMatrixFieldIds(schema).map((id) => ({
        id,
        label: matrixFieldLabel(id, language, defaultLang),
      })),
    [schema, language, defaultLang],
  );

  const fieldIds = useMemo(() => listEntityTypeConfigMatrixFieldIds(schema), [schema]);
  const parentById = useMemo(() => buildEntityTypeParentById(rows), [rows]);

  const lockedIds = useMemo(
    () => buildLockedEntityTypeIdSet(
      rows.map((r) => r.id),
      applyDraft,
      parentById,
    ),
    [rows, applyDraft, parentById],
  );

  const filteredRows = useMemo(
    () => filterNestedEntityTypeOptionsBySearch(rows, searchQuery),
    [rows, searchQuery],
  );

  useEffect(() => {
    if (!open) return;
    setDraft(
      schema.entityTypeSystemFieldConfig && typeof schema.entityTypeSystemFieldConfig === 'object'
        ? structuredClone(schema.entityTypeSystemFieldConfig)
        : {},
    );
    setApplyDraft(normalizeApplyToHierarchyMap(schema.entityTypeSystemFieldApplyToHierarchy) ?? {});
    setSearchInput('');
    setSearchQuery('');
  }, [open, schema.entityTypeSystemFieldConfig, schema.entityTypeSystemFieldApplyToHierarchy]);

  useEffect(() => {
    if (!open || !hasEntityTypeSource) {
      setRows([]);
      setLoadError(null);
      return;
    }

    let cancelled = false;
    const load = async () => {
      setLoading(true);
      setLoadError(null);
      try {
        const nextRows = entityTypeTargetSchemaId
          ? await fetchTargetSchemaNestedOptions(entityTypeTargetSchemaId, language)
          : await fetchParameterGroupNestedOptions(entityTypeGroupId, language);
        if (!cancelled) setRows(nextRows.filter((opt) => opt.id));
      } catch (err) {
        if (!cancelled) {
          setRows([]);
          setLoadError(err instanceof Error ? err.message : 'Failed to load entity types');
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    void load();
    return () => {
      cancelled = true;
    };
  }, [open, hasEntityTypeSource, entityTypeGroupId, entityTypeTargetSchemaId, language]);

  // Debounce search so typing does not rebuild the full matrix every keystroke.
  useEffect(() => {
    const handle = window.setTimeout(() => {
      startTransition(() => setSearchQuery(searchInput));
    }, 150);
    return () => window.clearTimeout(handle);
  }, [searchInput]);

  const matrixRows = useMemo(
    () =>
      filteredRows.map((row) => ({
        id: row.id,
        label: row.label,
        meta: {
          color: row.color,
          icon: row.icon,
          depth: row.depth,
          hasChildren: row.hasChildren,
          locked: lockedIds.has(row.id),
        },
      })),
    [filteredRows, lockedIds],
  );

  /** Locked rows display the nearest apply-ancestor’s mode (no per-descendant draft writes). */
  const getCellValue = useCallback(
    (rowId: string, columnId: string): EntityTypeSystemFieldMode => {
      const sourceId =
        findApplyToHierarchyAncestorId(rowId, applyDraft, parentById) ?? rowId;
      return resolveMatrixCellMode(schema, sourceId, columnId, draft);
    },
    [schema, draft, applyDraft, parentById],
  );

  const handleCellChange = useCallback(
    (rowId: string, columnId: string, value: EntityTypeSystemFieldMode) => {
      if (!isEntityTypeSystemFieldMode(value)) return;
      if (lockedIds.has(rowId)) return;

      startTransition(() => {
        setDraft((prev) => {
          const row = { ...(prev[rowId] || {}), [columnId]: value };
          return { ...prev, [rowId]: row };
        });
      });
    },
    [lockedIds],
  );

  const handleApplyToHierarchyChange = useCallback(
    (rowId: string, enabled: boolean) => {
      if (!canEdit || lockedIds.has(rowId)) return;
      startTransition(() => {
        setApplyDraft((prev) => {
          const next = { ...prev };
          if (enabled) next[rowId] = true;
          else delete next[rowId];
          return next;
        });
      });
    },
    [canEdit, lockedIds],
  );

  const handleApply = () => {
    const materialized = materializeEntityTypeSystemFieldConfig(
      rows.map((r) => r.id),
      fieldIds,
      (rowId, fieldId) => getCellValue(rowId, fieldId),
    );
    const requireReferenceOnEntityTypes = syncRequireReferenceOnEntityTypes(
      schema,
      materialized,
      rows,
    );
    const applyMap = normalizeApplyToHierarchyMap(applyDraft);
    onApply({
      entityTypeSystemFieldConfig: Object.keys(materialized).length > 0 ? materialized : null,
      entityTypeSystemFieldApplyToHierarchy: applyMap,
      requireReferenceOnEntityTypes,
    });
    onOpenChange(false);
  };

  const title =
    getT(TRANSLATION_KEYS.SCHEMA_ENTITY_TYPE_CONFIG_DIALOG_TITLE, language, defaultLang) ||
    'Entity Type Configurations';
  const description =
    getT(TRANSLATION_KEYS.SCHEMA_ENTITY_TYPE_CONFIG_DIALOG_DESC, language, defaultLang) ||
    'Configure system-section field visibility per entity type.';
  const rowHeader =
    resolveEntitySystemFieldLabel('type', schema, language, defaultLang) ||
    getT(TRANSLATION_KEYS.SCHEMA_ENTITY_TYPE_CONFIG_ROW_HEADER, language, defaultLang) ||
    'Entity type';

  const renderRowLabel = useCallback(
    (row: ConfigMatrixRow) => {
      const color = typeof row.meta?.color === 'string' ? row.meta.color.trim() : '';
      const icon = typeof row.meta?.icon === 'string' ? row.meta.icon.trim() : '';
      const depthRaw = row.meta?.depth;
      const depth =
        typeof depthRaw === 'number' && Number.isFinite(depthRaw) && depthRaw > 0
          ? Math.min(Math.floor(depthRaw), 8)
          : 0;
      const nestedStyle = depth > 0 ? { paddingInlineStart: `${depth * 1.05}rem` } : undefined;
      const hasChildren = row.meta?.hasChildren === true;
      const locked = row.meta?.locked === true;
      const applyEnabled = applyDraft[row.id] === true;

      const labelNode =
        color || icon ? (
          <Badge color={color || undefined} size="sm" className="max-w-full gap-1.5 truncate">
            {icon ? <IconRenderer iconName={icon} className="h-3 w-3 shrink-0" /> : null}
            <span className="truncate" dir="auto" title={row.label}>
              {row.label}
            </span>
          </Badge>
        ) : (
          <span className="line-clamp-2 block" title={row.label} dir="auto">
            {row.label}
          </span>
        );

      return (
        <div className="flex min-w-0 flex-col gap-1.5" style={nestedStyle}>
          <div className={cn('min-w-0', locked && 'opacity-70')}>{labelNode}</div>
          {hasChildren && !locked ? (
            <label
              className="flex max-w-full cursor-pointer items-center gap-2 text-[11px] font-normal text-slate-500 dark:text-slate-400"
              title={applyHint}
            >
              <Switch
                checked={applyEnabled}
                disabled={!canEdit}
                onCheckedChange={(checked) => handleApplyToHierarchyChange(row.id, checked)}
                aria-label={`${applyLabel}: ${row.label}`}
              />
              <span className="truncate">{applyLabel}</span>
            </label>
          ) : null}
        </div>
      );
    },
    [applyDraft, applyHint, applyLabel, canEdit, handleApplyToHierarchyChange],
  );

  const renderCell = useCallback(
    ({ value, onChange, disabled: cellDisabled }: ConfigMatrixCellContext<EntityTypeSystemFieldMode>) => (
      <ModeSelectCell
        value={value}
        disabled={cellDisabled}
        onChange={onChange}
        modeLabels={modeLabels}
      />
    ),
    [modeLabels],
  );

  const isCellDisabled = useCallback(
    (row: ConfigMatrixRow) => row.meta?.locked === true,
    [],
  );

  const getRowClassName = useCallback(
    (row: ConfigMatrixRow) =>
      cn(
        row.meta?.hasChildren ? 'font-semibold' : undefined,
        row.meta?.locked ? 'opacity-80' : undefined,
      ),
    [],
  );

  return (
    <Modal
      isOpen={open}
      onClose={() => onOpenChange(false)}
      title={title}
      description={description}
      size="xl"
      enableMaximize
      defaultMaximized
      fillBodyHeight
      showCloseButton={false}
      hideCloseButton
    >
      <div className="flex min-h-0 flex-1 flex-col gap-3">
        {hasEntityTypeSource && !loading && !loadError ? (
          <div className="shrink-0 px-1 sm:px-0">
            <Input
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder={searchPlaceholder}
              className="h-10"
              aria-label={searchPlaceholder}
            />
          </div>
        ) : null}
        <div className="min-h-0 flex-1 overflow-auto p-1">
          {!hasEntityTypeSource ? (
            <p className="rounded-xl border border-dashed border-slate-200 px-4 py-6 text-center text-sm text-slate-500 dark:border-slate-700 dark:text-slate-400">
              {getT(TRANSLATION_KEYS.SCHEMA_ENTITY_TYPE_CONFIG_NO_GROUP, language, defaultLang) ||
                'Select an entity type group or target schema first.'}
            </p>
          ) : loading ? (
            <EntityTypeConfigMatrixSkeleton columnCount={columns.length || MATRIX_SKELETON_COL_COUNT} />
          ) : loadError ? (
            <p className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-200">
              {loadError}
            </p>
          ) : (
            <ConfigMatrix<EntityTypeSystemFieldMode>
              rows={matrixRows}
              columns={columns}
              rowHeaderLabel={rowHeader}
              rowHeaderClassName="min-w-[10.5rem] w-[13rem] max-w-[16rem] px-2"
              disabled={!canEdit}
              isCellDisabled={isCellDisabled}
              emptyMessage={
                getT(TRANSLATION_KEYS.SCHEMA_ENTITY_TYPE_CONFIG_EMPTY, language, defaultLang) ||
                'No entity types found for this source.'
              }
              getCellValue={getCellValue}
              onCellChange={handleCellChange}
              renderRowLabel={renderRowLabel}
              getRowClassName={getRowClassName}
              renderCell={renderCell}
            />
          )}
        </div>
        <div className="flex shrink-0 justify-end gap-3 border-t border-slate-200 px-4 pb-1 pt-3 dark:border-slate-700 sm:px-6 sm:pe-8">
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            {getT(TRANSLATION_KEYS.BUTTON_CANCEL, language, defaultLang) || 'Cancel'}
          </Button>
          {canEdit ? (
            <Button type="button" onClick={handleApply} disabled={loading || Boolean(loadError)}>
              {getT(TRANSLATION_KEYS.BUTTON_APPLY, language, defaultLang) || 'Apply'}
            </Button>
          ) : null}
        </div>
      </div>
    </Modal>
  );
}
