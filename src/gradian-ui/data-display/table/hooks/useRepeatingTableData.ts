import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSchemaById } from '@/gradian-ui/schema-manager/hooks/use-schema-by-id';
import { FormSchema } from '@/gradian-ui/schema-manager/types/form-schema';
import { resolveFieldById } from '@/gradian-ui/form-builder/form-elements/utils/field-resolver';
import {
  RelationDirection,
  RelationInfo,
  UseRepeatingTableDataParams,
  UseRepeatingTableDataResult,
} from '../types';
import { formatRelationType } from '../utils/field-formatters';
import { apiRequest } from '@/gradian-ui/shared/utils/api';
import { loggingCustom } from '@/gradian-ui/shared/utils/logging-custom';
import { LogType } from '@/gradian-ui/shared/configs/log-config';
import { replaceDynamicContext } from '@/gradian-ui/form-builder/utils/dynamic-context-replacer';
import { sortFieldsByWizardSectionColumnOrder } from '@/gradian-ui/form-builder/utils/content-type-rule-renderer';
import { useCompanyStore } from '@/stores/company.store';
import {
  isExternalNodesSchema,
  resolveExternalNodesTableFields,
} from '../utils/external-nodes-table.util';
import { isEntityDeleted } from '@/gradian-ui/shared/domain/utils/entity-deleted.util';
import { isFieldHiddenInListOrRelatedTable } from '@/gradian-ui/schema-manager/utils/list-view-field-visibility.util';
import { enrichRelatedEntityPickerFields } from '../utils/enrich-related-entity-picker-fields.util';

/** Keys we never show as columns when inferring from data */
const INFERRED_FIELD_SKIP_KEYS = new Set([
  '__relationId',
  '__relationType',
  '__sortOrder',
  '__isCurrent',
]);

/**
 * Infer a minimal field descriptor from a key and value for table columns.
 * Used when the target schema has no (or empty) fields so the table can still show data.
 */
function inferFieldFromKeyValue(key: string, value: unknown, order: number): { id: string; name: string; label: string; component: string; order: number } {
  const label = key
    .replace(/([A-Z])/g, ' $1')
    .replace(/^./, (s) => s.toUpperCase())
    .replace(/_/g, ' ')
    .trim();
  let component = 'text';
  if (typeof value === 'number') {
    component = 'number';
  } else if (typeof value === 'boolean') {
    component = 'toggle';
  } else if (value != null && Array.isArray(value) && value.length > 0) {
    const first = value[0];
    if (typeof first === 'object' && first !== null && ('label' in first || 'title' in first || 'name' in first)) {
      component = 'picker';
    }
  } else if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}/.test(value)) {
    component = 'date';
  }
  return { id: key, name: key, label, component, order };
}

/**
 * Build a list of synthetic field descriptors from the first row of data.
 * Used as fallback when the target schema returns no fields (e.g. production backend omits fields).
 */
function inferFieldsFromFirstRow(firstRow: Record<string, unknown>): any[] {
  if (!firstRow || typeof firstRow !== 'object') return [];
  const keys = Object.keys(firstRow).filter((k) => !INFERRED_FIELD_SKIP_KEYS.has(k));
  return keys
    .map((key, index) => inferFieldFromKeyValue(key, firstRow[key], index))
    .sort((a, b) => a.order - b.order || a.label.localeCompare(b.label));
}

