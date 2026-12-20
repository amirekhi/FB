'use client';

import React, { useCallback, useEffect, useState } from 'react';
import dynamic from 'next/dynamic';
import { useRouter } from 'next/navigation';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Spinner } from '@/components/ui/spinner';
import { Button } from '@/components/ui/button';
import { getSchemaWithClientCache } from '@/gradian-ui/schema-manager/utils/client-schema-cache';
import type { FormSchema } from '@/gradian-ui/schema-manager/types/form-schema';
import {
  resolveCrudSourceParent,
  resolveCrudSourceParentSectionAction,
  type ResolvedCrudSourceParent,
} from '@/gradian-ui/schema-manager/utils/resolve-crud-source-parent';
import { schemaPermissionsInclude } from '@/gradian-ui/shared/utils/schema-permissions';
import { getSchemaTranslatedSingularName } from '@/gradian-ui/schema-manager/utils/schema-utils';
import { getDefaultLanguage, getT } from '@/gradian-ui/shared/utils/translation-utils';
import { TRANSLATION_KEYS } from '@/gradian-ui/shared/translations';
import { useLanguageStore } from '@/stores/language.store';
import { cn } from '@/gradian-ui/shared/utils';
import { ExternalLink, Pencil } from 'lucide-react';

const DynamicCardRenderer = dynamic(
  () =>
    import('./DynamicCardRenderer').then((m) => ({
      default: m.DynamicCardRenderer,
    })),
  { ssr: false },
);

export interface CrudSourceParentAccess {
  canEdit: boolean;
  canView: boolean;
  parentSchemaId: string;
  parentInstanceId: string;
}

export interface CrudSourceParentSectionProps {
  childSchemaId: string;
  childEntityId: string;
  parentSchemaId: string;
  /** Row-level stamp: skip relation walk and load this parent instance. */
  parentInstanceId?: string | null;
  onOpenParentEdit?: (parentSchemaId: string, parentId: string) => void;
  /** Fired when parent schema/entity access is resolved (or cleared while loading). */
  onParentAccessChange?: (access: CrudSourceParentAccess | null) => void;
  /** Compact layout for embedding inside FormModal. */
  compact?: boolean;
  className?: string;
}

function parentSchemaAllowsEdit(permissions: string[] | undefined): boolean {
  if (!Array.isArray(permissions) || permissions.length === 0) return true;
  return schemaPermissionsInclude(permissions, 'edit');
}

function parentSchemaAllowsView(permissions: string[] | undefined): boolean {
  if (!Array.isArray(permissions) || permissions.length === 0) return true;
  return schemaPermissionsInclude(permissions, 'view');
}

