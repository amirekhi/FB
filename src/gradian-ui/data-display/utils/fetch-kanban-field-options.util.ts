import type { FormSchema } from '@/gradian-ui/schema-manager/types/form-schema';
import { apiRequest } from '@/gradian-ui/shared/utils/api';
import {
  normalizeOptionArray,
  type NormalizedOption,
} from '@/gradian-ui/form-builder/form-elements/utils/option-normalizer';
import { fetchOptionsFromSchemaOrUrl } from '@/gradian-ui/form-builder/form-elements/utils/fetch-options-utils';
import { buildReferenceFilterUrl } from '@/gradian-ui/form-builder/utils/reference-filter-builder';
import {
  replaceDynamicContext,
  extractValueFromContext,
} from '@/gradian-ui/form-builder/utils/dynamic-context-replacer';

export async function fetchKanbanFieldOptions(
  schema: FormSchema | null | undefined,
  groupingColumn: string,
): Promise<NormalizedOption[]> {
  const field =
    schema?.fields?.find((f) => {
      if (f.id === groupingColumn || f.name === groupingColumn) return true;
      if (groupingColumn === 'status' && f.role === 'status') return true;
      if (groupingColumn === 'entityType' && f.role === 'entityType') return true;
      return false;
    }) ?? null;

  const dynamicContext = { formSchema: schema, formData: {} as Record<string, unknown> };
  const sanitizeDynamicValue = (value?: string): string | undefined => {
    if (!value || typeof value !== 'string') return undefined;
    const replaced = replaceDynamicContext(value, dynamicContext as any).trim();
    if (!replaced || (replaced.includes('{{') && replaced.includes('}}'))) return undefined;
    return replaced;
  };

  try {
    const isStatusGrouping = groupingColumn === 'status' || field?.role === 'status';
    const resolvedStatusGroupForKanban =
      Array.isArray(schema?.statusGroup) && schema.statusGroup.length > 0 ? schema.statusGroup : [];

    if (isStatusGrouping && resolvedStatusGroupForKanban.length > 0) {
      const statusGroupId = resolvedStatusGroupForKanban[0]?.id;
      if (!statusGroupId) return [];

      const statusResponse = await apiRequest<any>(
        `/api/all-relations/parameter-groups/${encodeURIComponent(
          String(statusGroupId),
        )}/parameter-items/HAS_PARAMETER_ITEM?direction=both&parameterType=status&page=1&limit=200`,
        { disableCache: true },
      );

      if (!statusResponse.success) {
        throw new Error(statusResponse.error || 'Failed to load status options');
      }

      const payload = statusResponse.data as any;
      const relationItems = Array.isArray(payload)
        ? Array.isArray(payload[0]?.data)
          ? payload[0].data
          : payload
        : Array.isArray(payload?.data?.[0]?.data)
          ? payload.data[0].data
          : Array.isArray(payload?.data)
            ? payload.data
            : [];

      return normalizeOptionArray(
        relationItems.map((item: any) => {
          const id = item?.id ?? item?.otherEntityId ?? item?.value ?? '';
          const label = item?.label ?? item?.name ?? item?.title ?? item?.otherEntityLabel ?? id;
          return {
            id: String(id),
            label: typeof label === 'string' ? label : (label ?? id),
            color: item?.color,
            icon: item?.icon,
            value: item?.value ?? id,
          };
        }),
      );
    }

    const isEntityTypeGrouping = groupingColumn === 'entityType' || field?.role === 'entityType';
    const hasStatusOnSchema = Array.isArray(schema?.statusGroup) && schema.statusGroup.length > 0;
    const resolvedEntityTypeGroupId = (() => {
      const etg = schema?.entityTypeGroup;
      if (Array.isArray(etg) && etg.length > 0 && etg[0]?.id) return String(etg[0].id);
      const pg = schema?.parameterGroup;
      if (!hasStatusOnSchema && Array.isArray(pg) && pg.length > 0 && pg[0]?.id) {
        return String(pg[0].id);
      }
      return null;
    })();

    if (isEntityTypeGrouping && resolvedEntityTypeGroupId) {
      const entityTypeResponse = await apiRequest<any>(
        `/api/all-relations/parameter-groups/${encodeURIComponent(
          resolvedEntityTypeGroupId,
        )}/parameter-items/HAS_PARAMETER_ITEM?direction=both&parameterType=entity-type&page=1&limit=200`,
        { disableCache: true },
      );

      if (!entityTypeResponse.success) {
        throw new Error(entityTypeResponse.error || 'Failed to load entity type options');
      }

      const payload = entityTypeResponse.data as any;
      const relationItems = Array.isArray(payload)
        ? Array.isArray(payload[0]?.data)
          ? payload[0].data
          : payload
        : Array.isArray(payload?.data?.[0]?.data)
          ? payload.data[0].data
          : Array.isArray(payload?.data)
            ? payload.data
            : [];

      return normalizeOptionArray(
        relationItems.map((item: any) => {
          const id = item?.id ?? item?.otherEntityId ?? item?.value ?? '';
          const label = item?.label ?? item?.name ?? item?.title ?? item?.otherEntityLabel ?? id;
          return {
            id: String(id),
            label: typeof label === 'string' ? label : (label ?? id),
            color: item?.color,
            icon: item?.icon,
            value: item?.value ?? id,
          };
        }),
      );
    }

    const hasReferenceRelation =
      field?.referenceSchema && field?.referenceRelationTypeId && field?.referenceEntityId;
    if (hasReferenceRelation) {
      const referenceSchema = String(field.referenceSchema || '').trim();
      const referenceRelationTypeId = String(field.referenceRelationTypeId || '').trim();
      if (referenceSchema && referenceRelationTypeId) {
        let resolvedRefId = '';
        const refId = String(field.referenceEntityId).trim();
        if (refId.includes('{{') && refId.includes('}}')) {
          const match = refId.match(/\{\{(\w+)\.([^}]+)\}\}/);
          if (match) {
            const [, contextKey, path] = match;
            if (contextKey === 'formSchema' && schema) {
              resolvedRefId =
                extractValueFromContext('formSchema', path, { formSchema: schema }) ?? '';
            }
          }
        } else {
          resolvedRefId = refId;
        }
        if (resolvedRefId) {
          const resolvedOtherSchema = sanitizeDynamicValue(field.targetSchema) || '';
          const baseRelationUrl = resolvedOtherSchema
            ? `/api/all-relations/${encodeURIComponent(referenceSchema)}/${encodeURIComponent(
                resolvedRefId,
              )}/${encodeURIComponent(resolvedOtherSchema)}/${encodeURIComponent(referenceRelationTypeId)}`
            : `/api/all-relations/${encodeURIComponent(referenceSchema)}/${encodeURIComponent(
                resolvedRefId,
              )}?relationTypeId=${encodeURIComponent(referenceRelationTypeId)}`;
          const refResponse = await apiRequest<any>(
            `${baseRelationUrl}${baseRelationUrl.includes('?') ? '&' : '?'}direction=both&page=1&limit=200`,
            { disableCache: true },
          );
          if (refResponse.success) {
            const payload = refResponse.data as any;
            const relationItems = Array.isArray(payload)
              ? Array.isArray(payload[0]?.data)
                ? payload[0].data
                : payload
              : Array.isArray(payload?.data?.[0]?.data)
                ? payload.data[0].data
                : Array.isArray(payload?.data)
                  ? payload.data
                  : [];
            return normalizeOptionArray(
              relationItems.map((item: any) => {
                const id = item?.id ?? item?.otherEntityId ?? item?.value ?? '';
                const label = item?.label ?? item?.name ?? item?.title ?? item?.otherEntityLabel ?? id;
                return {
                  id: String(id),
                  label: typeof label === 'string' ? label : (label ?? id),
                  color: item?.color,
                  icon: item?.icon,
                  value: item?.value ?? id,
                };
              }),
            );
          }
        }
      }
    }

    if (!field) return [];

    const staticOptions = normalizeOptionArray(field.options ?? []);
    if (staticOptions.length > 0) return staticOptions;

    const resolvedTargetSchema = sanitizeDynamicValue(field.targetSchema);
    const resolvedSourceUrl = sanitizeDynamicValue(field.sourceUrl);
    const referenceSourceUrl =
      !resolvedSourceUrl &&
      field.referenceSchema &&
      field.referenceRelationTypeId &&
      field.referenceEntityId
        ? buildReferenceFilterUrl({
            referenceSchema: field.referenceSchema,
            referenceRelationTypeId: field.referenceRelationTypeId,
            referenceEntityId: field.referenceEntityId,
            targetSchema: resolvedTargetSchema,
            schema,
          })
        : '';

    const sourceUrl = resolvedSourceUrl || referenceSourceUrl || undefined;
    const schemaId = sourceUrl ? undefined : resolvedTargetSchema;
    if (!sourceUrl && !schemaId) return [];

    const queryParams: Record<string, string | number> = {};
    if (field.pageSize && Number(field.pageSize) > 0) {
      queryParams.limit = Number(field.pageSize);
    }

    const result = await fetchOptionsFromSchemaOrUrl({
      schemaId,
      sourceUrl,
      queryParams,
      sortType: (field.sortType ?? null) as 'ASC' | 'DESC' | null,
      columnMap: field.columnMap,
    });

    return normalizeOptionArray(
      (result.data ?? []).map((item: any) => {
        const id = item.id ?? item.value ?? String(item._id ?? '');
        const label =
          item.label ?? item.name ?? item.title ?? item.singular_name ?? item.plural_name ?? id;
        return {
          id: String(id),
          label: typeof label === 'string' ? label : (label ?? id),
          icon: item.icon,
          color: item.color,
          disabled: item.disabled,
          value: item.value ?? id,
        };
      }),
    );
  } catch {
    return [];
  }
}