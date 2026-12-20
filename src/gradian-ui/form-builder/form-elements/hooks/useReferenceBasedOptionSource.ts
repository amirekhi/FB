'use client';

import { useMemo } from 'react';
import { useDynamicFormContextStore } from '@/stores/dynamic-form-context.store';
import { replaceDynamicContext, replaceDynamicContextInObject } from '../../utils/dynamic-context-replacer';
import {
  buildLookupOptionsUrl,
  buildReferenceFilterUrl,
  resolveParameterItemReferenceDefaults,
  resolveReferenceEntityId,
} from '../../utils/reference-filter-builder';
import { useLookupContextQueryParams } from './useLookupContextQueryParams';
import {
  parseLookupIdFromOptionsUrl,
  type LookupContextQueryParams,
} from '../../utils/lookup-context-query-params.util';
import type { ColumnMapConfig } from '@/gradian-ui/shared/utils/column-mapper';
import { buildDefaultAllRelationsColumnMap } from '@/gradian-ui/shared/utils/column-mapper';

export type ReferenceBasedOptionSourceConfig = {
  targetSchema?: string;
  target_schema?: string;
  'target-schema'?: string;
  referenceSchema?: string;
  referenceRelationTypeId?: string;
  referenceEntityId?: string;
  sourceUrl?: string;
  queryParams?: Record<string, unknown>;
  columnMap?: ColumnMapConfig;
};

export type UseReferenceBasedOptionSourceOptions = {
  config?: ReferenceBasedOptionSourceConfig | null;
  sourceUrl?: string;
  schemaId?: string;
  queryParams?: Record<string, unknown>;
  columnMap?: ColumnMapConfig;
};

export type UseReferenceBasedOptionSourceResult = {
  targetSchemaId: string | null;
  effectiveSourceUrl: string | undefined;
  effectiveSchemaId: string | undefined;
  effectiveColumnMap: ColumnMapConfig | undefined;
  effectiveQueryParams: LookupContextQueryParams | undefined;
  isAwaitingReferenceUrl: boolean;
  isLoadingQueryParams: boolean;
  hasReferenceFilter: boolean;
};

/**
 * Resolves targetSchema, reference-based sourceUrl, columnMap, and field queryParams
 * (including {{formData.*}} templates and lookup PASS_COMPANY_ID / PASS_USERNAME defaults)
 * for option-loading field components (select, radio, toggle-group, checkbox-list, etc.).
 */
