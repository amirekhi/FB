'use client';

import { useCallback, useMemo, useRef, useState, type ReactNode } from 'react';
import { TableWrapper, TableConfig, TableColumn } from '@/gradian-ui/data-display/table';
import { Badge } from '@/components/ui/badge';
import { Database, Circle, Hash, FileText, Clock } from 'lucide-react';
import { FormSchema } from '../types';
import { IconRenderer } from '@/gradian-ui/shared/utils/icon-renderer';
import { DEFAULT_LIMIT } from '@/gradian-ui/shared/utils/pagination-utils';
import { getDefaultLanguage, getT } from '@/gradian-ui/shared/utils/translation-utils';
import { useLanguageStore } from '@/stores/language.store';
import { TRANSLATION_KEYS } from '@/gradian-ui/shared/translations';
import { highlightText } from '../utils/schema-utils';
import { BadgeViewer } from '@/gradian-ui/form-builder/form-elements/utils/badge-viewer';
import type { FormField } from '../types/form-schema';
import { SchemaRowActionsMenu } from './SchemaRowActionsMenu';
import { isPublishedForAllTenants } from '@/gradian-ui/schema-manager/utils/published-for-tenants.util';
import { isSystemTypeSchema } from '@/gradian-ui/schema-manager/utils/schema-type.util';
import { CopyContent } from '@/gradian-ui/form-builder/form-elements/components/CopyContent';
import { Switch } from '@/gradian-ui/form-builder/form-elements/components/Switch';

const SCHEMA_TENANTS_FIELD: FormField = {
  id: 'relatedTenants',
  name: 'relatedTenants',
  label: 'Tenants',
  sectionId: '',
  component: 'picker',
  targetSchema: 'tenants',
  role: 'badge',
};

const SCHEMA_PUBLISHED_TENANTS_FIELD: FormField = {
  id: 'publishedForTenants',
  name: 'publishedForTenants',
  label: 'Published for Tenants',
  sectionId: '',
  component: 'picker',
  targetSchema: 'tenants',
  role: 'badge',
};

const ALL_TENANTS_BADGE = [{ id: 'all-tenants', label: 'All tenants', color: 'success' }];
const DRAFT_TENANTS_BADGE = [{ id: 'draft-tenants', label: 'Draft', color: 'warning' }];

function resolveSchemaTenantLabel(t: unknown): string {
  if (typeof t === 'string') return t;
  if (!t || typeof t !== 'object') return '';
  const item = t as Record<string, unknown>;
  return String(
    item.label ??
      item.displayName ??
      item.name ??
      item.tenantName ??
      item.companyName ??
      item.code ??
      item.id ??
      '',
  );
}

function normalizeSchemaTenantsForBadges(tenants: unknown[]): Array<{ id: string; label: string }> {
  return tenants.map((t, idx) => {
    if (typeof t === 'string') {
      return { id: t, label: t };
    }
    const item = (t && typeof t === 'object' ? t : {}) as Record<string, unknown>;
    const id = item.id != null ? String(item.id) : `tenant-${idx}`;
    const label = resolveSchemaTenantLabel(t) || id;
    return { id, label };
  });
}

interface SchemaTableViewProps {
  schemas: FormSchema[];
  onEdit: (schema: FormSchema) => void;
  onView: (schema: FormSchema) => void;
  onDelete: (schema: FormSchema) => void;
  canEdit?: boolean;
  canDeactivate?: boolean;
  isLoading?: boolean;
  /**
   * When true, show statistics (partition/index/records) instead of description
   * when statistics are available on the schema.
   */
  showStatistics?: boolean;
  searchQuery?: string;
  /** Persist `showInNavigation` for one schema. The table patches the catalog immediately. */
  onShowInNavigationChange?: (schema: FormSchema, showInNavigation: boolean) => Promise<void> | void;
}