export function CrudSourceParentSection({
  childSchemaId,
  childEntityId,
  parentSchemaId,
  parentInstanceId,
  onOpenParentEdit,
  onParentAccessChange,
  compact = false,
  className,
}: CrudSourceParentSectionProps) {
  const router = useRouter();
  const language = useLanguageStore((s) => s.language) || getDefaultLanguage();
  const defaultLang = getDefaultLanguage();
  const labelParent = getT(TRANSLATION_KEYS.LABEL_PARENT, language, defaultLang);
  const labelLoadingParent = getT(TRANSLATION_KEYS.MESSAGE_LOADING_PARENT, language, defaultLang);
  const labelEditParent = getT(TRANSLATION_KEYS.ACTION_EDIT_PARENT, language, defaultLang);
  const labelViewParent = getT(TRANSLATION_KEYS.ACTION_VIEW_PARENT, language, defaultLang);
  const hintEditParent = getT(TRANSLATION_KEYS.HINT_EDIT_PARENT_REPEATING, language, defaultLang);
  const hintParentReadOnly = getT(
    TRANSLATION_KEYS.HINT_PARENT_READ_ONLY_CHILD,
    language,
    defaultLang,
  );

  const [loading, setLoading] = useState(true);
  const [resolved, setResolved] = useState<ResolvedCrudSourceParent | null>(null);
  const [parentSchema, setParentSchema] = useState<FormSchema | null>(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    onParentAccessChange?.(null);
    void (async () => {
      try {
        const [parentResult, schema] = await Promise.all([
          resolveCrudSourceParent({
            childSchemaId,
            childEntityId,
            parentSchemaId,
            parentInstanceId,
          }),
          getSchemaWithClientCache(parentSchemaId),
        ]);
        if (cancelled) return;
        setResolved(parentResult);
        setParentSchema(schema);

        if (parentResult) {
          const permissions = schema?.permissions;
          onParentAccessChange?.({
            canEdit: parentSchemaAllowsEdit(permissions),
            canView: parentSchemaAllowsView(permissions),
            parentSchemaId: parentResult.parentSchemaId,
            parentInstanceId: parentResult.parentId,
          });
        } else {
          onParentAccessChange?.(null);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [childSchemaId, childEntityId, parentSchemaId, parentInstanceId, onParentAccessChange]);

  const parentPermissions = parentSchema?.permissions;
  const parentCanEdit = parentSchemaAllowsEdit(parentPermissions);
  const parentCanView = parentSchemaAllowsView(parentPermissions);

  const handleParentAction = useCallback(() => {
    const action = resolveCrudSourceParentSectionAction(resolved, parentPermissions);
    if (action.kind === 'none') return;
    if (action.kind === 'open-parent-edit') {
      onOpenParentEdit?.(action.parentSchemaId, action.parentId);
      return;
    }
    router.push(
      `/page/${action.parentSchemaId}/${encodeURIComponent(action.parentId)}`,
    );
  }, [resolved, parentPermissions, onOpenParentEdit, router]);

  const handleCardViewDetail = useCallback(
    (data: { id?: string }) => {
      if (!resolved || data?.id == null) return;
      router.push(
        `/page/${resolved.parentSchemaId}/${encodeURIComponent(String(data.id))}`,
      );
    },
    [resolved, router],
  );

  const handleCardEdit = useCallback(
    (data: { id?: string }) => {
      if (!resolved || data?.id == null || !parentCanEdit) return;
      onOpenParentEdit?.(resolved.parentSchemaId, String(data.id));
    },
    [resolved, parentCanEdit, onOpenParentEdit],
  );

  const parentTypeLabel = parentSchema
    ? getSchemaTranslatedSingularName(parentSchema, language, defaultLang)
    : parentSchemaId;

  const noLinkedParent = getT(TRANSLATION_KEYS.MESSAGE_NO_LINKED_PARENT, language, defaultLang).replace(
    '{entity}',
    parentTypeLabel,
  );

  return (
    <Card
      className={cn(
        'overflow-hidden rounded-2xl border border-border/70 bg-muted/30 shadow-none',
        compact && 'rounded-xl',
        className,
      )}
    >
      <CardHeader
        className={cn(
          'border-b border-border/50 pb-2.5',
          compact && 'px-3 py-2.5',
        )}
      >
        <CardTitle
          className={cn(
            'text-sm font-semibold tracking-tight text-foreground',
            compact && 'text-xs',
          )}
        >
          {labelParent}
        </CardTitle>
      </CardHeader>
      <CardContent className={cn('pt-3', compact && 'px-3 pb-3 pt-2.5')}>
        {loading ? (
          <div
            className="flex min-h-[4.5rem] items-center justify-center gap-2 text-sm text-muted-foreground"
            aria-busy="true"
          >
            <Spinner className="h-4 w-4" />
            {labelLoadingParent}
          </div>
        ) : !resolved || !parentSchema ? (
          <p className="text-sm text-muted-foreground">{noLinkedParent}</p>
        ) : (
          <div className="space-y-2.5">
            <DynamicCardRenderer
              schema={parentSchema}
              data={resolved.parentEntity}
              index={0}
              viewMode="list"
              maxBadges={2}
              maxMetrics={2}
              disableAnimation
              enableInteractiveHover={!compact}
              isInDialog={compact}
              showUserDetails={false}
              onView={
                parentCanEdit && onOpenParentEdit
                  ? handleCardEdit
                  : parentCanView
                    ? handleCardViewDetail
                    : undefined
              }
              onViewDetail={parentCanView ? handleCardViewDetail : undefined}
              onEdit={
                parentCanEdit && onOpenParentEdit ? handleCardEdit : undefined
              }
              className="w-full"
            />
            <div className="flex flex-wrap items-center justify-between gap-2">
              {(parentCanEdit || parentCanView) && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="h-8 gap-1.5 px-2 text-xs text-foreground/80 hover:text-foreground"
                  onClick={handleParentAction}
                >
                  {parentCanEdit ? (
                    <>
                      <Pencil className="h-3.5 w-3.5" />
                      {labelEditParent}
                    </>
                  ) : (
                    <>
                      <ExternalLink className="h-3.5 w-3.5" />
                      {labelViewParent}
                    </>
                  )}
                </Button>
              )}
              <p className="ms-auto max-w-prose text-end text-[11px] leading-snug text-muted-foreground">
                {parentCanEdit ? hintEditParent : hintParentReadOnly}
              </p>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