export function useReferenceBasedOptionSource({
  config,
  sourceUrl: sourceUrlProp,
  schemaId: schemaIdProp,
  queryParams: queryParamsProp,
  columnMap: columnMapProp,
}: UseReferenceBasedOptionSourceOptions): UseReferenceBasedOptionSourceResult {
  const formSchema = useDynamicFormContextStore((state) => state.formSchema);
  const formData = useDynamicFormContextStore((state) => state.formDataDebounced);
  const dynamicContext = useMemo(() => ({ formSchema, formData }), [formSchema, formData]);

  const referenceEntityId = config?.referenceEntityId;
  const explicitSourceUrl = sourceUrlProp || config?.sourceUrl;

  const configTargetSchema =
    config?.targetSchema || config?.target_schema || config?.['target-schema'];
  const configColumnMap = columnMapProp ?? config?.columnMap;

  const targetSchemaId = useMemo(() => {
    const ts = configTargetSchema;
    if (!ts || String(ts).trim() === '') return null;
    const resolved = replaceDynamicContext(String(ts).trim(), dynamicContext);
    if (resolved.includes('{{') && resolved.includes('}}')) return null;
    return resolved.trim() || null;
  }, [configTargetSchema, dynamicContext]);

  const { referenceSchema, referenceRelationTypeId } = useMemo(
    () =>
      resolveParameterItemReferenceDefaults({
        targetSchema: targetSchemaId,
        referenceEntityId,
        referenceSchema: config?.referenceSchema,
        referenceRelationTypeId: config?.referenceRelationTypeId,
      }),
    [targetSchemaId, referenceEntityId, config?.referenceSchema, config?.referenceRelationTypeId],
  );

  const staticQueryParams = queryParamsProp ?? config?.queryParams;
  const staticQueryParamsSignature = useMemo(() => {
    if (staticQueryParams == null) return '';
    try {
      return JSON.stringify(staticQueryParams);
    } catch {
      return '';
    }
  }, [staticQueryParams]);

  const resolvedQueryParams = useMemo(() => {
    if (!staticQueryParamsSignature) return undefined;
    let parsed: LookupContextQueryParams;
    try {
      parsed = JSON.parse(staticQueryParamsSignature) as LookupContextQueryParams;
    } catch {
      return undefined;
    }
    return replaceDynamicContextInObject(parsed, dynamicContext) as LookupContextQueryParams;
  }, [staticQueryParamsSignature, dynamicContext]);

  const isStaticReferenceId = useMemo(
    () => Boolean(referenceEntityId && !referenceEntityId.includes('{{')),
    [referenceEntityId],
  );

  const resolvedLookupId = useMemo(() => {
    if (targetSchemaId !== 'lookups' || !referenceEntityId) return null;
    const resolved = resolveReferenceEntityId(
      referenceEntityId,
      dynamicContext.formSchema,
      dynamicContext.formData,
    );
    return resolved?.trim() || null;
  }, [targetSchemaId, referenceEntityId, dynamicContext.formSchema, dynamicContext.formData]);

  const lookupIdFromExplicitUrl = useMemo(
    () => parseLookupIdFromOptionsUrl(explicitSourceUrl),
    [explicitSourceUrl],
  );

  const lookupIdForContext = resolvedLookupId ?? lookupIdFromExplicitUrl;

  const { queryParams: lookupAwareQueryParams, isLoading: isLoadingQueryParams } =
    useLookupContextQueryParams({
      lookupId: lookupIdForContext,
      baseQueryParams: resolvedQueryParams,
      enabled: Boolean(lookupIdForContext),
    });

  const effectiveQueryParams = lookupIdForContext ? lookupAwareQueryParams : resolvedQueryParams;

  const referenceBasedSourceUrl = useMemo(() => {
    if (!referenceEntityId || explicitSourceUrl) return null;
    const shouldUseContext = !isStaticReferenceId;
    const contextSchema = shouldUseContext ? dynamicContext.formSchema : undefined;
    const contextValues = shouldUseContext ? dynamicContext.formData : undefined;

    if (targetSchemaId === 'lookups') {
      const url = buildLookupOptionsUrl({
        referenceEntityId,
        schema: contextSchema,
        values: contextValues,
      });
      return url?.trim() || null;
    }

    if (!referenceSchema || !referenceRelationTypeId) return null;

    const url = buildReferenceFilterUrl({
      referenceSchema,
      referenceRelationTypeId,
      referenceEntityId,
      targetSchema: targetSchemaId ?? schemaIdProp ?? undefined,
      schema: contextSchema,
      values: contextValues,
      queryParams: effectiveQueryParams as Record<
        string,
        string | number | boolean | null | undefined
      >,
    });
    return url?.trim() || null;
  }, [
    referenceEntityId,
    explicitSourceUrl,
    isStaticReferenceId,
    targetSchemaId,
    referenceSchema,
    referenceRelationTypeId,
    schemaIdProp,
    dynamicContext.formSchema,
    dynamicContext.formData,
    effectiveQueryParams,
  ]);

  const effectiveSourceUrl = explicitSourceUrl || referenceBasedSourceUrl || undefined;

  const defaultColumnMap: ColumnMapConfig = useMemo(
    () => buildDefaultAllRelationsColumnMap(targetSchemaId),
    [targetSchemaId],
  );

  const columnMapSignature = useMemo(() => {
    if (configColumnMap == null) return '';
    try {
      return JSON.stringify(configColumnMap);
    } catch {
      return '';
    }
  }, [configColumnMap]);

  const effectiveColumnMap = useMemo(() => {
    if (columnMapSignature) {
      let parsed: ColumnMapConfig;
      try {
        parsed = JSON.parse(columnMapSignature) as ColumnMapConfig;
      } catch {
        return defaultColumnMap;
      }
      return {
        ...defaultColumnMap,
        ...parsed,
        response: { ...defaultColumnMap.response, ...parsed.response },
        item: { ...defaultColumnMap.item, ...parsed.item },
      };
    }
    if (referenceBasedSourceUrl || (referenceEntityId && targetSchemaId === 'lookups')) {
      return defaultColumnMap;
    }
    return undefined;
  }, [
    columnMapSignature,
    referenceBasedSourceUrl,
    referenceEntityId,
    targetSchemaId,
    defaultColumnMap,
  ]);

  const hasReferenceFilter = Boolean(referenceEntityId);

  const effectiveSchemaId = useMemo(() => {
    if (hasReferenceFilter) return undefined;
    if (schemaIdProp) return schemaIdProp;
    if (targetSchemaId) return targetSchemaId;
    return undefined;
  }, [hasReferenceFilter, schemaIdProp, targetSchemaId]);

  const isAwaitingReferenceUrl =
    hasReferenceFilter && !effectiveSourceUrl && !explicitSourceUrl;

  return {
    targetSchemaId,
    effectiveSourceUrl,
    effectiveSchemaId,
    effectiveColumnMap,
    effectiveQueryParams,
    isAwaitingReferenceUrl,
    isLoadingQueryParams,
    hasReferenceFilter,
  };
}