export function SchemaTableView({
  schemas,
  onEdit,
  onView,
  onDelete,
  canEdit = true,
  canDeactivate = true,
  isLoading = false,
  showStatistics = false,
  searchQuery,
  onShowInNavigationChange,
}: SchemaTableViewProps) {
  const language = useLanguageStore((s) => s.language);
  const defaultLang = getDefaultLanguage();
  const showInNavigationLabel = getT(
    TRANSLATION_KEYS.SCHEMA_LABEL_SHOW_IN_NAVIGATION,
    language ?? undefined,
    defaultLang,
  );
  const pendingNavigationIdsRef = useRef(new Set<string>());
  const [pendingNavigationIds, setPendingNavigationIds] = useState<ReadonlySet<string>>(() => new Set());

  const handleShowInNavigationChange = useCallback(
    async (row: FormSchema, checked: boolean) => {
      const schemaId = row.id?.trim();
      if (!schemaId || !onShowInNavigationChange || pendingNavigationIdsRef.current.has(schemaId)) {
        return;
      }
      if ((row.showInNavigation === true) === checked) return;
      pendingNavigationIdsRef.current.add(schemaId);
      setPendingNavigationIds(new Set(pendingNavigationIdsRef.current));
      try {
        await onShowInNavigationChange(row, checked);
      } finally {
        pendingNavigationIdsRef.current.delete(schemaId);
        setPendingNavigationIds(new Set(pendingNavigationIdsRef.current));
      }
    },
    [onShowInNavigationChange],
  );

  const tableColumns = useMemo<TableColumn<FormSchema>[]>(() => [
    {
      id: 'actions',
      label: getT(TRANSLATION_KEYS.LABEL_ACTIONS, 'en', 'en'),
      accessor: 'id',
      sortable: false,
      align: 'center',
      width: 140,
      render: (_value: any, row: FormSchema) => (
        <SchemaRowActionsMenu
          schema={row}
          canEdit={canEdit}
          canDeactivate={canDeactivate}
          onView={onView}
          onEdit={onEdit}
          onDelete={onDelete}
        />
      ),
    },
    {
      id: 'icon',
      label: '',
      accessor: 'icon',
      sortable: false,
      align: 'center',
      width: 50,
      render: (_value: any, row: FormSchema) => {
        if (!row.icon) return null;
        return (
          <IconRenderer 
            iconName={row.icon} 
            className={`h-5 w-5 ${row.inactive ? 'text-slate-400' : 'text-violet-600 dark:text-violet-300'}`} 
          />
        );
      },
    },
    {
      id: 'plural_name',
      label: 'Name',
      accessor: 'plural_name',
      sortable: true,
      align: 'left',
      minWidth: 200,
      allowWrap: true,
      render: (_value: any, row: FormSchema) => {
        const schemaId = row.id?.trim() ?? '';
        return (
          <div className="flex min-w-0 flex-col items-start gap-1">
            <div className="flex items-center gap-2">
              <span className={`font-medium ${row.inactive ? 'text-slate-500 dark:text-slate-400' : 'text-slate-900 dark:text-slate-100'}`}>
                {highlightText(row.plural_name ?? '', searchQuery)}
              </span>
              {row.inactive && (
                <Badge variant="secondary" className="text-[10px] px-1.5 py-0 bg-slate-300 text-slate-600">
                  Inactive
                </Badge>
              )}
            </div>
            {schemaId ? (
              <Badge
                variant={row.inactive ? 'muted' : 'outline'}
                dir="ltr"
                className="max-w-full gap-0.5 py-0 pe-0.5 ps-1.5 font-mono text-[11px] font-normal"
              >
                <span className="min-w-0 truncate" dir="ltr" title={schemaId}>
                  {highlightText(schemaId, searchQuery)}
                </span>
                <CopyContent
                  content={schemaId}
                  variant="minimal"
                  className="h-4 w-4 min-h-4 min-w-4"
                  iconClassName="h-3 w-3"
                />
              </Badge>
            ) : null}
          </div>
        );
      },
    },
    {
      id: 'showInNavigation',
      label: showInNavigationLabel,
      accessor: 'showInNavigation',
      sortable: true,
      align: 'center',
      width: 168,
      render: (_value: any, row: FormSchema) => {
        const schemaId = row.id?.trim() ?? '';
        const pending = schemaId ? pendingNavigationIds.has(schemaId) : false;
        return (
          <div
            className="flex justify-center"
            onClick={(event) => event.stopPropagation()}
            onMouseDown={(event) => event.stopPropagation()}
          >
            <Switch
              compact
              config={{ name: `show-in-navigation-${schemaId || 'unknown'}` }}
              checked={row.showInNavigation === true}
              disabled={!canEdit || !onShowInNavigationChange || pending}
              onChange={(checked: boolean) => {
                void handleShowInNavigationChange(row, checked);
              }}
              aria-label={showInNavigationLabel}
            />
          </div>
        );
      },
    },
    {
      id: 'relatedTenants',
      label: 'Tenants',
      accessor: 'relatedTenants',
      sortable: true,
      align: 'left',
      minWidth: 280,
      allowWrap: true,
      render: (_value: any, row: FormSchema) => {
        const inactiveClass = row.inactive ? 'opacity-60' : undefined;

        let relatedContent: ReactNode;
        if (row.applyToAllTenants) {
          relatedContent = (
            <BadgeViewer
              field={SCHEMA_TENANTS_FIELD}
              value={ALL_TENANTS_BADGE}
              maxBadges={0}
              badgeVariant="outline"
              animate={false}
              className={inactiveClass}
            />
          );
        } else {
          const relatedTenants = row.relatedTenants || [];
          relatedContent = relatedTenants.length ? (
            <BadgeViewer
              field={SCHEMA_TENANTS_FIELD}
              value={normalizeSchemaTenantsForBadges(relatedTenants)}
              maxBadges={0}
              badgeVariant="outline"
              animate={false}
              className={inactiveClass}
            />
          ) : (
            <span className="text-xs text-slate-400 dark:text-slate-500">Not set</span>
          );
        }

        let publishedContent: ReactNode;
        if (isSystemTypeSchema(row) || isPublishedForAllTenants(row)) {
          publishedContent = (
            <BadgeViewer
              field={SCHEMA_PUBLISHED_TENANTS_FIELD}
              value={ALL_TENANTS_BADGE}
              maxBadges={0}
              badgeVariant="outline"
              animate={false}
              className={inactiveClass}
            />
          );
        } else {
          const publishedTenants = Array.isArray(row.publishedForTenants)
            ? row.publishedForTenants
            : [];
          publishedContent = publishedTenants.length ? (
            <BadgeViewer
              field={SCHEMA_PUBLISHED_TENANTS_FIELD}
              value={normalizeSchemaTenantsForBadges(publishedTenants)}
              maxBadges={0}
              badgeVariant="outline"
              animate={false}
              className={inactiveClass}
            />
          ) : (
            <BadgeViewer
              field={SCHEMA_PUBLISHED_TENANTS_FIELD}
              value={DRAFT_TENANTS_BADGE}
              maxBadges={0}
              badgeVariant="outline"
              animate={false}
              className={inactiveClass}
            />
          );
        }

        return (
          <div className="flex items-center gap-2 flex-wrap">
            <div className="min-w-0" title="Related tenants">
              {relatedContent}
            </div>
            <span
              className="h-4 w-px shrink-0 self-center bg-slate-300 dark:bg-slate-600"
              role="separator"
              aria-orientation="vertical"
              aria-label="Related and published tenants separator"
            />
            <div className="min-w-0" title="Published for tenants">
              {publishedContent}
            </div>
          </div>
        );
      },
    },
    {
      id: 'syncStrategy',
      label: 'Sync Strategy',
      accessor: 'syncStrategy',
      sortable: true,
      align: 'left',
      minWidth: 140,
      render: (_value: any, row: FormSchema) => {
        const strategy = row.syncStrategy || 'schema-only';
        const isSchemaOnly = strategy === 'schema-only';

        return (
          <div className="flex items-center gap-1.5 text-xs">
            <Database className={`h-3.5 w-3.5 ${isSchemaOnly ? 'text-blue-500' : 'text-purple-500'}`} />
            <span className={row.inactive ? 'text-slate-400 dark:text-slate-500' : 'text-slate-700 dark:text-slate-300'}>
              {isSchemaOnly ? 'Schema only' : 'Schema & data'}
            </span>
          </div>
        );
      },
    },
    {
      id: 'description',
      label: 'Description',
      accessor: (row: FormSchema) => {
        // For sorting: use records count if statistics are available, otherwise use description
        if (row.statistics?.records !== undefined) {
          return row.statistics.records;
        }
        return row.description || '';
      },
      sortable: true,
      align: 'left',
      minWidth: 200,
      render: (_value: any, row: FormSchema) => {
        // Show statistics if enabled and available, otherwise show description
        if (showStatistics && row.statistics) {
          const stats = row.statistics as { hasPartition?: boolean; isIndexed?: boolean; records?: number; size?: number; maxUpdatedAt?: string | null };
          
          // Format maxUpdatedAt for display with friendly relative time
          const formatDate = (dateString: string | null | undefined): string => {
            if (!dateString) return 'N/A';
            try {
              const date = new Date(dateString);
              if (isNaN(date.getTime())) return 'N/A';
              
              const now = new Date();
              const diffMs = now.getTime() - date.getTime();
              
              // Handle future dates - show absolute date
              if (diffMs < 0) {
                return date.toLocaleDateString('en-US', {
                  month: 'short',
                  day: 'numeric',
                  year: 'numeric',
                });
              }
              
              const diffSeconds = Math.floor(diffMs / 1000);
              const diffMinutes = Math.floor(diffSeconds / 60);
              const diffHours = Math.floor(diffMinutes / 60);
              const diffDays = Math.floor(diffHours / 24);
              const diffWeeks = Math.floor(diffDays / 7);
              
              // Calculate months more accurately
              const yearsDiff = now.getFullYear() - date.getFullYear();
              const monthsDiff = now.getMonth() - date.getMonth();
              const daysDiff = now.getDate() - date.getDate();
              let totalMonths = yearsDiff * 12 + monthsDiff;
              // Adjust if the day hasn't passed yet this month
              if (daysDiff < 0) {
                totalMonths -= 1;
              }
              
              // Calculate years
              const diffYears = Math.floor(totalMonths / 12);
              
              // Show relative time - ensure consistent friendly format
              if (diffSeconds < 60) {
                return 'Just now';
              } else if (diffMinutes < 60) {
                return `${diffMinutes} ${diffMinutes === 1 ? 'minute' : 'minutes'} ago`;
              } else if (diffHours < 24) {
                return `${diffHours} ${diffHours === 1 ? 'hour' : 'hours'} ago`;
              } else if (diffDays < 7) {
                return `${diffDays} ${diffDays === 1 ? 'day' : 'days'} ago`;
              } else if (diffWeeks < 4) {
                return `${diffWeeks} ${diffWeeks === 1 ? 'week' : 'weeks'} ago`;
              } else if (totalMonths > 0 && totalMonths < 12) {
                return `${totalMonths} ${totalMonths === 1 ? 'month' : 'months'} ago`;
              } else if (diffYears > 0 && diffYears < 2) {
                return `${diffYears} ${diffYears === 1 ? 'year' : 'years'} ago`;
              } else if (diffYears >= 2) {
                // Only show absolute date for dates 2+ years old
                return date.toLocaleDateString('en-US', {
                  month: 'short',
                  day: 'numeric',
                  year: 'numeric',
                });
              } else {
                // Fallback: if totalMonths is 0 or negative but we have days, show days/weeks
                if (diffDays >= 7) {
                  return `${diffWeeks} ${diffWeeks === 1 ? 'week' : 'weeks'} ago`;
                } else if (diffDays > 0) {
                  return `${diffDays} ${diffDays === 1 ? 'day' : 'days'} ago`;
                } else {
                  // Last resort: show absolute date
                  return date.toLocaleDateString('en-US', {
                    month: 'short',
                    day: 'numeric',
                    year: 'numeric',
                  });
                }
              }
            } catch {
              return 'N/A';
            }
          };
          
          // Format full date for tooltip
          const formatFullDate = (dateString: string | null | undefined): string => {
            if (!dateString) return 'N/A';
            try {
              const date = new Date(dateString);
              if (isNaN(date.getTime())) return 'N/A';
              // Format as: "MMM DD, YYYY at HH:MM AM/PM" (e.g., "Jan 15, 2024 at 2:30 PM")
              return date.toLocaleDateString('en-US', {
                month: 'short',
                day: 'numeric',
                year: 'numeric',
                hour: 'numeric',
                minute: '2-digit',
                hour12: true,
              });
            } catch {
              return 'N/A';
            }
          };
          
          return (
            <div className="flex items-center gap-3 flex-wrap">
              {/* Records count - First for sorting */}
              <div className="flex items-center gap-1.5" title={`${stats.records || 0} records`}>
                <FileText className="h-3.5 w-3.5 text-slate-500 dark:text-slate-400" />
                <span className="text-xs text-slate-600 dark:text-slate-400">{stats.records ?? 0}</span>
              </div>
              {/* Size in MB */}
              {stats.size !== undefined && (
                <div className="flex items-center gap-1.5" title={`${stats.size} MB`}>
                  <Database className="h-3.5 w-3.5 text-slate-500 dark:text-slate-400" />
                  <span className="text-xs text-slate-600 dark:text-slate-400">{stats.size.toFixed(2)} MB</span>
                </div>
              )}
              {/* Partition indicator */}
              <div className="flex items-center gap-1.5" title={stats.hasPartition ? 'Has Partition' : 'No Partition'}>
                <Circle 
                  className={`h-3 w-3 ${stats.hasPartition ? 'fill-emerald-500 text-emerald-500' : 'fill-slate-200 text-slate-200 dark:fill-slate-700 dark:text-slate-700'}`} 
                />
                <span className="text-xs text-slate-600 dark:text-slate-400">Partition</span>
              </div>
              {/* Index indicator */}
              <div className="flex items-center gap-1.5" title={stats.isIndexed ? 'Indexed' : 'Not Indexed'}>
                <Hash 
                  className={`h-3.5 w-3.5 ${stats.isIndexed ? 'text-blue-500' : 'text-slate-300 dark:text-slate-600'}`} 
                />
                <Circle 
                  className={`h-3 w-3 ${stats.isIndexed ? 'fill-blue-500 text-blue-500' : 'fill-slate-200 text-slate-200 dark:fill-slate-700 dark:text-slate-700'}`} 
                />
              </div>
            </div>
          );
        }
        return (
          <span className={`text-sm line-clamp-2 ${row.inactive ? 'text-slate-400 dark:text-slate-500' : 'text-slate-600 dark:text-slate-400'}`}>
            {highlightText(row.description || '-', searchQuery)}
          </span>
        );
      },
    },
    {
      id: 'maxUpdatedAt',
      label: 'Last Updated',
      accessor: (row: FormSchema) => {
        // For sorting: use timestamp if maxUpdatedAt is available
        const maxUpdatedAt = row.statistics?.maxUpdatedAt;
        if (maxUpdatedAt) {
          const date = new Date(maxUpdatedAt);
          return isNaN(date.getTime()) ? 0 : date.getTime();
        }
        return 0; // Put items without maxUpdatedAt at the end
      },
      sortable: true,
      align: 'left',
      minWidth: 140,
      render: (_value: any, row: FormSchema) => {
        const maxUpdatedAt = row.statistics?.maxUpdatedAt;
        
        // Format maxUpdatedAt for display with friendly relative time
        const formatDate = (dateString: string | null | undefined): string => {
          if (!dateString) return 'N/A';
          try {
            const date = new Date(dateString);
            if (isNaN(date.getTime())) return 'N/A';
            
            const now = new Date();
            const diffMs = now.getTime() - date.getTime();
            
            // Handle future dates - show as "in X time" format
            // Also handle cases where date is very close to now (within 5 minutes) due to clock skew
            if (diffMs < 0) {
              const absDiffMs = Math.abs(diffMs);
              const absDiffSeconds = Math.floor(absDiffMs / 1000);
              const absDiffMinutes = Math.floor(absDiffSeconds / 60);
              const absDiffHours = Math.floor(absDiffMinutes / 60);
              const absDiffDays = Math.floor(absDiffHours / 24);
              
              // If date is very close to now (within 5 minutes), treat as "just now" to handle clock skew
              if (absDiffMinutes < 5) {
                return 'Just now';
              }
              
              // For very recent future dates (same day), show hours/minutes instead of "in 0 days"
              if (absDiffDays === 0) {
                if (absDiffHours > 0) {
                  return `in ${absDiffHours} ${absDiffHours === 1 ? 'hour' : 'hours'}`;
                } else if (absDiffMinutes > 0) {
                  return `in ${absDiffMinutes} ${absDiffMinutes === 1 ? 'minute' : 'minutes'}`;
                } else {
                  return 'Just now';
                }
              } else if (absDiffDays < 7) {
                return `in ${absDiffDays} ${absDiffDays === 1 ? 'day' : 'days'}`;
              } else {
                // For future dates more than a week away, show absolute date
                return date.toLocaleDateString('en-US', {
                  month: 'short',
                  day: 'numeric',
                  year: 'numeric',
                });
              }
            }
            
            const diffSeconds = Math.floor(diffMs / 1000);
            const diffMinutes = Math.floor(diffSeconds / 60);
            const diffHours = Math.floor(diffMinutes / 60);
            const diffDays = Math.floor(diffHours / 24);
            const diffWeeks = Math.floor(diffDays / 7);
            
            // Calculate months more accurately
            const yearsDiff = now.getFullYear() - date.getFullYear();
            const monthsDiff = now.getMonth() - date.getMonth();
            const daysDiff = now.getDate() - date.getDate();
            let totalMonths = yearsDiff * 12 + monthsDiff;
            // Adjust if the day hasn't passed yet this month
            if (daysDiff < 0) {
              totalMonths -= 1;
            }
            
            // Calculate years
            const diffYears = Math.floor(totalMonths / 12);
            
            // Show relative time - always use friendly format for past dates
            if (diffSeconds < 60) {
              return 'Just now';
            } else if (diffMinutes < 60) {
              return `${diffMinutes} ${diffMinutes === 1 ? 'minute' : 'minutes'} ago`;
            } else if (diffHours < 24) {
              return `${diffHours} ${diffHours === 1 ? 'hour' : 'hours'} ago`;
            } else if (diffDays < 7) {
              return `${diffDays} ${diffDays === 1 ? 'day' : 'days'} ago`;
            } else if (diffWeeks < 4) {
              return `${diffWeeks} ${diffWeeks === 1 ? 'week' : 'weeks'} ago`;
            } else if (totalMonths > 0 && totalMonths < 12) {
              return `${totalMonths} ${totalMonths === 1 ? 'month' : 'months'} ago`;
            } else if (diffYears > 0 && diffYears < 2) {
              return `${diffYears} ${diffYears === 1 ? 'year' : 'years'} ago`;
            } else if (diffYears >= 2) {
              // Only show absolute date for dates 2+ years old
              return date.toLocaleDateString('en-US', {
                month: 'short',
                day: 'numeric',
                year: 'numeric',
              });
            } else {
              // Fallback: if totalMonths is 0 or negative but we have days, show days/weeks
              if (diffDays >= 7) {
                return `${diffWeeks} ${diffWeeks === 1 ? 'week' : 'weeks'} ago`;
              } else if (diffDays > 0) {
                return `${diffDays} ${diffDays === 1 ? 'day' : 'days'} ago`;
              } else {
                // Last resort: show absolute date
                return date.toLocaleDateString('en-US', {
                  month: 'short',
                  day: 'numeric',
                  year: 'numeric',
                });
              }
            }
          } catch {
            return 'N/A';
          }
        };
        
        // Format full date for tooltip
        const formatFullDate = (dateString: string | null | undefined): string => {
          if (!dateString) return 'N/A';
          try {
            const date = new Date(dateString);
            if (isNaN(date.getTime())) return 'N/A';
            // Format as: "MMM DD, YYYY at HH:MM AM/PM" (e.g., "Jan 15, 2024 at 2:30 PM")
            return date.toLocaleDateString('en-US', {
              month: 'short',
              day: 'numeric',
              year: 'numeric',
              hour: 'numeric',
              minute: '2-digit',
              hour12: true,
            });
          } catch {
            return 'N/A';
          }
        };
        
        if (maxUpdatedAt !== undefined && maxUpdatedAt !== null) {
          return (
            <div className="flex items-center gap-1.5" title={formatFullDate(maxUpdatedAt)}>
              <Clock className="h-3.5 w-3.5 text-slate-500 dark:text-slate-400" />
              <span className={`text-xs ${row.inactive ? 'text-slate-400 dark:text-slate-500' : 'text-slate-600 dark:text-slate-400'}`}>
                {formatDate(maxUpdatedAt)}
              </span>
            </div>
          );
        }
        
        return (
          <span className="text-xs text-slate-400 dark:text-slate-500">
            N/A
            </span>
        );
      },
    },
  ], [
    onEdit,
    onView,
    onDelete,
    canEdit,
    canDeactivate,
    showStatistics,
    searchQuery,
    showInNavigationLabel,
    onShowInNavigationChange,
    pendingNavigationIds,
    handleShowInNavigationChange,
  ]);

  const tableConfig: TableConfig<FormSchema> = useMemo(
    () => ({
      id: 'schemas-table',
      columns: tableColumns,
      data: schemas,
      pagination: {
        enabled: schemas.length > 10,
        pageSize: DEFAULT_LIMIT,
        showPageSizeSelector: true,
        pageSizeOptions: [5, 10, 25, 50],
        alwaysShow: false,
      },
      sorting: {
        enabled: true,
        ...(showStatistics && {
          defaultSort: {
            columnId: 'maxUpdatedAt',
            direction: 'desc',
          },
        }),
      },
      filtering: {
        enabled: false,
      },
      selection: {
        enabled: false,
      },
      emptyState: {
        message: 'No schemas found',
      },
      loading: isLoading,
      striped: true,
      hoverable: true,
      bordered: true,
    }),
    [schemas, tableColumns, isLoading, showStatistics]
  );

  return (
    <div className="w-full">
      <TableWrapper
        tableConfig={tableConfig}
        columns={tableColumns}
        data={schemas}
        showCards={false}
        disableAnimation={false}
        index={0}
        isLoading={isLoading}
      />
    </div>
  );
}

