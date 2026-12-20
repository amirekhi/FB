'use client';

import React from 'react';
import type { FormSchema } from '@/gradian-ui/schema-manager/types/form-schema';
import type { BadgeOption } from '@/gradian-ui/form-builder/form-elements/utils/badge-utils';
import {
  fetchParameterGroupBadgeOptions,
  fetchTargetSchemaBadgeOptions,
} from '@/gradian-ui/mega-calendar/utils/fetch-parameter-group-options';
import { useLanguageStore } from '@/stores/language.store';
import { getDefaultLanguage } from '@/gradian-ui/shared/utils/translation-utils';

function resolveGroupId(
  schema: FormSchema | null | undefined,
  key: 'entityTypeGroup' | 'entityCategoryGroup',
): string {
  const groupIdKey =
    key === 'entityCategoryGroup' ? 'entityCategoryGroupId' : 'entityTypeGroupId';
  const fromId = String(
    (schema as Record<string, unknown> | null | undefined)?.[groupIdKey] ?? '',
  ).trim();
  if (fromId) return fromId;
  const group = (schema as Record<string, unknown> | null | undefined)?.[key];
  if (Array.isArray(group) && group.length > 0) {
    return String((group[0] as { id?: string })?.id ?? '').trim();
  }
  return '';
}

function resolveTargetSchemaId(
  schema: FormSchema | null | undefined,
  key: 'entityTypeTargetSchema' | 'entityCategoryTargetSchema',
): string {
  const target = (schema as Record<string, unknown> | null | undefined)?.[key];
  if (Array.isArray(target) && target.length > 0) {
    return String((target[0] as { id?: string })?.id ?? '').trim();
  }
  return '';
}

async function loadSystemGroupBadgeOptions(
  groupId: string,
  targetSchemaId: string,
  language: string,
): Promise<BadgeOption[]> {
  if (groupId) {
    return fetchParameterGroupBadgeOptions(groupId, language);
  }
  if (targetSchemaId) {
    return fetchTargetSchemaBadgeOptions(targetSchemaId, language);
  }
  return [];
}

/**
 * Loads options for entityType / entityCategory system badges.
 * Prefers parameter-group items; falls back to target-schema picker rows
 * so id-only stored values resolve to label/icon/color in card, list, and hierarchy.
 */
export function useSystemGroupBadgeOptions(schema: FormSchema | null | undefined) {
  const language = useLanguageStore((s) => s.language) || getDefaultLanguage();
  const entityTypeGroupId = React.useMemo(
    () => resolveGroupId(schema, 'entityTypeGroup'),
    [schema],
  );
  const entityCategoryGroupId = React.useMemo(
    () => resolveGroupId(schema, 'entityCategoryGroup'),
    [schema],
  );
  const entityTypeTargetSchemaId = React.useMemo(
    () => resolveTargetSchemaId(schema, 'entityTypeTargetSchema'),
    [schema],
  );
  const entityCategoryTargetSchemaId = React.useMemo(
    () => resolveTargetSchemaId(schema, 'entityCategoryTargetSchema'),
    [schema],
  );

  const [entityTypeOptions, setEntityTypeOptions] = React.useState<BadgeOption[]>([]);
  const [entityCategoryOptions, setEntityCategoryOptions] = React.useState<BadgeOption[]>([]);

  React.useEffect(() => {
    let mounted = true;
    if (!entityTypeGroupId && !entityTypeTargetSchemaId) {
      setEntityTypeOptions([]);
      return () => {
        mounted = false;
      };
    }
    loadSystemGroupBadgeOptions(entityTypeGroupId, entityTypeTargetSchemaId, language)
      .then((options) => {
        if (mounted) setEntityTypeOptions(options);
      })
      .catch(() => {
        if (mounted) setEntityTypeOptions([]);
      });
    return () => {
      mounted = false;
    };
  }, [entityTypeGroupId, entityTypeTargetSchemaId, language]);

  React.useEffect(() => {
    let mounted = true;
    if (!entityCategoryGroupId && !entityCategoryTargetSchemaId) {
      setEntityCategoryOptions([]);
      return () => {
        mounted = false;
      };
    }
    loadSystemGroupBadgeOptions(entityCategoryGroupId, entityCategoryTargetSchemaId, language)
      .then((options) => {
        if (mounted) setEntityCategoryOptions(options);
      })
      .catch(() => {
        if (mounted) setEntityCategoryOptions([]);
      });
    return () => {
      mounted = false;
    };
  }, [entityCategoryGroupId, entityCategoryTargetSchemaId, language]);

  return { entityTypeOptions, entityCategoryOptions };
}