export function useRepeatingTableData(
  params: UseRepeatingTableDataParams
): UseRepeatingTableDataResult {
  const {
    config,
    schema,
    data,
    sourceId,
    sourceSchemaId,
    initialTargetSchema,
    externalRefreshKey = 0,
  } = params;

  const isRelationBased = Boolean(config.targetSchema);
  const targetSchemaId = config.targetSchema || null;
  const relationTypeId = config.relationTypeId;
  
  // Get company ID from store to include in API requests
  const getCompanyId = useCompanyStore((state) => state.getCompanyId);
  
  // Reference-based filtering properties
  const referenceSchema = config.referenceSchema;
  const referenceRelationTypeId = config.referenceRelationTypeId;
  const referenceEntityIdRaw = config.referenceEntityId;
  
  // Resolve referenceEntityId with dynamic context if needed
  const referenceEntityId = useMemo(() => {
    if (!referenceEntityIdRaw) return null;
    // Check if it contains dynamic context syntax
    if (referenceEntityIdRaw.includes('{{')) {
      return replaceDynamicContext(referenceEntityIdRaw, {
        formSchema: schema,
        formData: data,
      });
    }
    return referenceEntityIdRaw;
  }, [referenceEntityIdRaw, schema, data]);

  const effectiveSourceSchemaId = sourceSchemaId || schema.id;
  const effectiveSourceId = sourceId ?? data?.id;
  
  // Helper function to get companyIds param for API requests
  const getCompanyIdsParam = useCallback(() => {
    const companyId = getCompanyId();
    if (companyId) {
      return { companyIds: String(companyId) };
    }
    return {};
  }, [getCompanyId]);

  const [relatedEntities, setRelatedEntities] = useState<any[]>([]);
  const [isLoadingRelations, setIsLoadingRelations] = useState(false);
  const [relationDirections, setRelationDirections] = useState<Set<RelationDirection>>(new Set());

  const isFetchingRelationsRef = useRef(false);
  const lastFetchParamsRef = useRef('');
  const inFlightRequestRef = useRef<string | null>(null);
  const fetchGenerationRef = useRef(0);

  // Use React Query to fetch target schema
  const shouldFetchTargetSchema = isRelationBased && !!targetSchemaId && !initialTargetSchema;

  const { schema: targetSchemaData, isLoading: isLoadingTargetSchema } = useSchemaById(
    isRelationBased ? targetSchemaId : null,
    {
      enabled: shouldFetchTargetSchema,
      initialData: initialTargetSchema ?? undefined,
    }
  );

  const targetSchemaFieldCount = targetSchemaData?.fields?.length ?? 0;

  const fetchRelations = useCallback(async (options?: { force?: boolean }) => {
    const force = options?.force === true;
    if (
      !isRelationBased ||
      !effectiveSourceId ||
      !targetSchemaId ||
      !targetSchemaData ||
      (!force && isFetchingRelationsRef.current)
    ) {
      return;
    }

    // Include field count so a late-loaded full schema re-runs enrichment
    // (partial/empty schemas previously skipped pickers and never recovered).
    const requestKey = `${effectiveSourceSchemaId}-${effectiveSourceId}-${targetSchemaId}-${relationTypeId || 'all'}-${targetSchemaData.id}-f${targetSchemaFieldCount}-${referenceSchema || ''}-${referenceRelationTypeId || ''}-${referenceEntityId || ''}`;

    if (!force && inFlightRequestRef.current === requestKey) {
      return;
    }

    const generation = ++fetchGenerationRef.current;
    isFetchingRelationsRef.current = true;
    inFlightRequestRef.current = requestKey;
    setIsLoadingRelations(true);

    try {
      const companyIdsParam = getCompanyIdsParam();

      let referenceFilteredTargetIds: Set<string> | null = null;
      if (referenceSchema && referenceRelationTypeId && referenceEntityId && targetSchemaId) {
        try {
          const referenceRelationsResponse = await apiRequest<Array<{
            id: string;
            sourceSchema: string;
            sourceId: string;
            targetSchema: string;
            targetId: string;
            relationTypeId: string;
          }>>(
            `/api/relations?sourceSchema=${referenceSchema}&sourceId=${referenceEntityId}&targetSchema=${targetSchemaId}&relationTypeId=${referenceRelationTypeId}`,
            {
              params: companyIdsParam,
              disableCache: force,
            }
          );

          if (referenceRelationsResponse.success && Array.isArray(referenceRelationsResponse.data)) {
            referenceFilteredTargetIds = new Set(
              referenceRelationsResponse.data
                .map((rel: { targetId?: string }) => rel.targetId)
                .filter((id): id is string => Boolean(id))
                .map(String)
            );
          }
        } catch (error) {
          loggingCustom(LogType.CLIENT_LOG, 'warn', `Error fetching reference relations: ${error instanceof Error ? error.message : String(error)}`);
        }
      }

      const cacheBust = force ? `&_ts=${Date.now()}` : '';
      const allRelationsUrl = `/api/all-relations/${encodeURIComponent(
        effectiveSourceSchemaId,
      )}/${encodeURIComponent(String(effectiveSourceId))}/${encodeURIComponent(
        targetSchemaId,
      )}${relationTypeId ? `/${encodeURIComponent(relationTypeId)}` : ''}?direction=both&includeFieldRelations=true${cacheBust}`;

      const allRelationsResponse = await apiRequest<Array<{
        schema: string;
        direction: RelationDirection;
        relation_type: string;
        data: any[];
      }>>(allRelationsUrl, {
        params: companyIdsParam,
        disableCache: force,
      });

      if (allRelationsResponse.success && Array.isArray(allRelationsResponse.data)) {
        const groupedData = allRelationsResponse.data;
        let entities: any[] = [];
        const directionsSet = new Set<RelationDirection>();

        for (const group of groupedData) {
          if (group.schema !== targetSchemaId) continue;
          if (relationTypeId && group.relation_type !== relationTypeId) continue;

          let filteredData = group.data;
          if (referenceFilteredTargetIds !== null) {
            filteredData = group.data.filter(
              (item: { id?: string }) =>
                item?.id && referenceFilteredTargetIds!.has(String(item.id))
            );
          }

          if (filteredData.length === 0) continue;

          directionsSet.add(group.direction);
          const annotatedData = filteredData.map((item: any) => ({
            ...item,
            __relationType: group.relation_type,
          }));
          entities.push(...annotatedData);
        }

        const seenEntityIds = new Set<string>();
        entities = entities.filter((entity) => {
          const id = entity?.id != null ? String(entity.id) : '';
          if (!id) return true;
          if (seenEntityIds.has(id)) return false;
          seenEntityIds.add(id);
          return true;
        });

        if (entities.length > 0) {
          entities = await enrichRelatedEntityPickerFields(
            entities as Array<Record<string, unknown>>,
            targetSchemaData,
            { force },
          );
        }

        if (generation !== fetchGenerationRef.current) return;
        setRelatedEntities(entities);
        setRelationDirections(directionsSet);
      } else if (generation === fetchGenerationRef.current) {
        setRelatedEntities([]);
        setRelationDirections(new Set());
      }
    } catch (error) {
      loggingCustom(LogType.CLIENT_LOG, 'error', `Error fetching relations: ${error instanceof Error ? error.message : String(error)}`);
      if (generation === fetchGenerationRef.current) {
        setRelatedEntities([]);
        setRelationDirections(new Set());
      }
    } finally {
      if (generation === fetchGenerationRef.current) {
        setIsLoadingRelations(false);
        isFetchingRelationsRef.current = false;
        inFlightRequestRef.current = null;
      }
    }
  }, [
    effectiveSourceId,
    effectiveSourceSchemaId,
    getCompanyIdsParam,
    isRelationBased,
    relationTypeId,
    targetSchemaData,
    targetSchemaFieldCount,
    targetSchemaId,
    referenceSchema,
    referenceRelationTypeId,
    referenceEntityId,
  ]);

  useEffect(() => {
    if (!isRelationBased || !effectiveSourceId || !targetSchemaId || !targetSchemaData) {
      return;
    }

    const fetchKey = `${effectiveSourceSchemaId}-${effectiveSourceId}-${targetSchemaId}-${relationTypeId || 'all'}-${targetSchemaData.id}-f${targetSchemaFieldCount}-${referenceSchema || ''}-${referenceRelationTypeId || ''}-${referenceEntityId || ''}`;
    if (lastFetchParamsRef.current === fetchKey) {
      return;
    }

    lastFetchParamsRef.current = fetchKey;
    void fetchRelations();
  }, [
    effectiveSourceId,
    effectiveSourceSchemaId,
    fetchRelations,
    isRelationBased,
    relationTypeId,
    targetSchemaId,
    targetSchemaData,
    targetSchemaFieldCount,
    referenceSchema,
    referenceRelationTypeId,
    referenceEntityId,
  ]);

  const lastExternalRefreshKeyRef = useRef(externalRefreshKey);
  useEffect(() => {
    if (!isRelationBased) return;
    if (externalRefreshKey === lastExternalRefreshKeyRef.current) return;
    lastExternalRefreshKeyRef.current = externalRefreshKey;
    if (externalRefreshKey <= 0) return;
    lastFetchParamsRef.current = '';
    isFetchingRelationsRef.current = false;
    inFlightRequestRef.current = null;
    void fetchRelations({ force: true });
  }, [externalRefreshKey, fetchRelations, isRelationBased]);
  const section = useMemo(
    () => schema.sections?.find((s) => s.id === config.sectionId),
    [config.sectionId, schema.sections]
  );

  const sectionData = useMemo(() => {
    if (isRelationBased) {
      return relatedEntities.filter((entity) => !isEntityDeleted(entity));
    }

    const repeatingData = data?.[config.sectionId];
    const rows = Array.isArray(repeatingData) ? repeatingData : [];
    return rows.filter((entity) => !isEntityDeleted(entity));
  }, [config.sectionId, data, isRelationBased, relatedEntities]);

  const fieldsToUse = useMemo(() => {
    if (isRelationBased && targetSchemaData) {
      // Filter out hidden fields for relation-based tables
      const allFields = targetSchemaData.fields || [];
      const targetSchemaId = targetSchemaData.id || 'tasks';
      return allFields.filter(
        (field: any) => !isFieldHiddenInListOrRelatedTable(field, targetSchemaId),
      );
    }

    if (!isRelationBased && section) {
      return (
        schema.fields?.filter((field: any) => field.sectionId === config.sectionId) || []
      );
    }

    return [];
  }, [config.sectionId, isRelationBased, schema.fields, section, targetSchemaData]);

  const schemaForColumns = isRelationBased && targetSchemaData ? targetSchemaData : schema;

  const fieldsToDisplay = useMemo(() => {
    // Relation-based tables: only use target schema for columns; avoid showing source schema columns
    if (isRelationBased && !targetSchemaData) {
      return [];
    }

    const effectiveSchema = isRelationBased ? targetSchemaData! : schemaForColumns;
    const columnSchemaId = isRelationBased
      ? targetSchemaData!.id
      : schemaForColumns?.id;

    let out: any[];

    if (config.columns && config.columns.length > 0) {
      const resolved = config.columns
        .map((fieldId) => resolveFieldById(effectiveSchema, fieldId))
        .filter(Boolean);
      // If target schema exists but resolved columns are empty (e.g. config has source-schema field IDs),
      // fall back to all target schema fields so the table still shows data columns
      if (isRelationBased && resolved.length === 0) {
        const allFields = targetSchemaData!.fields || [];
        out = allFields.filter(
          (field: any) => !isFieldHiddenInListOrRelatedTable(field, columnSchemaId),
        );
      } else if (isRelationBased && resolved.length > 0) {
        // Prefer only columns that exist on the target schema; otherwise fall back to all target fields
        const targetFieldIds = new Set((targetSchemaData!.fields || []).map((f: any) => f.id));
        const valid = resolved.filter(
          (f: any) =>
            targetFieldIds.has(f.id) &&
            !isFieldHiddenInListOrRelatedTable(f, columnSchemaId),
        );
        if (valid.length > 0) {
          out = valid;
        } else {
          const allFields = targetSchemaData!.fields || [];
          out = allFields.filter(
            (field: any) => !isFieldHiddenInListOrRelatedTable(field, columnSchemaId),
          );
        }
      } else {
        out = (resolved as any[]).filter(
          (field: any) => !isFieldHiddenInListOrRelatedTable(field, columnSchemaId),
        );
      }
    } else if (isRelationBased) {
      const allFields = targetSchemaData!.fields || [];
      const visible = allFields.filter(
        (field: any) => !isFieldHiddenInListOrRelatedTable(field, columnSchemaId),
      );
      // Fallback: when backend returns schema with no fields (e.g. production), infer columns from first row
      if (visible.length === 0 && sectionData.length > 0 && sectionData[0]) {
        const inferred = inferFieldsFromFirstRow(
          sectionData[0] as Record<string, unknown>,
        ).filter(
          (field: any) =>
            !isFieldHiddenInListOrRelatedTable(field, columnSchemaId),
        );
        if (inferred.length > 0) {
          loggingCustom(LogType.CLIENT_LOG, 'info', `[useRepeatingTableData] No fields on schema "${targetSchemaData!.id}"; inferred ${inferred.length} columns from data`);
          return inferred;
        }
      }
      out = visible;
    } else {
      out = fieldsToUse;
    }

    if (out.length === 0) {
      return out;
    }

    if (isRelationBased && isExternalNodesSchema(targetSchemaData?.id)) {
      const externalFields = resolveExternalNodesTableFields(targetSchemaData);
      if (externalFields.length > 0) {
        return externalFields;
      }
    }

    return sortFieldsByWizardSectionColumnOrder(effectiveSchema, out);
  }, [config.columns, fieldsToUse, isRelationBased, schemaForColumns, sectionData, targetSchemaData]);

  const relationTypeTexts = useMemo(() => {
    if (!isRelationBased) {
      return [];
    }

    if (relationTypeId) {
      const formatted = formatRelationType(relationTypeId);
      return formatted ? [formatted] : [];
    }

    const typesFromData = (sectionData as any[])?.map((item) => item?.__relationType).filter(Boolean);
    if (!typesFromData?.length) {
      return [];
    }

    const unique = Array.from(new Set(typesFromData));
    return unique
      .map((type) => formatRelationType(type) || type)
      .filter(Boolean) as string[];
  }, [isRelationBased, relationTypeId, sectionData]);

  const relationInfo: RelationInfo = useMemo(
    () => ({ directions: relationDirections, relationTypeTexts }),
    [relationDirections, relationTypeTexts]
  );

  const refresh = useCallback(async () => {
    if (isRelationBased) {
      lastFetchParamsRef.current = '';
      isFetchingRelationsRef.current = false;
      inFlightRequestRef.current = null;
      await fetchRelations({ force: true });
    }
  }, [fetchRelations, isRelationBased]);

  return {
    isRelationBased,
    section,
    sectionData,
    fieldsToDisplay,
    targetSchemaData,
    isLoadingRelations,
    isLoadingTargetSchema,
    relationInfo,
    refresh,
  };
}


