'use client';

import { useEffect, useMemo, useState } from 'react';
import type { FormSchema } from '@/gradian-ui/schema-manager/types/form-schema';
import type { BusinessRule } from '@/domains/business-rule-engine/types';
import type { FieldContentTypeDisplayState } from '@/gradian-ui/form-builder/utils/content-type-rule-renderer';
import { schemaHasRuleGatedContentTypes } from '@/gradian-ui/form-builder/utils/content-type-active-from-rules';
import { loadBusinessRulesMapForSchema } from '@/gradian-ui/form-builder/utils/content-type-business-rules-api';
import { resolveRecordContentTypeViewOverlays } from '@/gradian-ui/data-display/utils/resolve-record-content-type-view-overlays';
import { useUserRoleIds } from '@/gradian-ui/process-flow-admin/hooks/use-user-role-ids';
import { useUserStore } from '@/stores/user.store';
import { useEffectiveAclIdentity } from '@/gradian-ui/shared/hooks/use-effective-acl-identity';

export type RecordContentTypeViewOverlays = {
  fieldUi: Record<string, FieldContentTypeDisplayState> | undefined;
  sectionHidden: Record<string, boolean> | undefined;
  /** True when roles (and business rules when needed) are resolved enough to apply overlays. */
  ready: boolean;
  activeContentTypeIds: string[];
};

export type UseRecordContentTypeViewOverlaysParams = {
  schema: FormSchema | null | undefined;
  /** Record / form values used for business-rule evaluation. */
  values: Record<string, unknown> | null | undefined;
  /** When true, merge using the process-flow activity content type. */
  flowDrivenContentType?: boolean;
  activeContentTypeId?: string | null;
  /**
   * Optional ACL subject override. Defaults to effective ACL identity (view-as subject
   * when active). Pass only the subject id — never the logged-in actor during view-as.
   */
  viewerUserId?: string | null;
  enabled?: boolean;
};

/**
 * Resolves content-type field/section visibility overlays for record view and print.
 * Flow-driven: same merge as FormModal (`buildFlowActivityWithUsersAndBusinessRulesMergedPreview`).
 * Otherwise: role-matched profiles, falling back to the default content type.
 */
export function useRecordContentTypeViewOverlays(
  params: UseRecordContentTypeViewOverlaysParams,
): RecordContentTypeViewOverlays {
  const {
    schema,
    values,
    flowDrivenContentType = false,
    activeContentTypeId = null,
    viewerUserId: viewerUserIdOverride,
    enabled = true,
  } = params;

  const actorUserId = useUserStore((s) => s.user?.id);
  const { userId: effectiveAclUserId } = useEffectiveAclIdentity();
  /**
   * ACL subject only (view-as when active). Do **not** union the logged-in actor's
   * roles — otherwise admins viewing-as a planner still see commercial CT fields.
   */
  const viewerUserId =
    (typeof viewerUserIdOverride === 'string' && viewerUserIdOverride.trim()) ||
    effectiveAclUserId ||
    actorUserId ||
    null;

  const hasContentTypes = Boolean(schema && Array.isArray(schema.contentTypes) && schema.contentTypes.length > 0);
  const needsOverlays = Boolean(enabled && hasContentTypes && schema);
  const needsRoles = needsOverlays;
  const needsBusinessRules = Boolean(
    needsOverlays && schema && schemaHasRuleGatedContentTypes(schema),
  );

  const { roleIds, ready: rolesReady } = useUserRoleIds([viewerUserId], needsRoles);

  const [businessRulesById, setBusinessRulesById] = useState<Map<string, BusinessRule>>(
    () => new Map(),
  );
  const [businessRulesLoadState, setBusinessRulesLoadState] = useState<
    'idle' | 'loading' | 'ready' | 'skipped'
  >('idle');

  const schemaId = schema?.id;

  useEffect(() => {
    if (!needsBusinessRules || !schemaId) {
      setBusinessRulesById((prev) => (prev.size === 0 ? prev : new Map()));
      setBusinessRulesLoadState((prev) => (prev === 'skipped' ? prev : 'skipped'));
      return;
    }

    let cancelled = false;
    setBusinessRulesLoadState('loading');

    void loadBusinessRulesMapForSchema(schemaId)
      .then((m) => {
        if (cancelled) return;
        setBusinessRulesById(m);
        setBusinessRulesLoadState('ready');
      })
      .catch(() => {
        if (!cancelled) {
          setBusinessRulesById(new Map());
          setBusinessRulesLoadState('ready');
        }
      });

    return () => {
      cancelled = true;
    };
  }, [needsBusinessRules, schemaId]);

  const businessRulesReady =
    !needsBusinessRules ||
    businessRulesLoadState === 'ready' ||
    businessRulesLoadState === 'skipped';

  const ready = !needsOverlays || (rolesReady && businessRulesReady);

  const formValues = useMemo(() => {
    if (!values || typeof values !== 'object') return {} as Record<string, unknown>;
    return values as Record<string, unknown>;
  }, [values]);

  const resolved = useMemo(
    () =>
      resolveRecordContentTypeViewOverlays({
        schema,
        values: formValues,
        flowDrivenContentType,
        activeContentTypeId,
        viewerRoleIds: roleIds,
        rulesById: businessRulesById,
        ready,
        enabled: needsOverlays,
      }),
    [
      schema,
      formValues,
      flowDrivenContentType,
      activeContentTypeId,
      roleIds,
      businessRulesById,
      ready,
      needsOverlays,
    ],
  );

  return {
    fieldUi: resolved.fieldUi,
    sectionHidden: resolved.sectionHidden,
    ready,
    activeContentTypeIds: resolved.activeContentTypeIds,
  };
}
