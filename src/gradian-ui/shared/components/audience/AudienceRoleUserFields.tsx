'use client';

import React, { useCallback, useMemo, useState } from 'react';
import { Loader2, UserRoundSearch } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { PickerInput } from '@/gradian-ui/form-builder/form-elements/components/PickerInput';
import {
  normalizeOptionArray,
  type NormalizedOption,
} from '@/gradian-ui/form-builder/form-elements/utils/option-normalizer';
import { extractItemsFromPayload } from '@/gradian-ui/shared/utils/column-mapper';
import { apiRequest } from '@/gradian-ui/shared/utils/api';
import { cn } from '@/gradian-ui/shared/utils';
import { useSchemaAudienceRoleIds } from '@/gradian-ui/shared/hooks/use-schema-audience-role-ids';
import {
  buildHasMemberUsersSourceUrl,
  HAS_MEMBER_USERS_COLUMN_MAP,
  USER_ROLES_SCHEMA_ID,
  USERS_SCHEMA_ID,
} from '@/gradian-ui/process-flow-admin/utils/process-flow-picker-schema.util';
import { resolveDisplayLabel, getDefaultLanguage } from '@/gradian-ui/shared/utils/translation-utils';
import { useLanguageStore } from '@/stores/language.store';

export type AudienceRoleUserFieldsProps = {
  schemaId: string;
  enabled?: boolean;
  usersValue: unknown;
  onUsersChange: (users: NormalizedOption[]) => void;
  usersLabel: string;
  usersPlaceholder?: string;
  rolesLabel: string;
  rolesPlaceholder?: string;
  fetchUsersLabel: string;
  fetchingUsersLabel?: string;
  disabled?: boolean;
  /** When true, users picker is required. */
  usersRequired?: boolean;
  className?: string;
};

function optionId(raw: unknown): string {
  if (raw == null) return '';
  if (typeof raw === 'string' || typeof raw === 'number') return String(raw).trim();
  if (typeof raw === 'object' && 'id' in (raw as object)) {
    return String((raw as { id?: unknown }).id ?? '').trim();
  }
  return '';
}

function mergeUserOptions(
  current: NormalizedOption[],
  incoming: NormalizedOption[],
): NormalizedOption[] {
  const seen = new Set(current.map((o) => o.id).filter(Boolean));
  const next = [...current];
  for (const opt of incoming) {
    if (!opt.id || seen.has(opt.id)) continue;
    seen.add(opt.id);
    next.push(opt);
  }
  return next;
}

export function AudienceRoleUserFields({
  schemaId,
  enabled = true,
  usersValue,
  onUsersChange,
  usersLabel,
  usersPlaceholder,
  rolesLabel,
  rolesPlaceholder,
  fetchUsersLabel,
  fetchingUsersLabel,
  disabled = false,
  usersRequired = false,
  className,
}: AudienceRoleUserFieldsProps) {
  const language = useLanguageStore((s) => s.language);
  const defaultLang = getDefaultLanguage();
  const { audienceRoleIds, loading: rolesLoading } = useSchemaAudienceRoleIds(schemaId, enabled);

  const [selectedRoles, setSelectedRoles] = useState<NormalizedOption[]>([]);
  const [fetching, setFetching] = useState(false);
  const [fetchError, setFetchError] = useState<string | null>(null);

  const showRolePicker = audienceRoleIds.length > 0;

  const rolesConfig = useMemo(
    () => ({
      name: 'audience-roles',
      label: rolesLabel,
      placeholder: rolesPlaceholder,
      targetSchema: USER_ROLES_SCHEMA_ID,
      allowMultiselect: true,
      metadata: { allowMultiselect: true },
      showAddButton: false,
      canViewList: false,
      required: false,
      includeIds: audienceRoleIds,
    }),
    [rolesLabel, rolesPlaceholder, audienceRoleIds],
  );

  const usersConfig = useMemo(
    () => ({
      name: 'audience-users',
      label: usersLabel,
      placeholder: usersPlaceholder,
      targetSchema: USERS_SCHEMA_ID,
      role: 'person',
      allowMultiselect: true,
      metadata: { allowMultiselect: true },
      showAddButton: false,
      canViewList: false,
      required: usersRequired,
    }),
    [usersLabel, usersPlaceholder, usersRequired],
  );

  const handleFetchUsers = useCallback(async () => {
    const roleIds = selectedRoles.map((r) => r.id).filter(Boolean);
    if (roleIds.length === 0) return;

    setFetching(true);
    setFetchError(null);
    try {
      const url = buildHasMemberUsersSourceUrl(roleIds);
      if (!url) return;
      const res = await apiRequest<unknown>(url, {
        callerName: 'AudienceRoleUserFields.fetchUsers',
      });
      if (!res?.success) {
        setFetchError(typeof res?.error === 'string' ? res.error : 'Failed to fetch users');
        return;
      }
      const rows = extractItemsFromPayload(res, HAS_MEMBER_USERS_COLUMN_MAP) as Record<
        string,
        unknown
      >[];
      const fetched: NormalizedOption[] = [];
      for (const row of rows) {
        const id = optionId(row.id ?? row.userId);
        if (!id) continue;
        const label =
          resolveDisplayLabel(row.label ?? row.name ?? row.username, language, defaultLang) ||
          String(row.username ?? row.name ?? id);
        fetched.push({ id, label });
      }
      const current = normalizeOptionArray(usersValue);
      onUsersChange(mergeUserOptions(current, fetched));
    } catch (err) {
      setFetchError(err instanceof Error ? err.message : 'Failed to fetch users');
    } finally {
      setFetching(false);
    }
  }, [selectedRoles, usersValue, onUsersChange, language, defaultLang]);

  const busy = disabled || rolesLoading || fetching;

  return (
    <div className={cn('space-y-3', className)}>
      {showRolePicker ? (
        <div className="space-y-2">
          <PickerInput
            config={rolesConfig}
            value={selectedRoles}
            onChange={(value) => setSelectedRoles(normalizeOptionArray(value))}
            disabled={busy}
          />
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              size="sm"
              variant="outline"
              className="gap-1.5"
              disabled={busy || selectedRoles.length === 0}
              onClick={() => void handleFetchUsers()}
            >
              {fetching ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden />
              ) : (
                <UserRoundSearch className="h-3.5 w-3.5" aria-hidden />
              )}
              {fetching ? (fetchingUsersLabel ?? fetchUsersLabel) : fetchUsersLabel}
            </Button>
          </div>
          {fetchError ? (
            <p className="text-xs text-red-600 dark:text-red-400" role="alert">
              {fetchError}
            </p>
          ) : null}
        </div>
      ) : null}

      <PickerInput
        config={usersConfig}
        value={usersValue}
        onChange={(value) => onUsersChange(normalizeOptionArray(value))}
        disabled={busy}
      />
    </div>
  );
}

AudienceRoleUserFields.displayName = 'AudienceRoleUserFields';
