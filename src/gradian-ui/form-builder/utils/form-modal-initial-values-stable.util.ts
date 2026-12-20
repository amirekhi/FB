export type StableInitialValuesCache = {
  values: Record<string, unknown>;
  resolvedEntityId: string | undefined;
  isEdit: boolean;
  entityDataRef: Record<string, unknown> | undefined | null;
  initialValuesRef: Record<string, unknown> | undefined | null;
  revision: string | undefined;
};

export function createStableInitialValuesCache(): StableInitialValuesCache {
  return {
    values: {},
    resolvedEntityId: undefined,
    isEdit: false,
    entityDataRef: undefined,
    initialValuesRef: undefined,
    revision: undefined,
  };
}

export function resolveFormModalInitialValuesInput(
  isEdit: boolean,
  entityData: Record<string, unknown> | undefined | null,
  initialValues: Record<string, unknown> | undefined | null,
): Record<string, unknown> {
  if (isEdit && entityData) {
    return entityData;
  }
  if (entityData?.id != null && initialValues) {
    return { ...initialValues, ...entityData };
  }
  return initialValues || {};
}

export function readEntityContentRevision(
  record: Record<string, unknown> | undefined | null,
): string | undefined {
  if (!record) return undefined;
  const raw = record.updatedAt ?? record.updated_at ?? record.version;
  if (raw == null) return undefined;
  return String(raw);
}

function entityIdsMatch(
  a: Record<string, unknown> | undefined | null,
  b: Record<string, unknown> | undefined | null,
): boolean {
  if (a?.id == null || b?.id == null) return false;
  return String(a.id) === String(b.id);
}

export function shouldReuseStableFormModalInitialValues(
  cache: StableInitialValuesCache,
  resolvedEntityId: string | undefined,
  isEdit: boolean,
  entityData: Record<string, unknown> | undefined | null,
  initialValues: Record<string, unknown> | undefined | null,
): boolean {
  if (cache.resolvedEntityId !== resolvedEntityId) return false;
  if (cache.isEdit !== isEdit) return false;

  if (isEdit) {
    if (entityData === cache.entityDataRef) return true;
    if (
      entityIdsMatch(entityData, cache.entityDataRef) &&
      readEntityContentRevision(entityData) === cache.revision &&
      cache.revision !== undefined
    ) {
      return true;
    }
    return false;
  }

  if (entityData === cache.entityDataRef && initialValues === cache.initialValuesRef) {
    return true;
  }

  if (entityData?.id != null) {
    if (
      entityIdsMatch(entityData, cache.entityDataRef) &&
      readEntityContentRevision(entityData) === cache.revision &&
      cache.revision !== undefined &&
      initialValues === cache.initialValuesRef
    ) {
      return true;
    }
    return false;
  }

  if (initialValues === cache.initialValuesRef) return true;
  return false;
}

export function commitStableFormModalInitialValues(
  cache: StableInitialValuesCache,
  values: Record<string, unknown>,
  resolvedEntityId: string | undefined,
  isEdit: boolean,
  entityData: Record<string, unknown> | undefined | null,
  initialValues: Record<string, unknown> | undefined | null,
): Record<string, unknown> {
  cache.values = values;
  cache.resolvedEntityId = resolvedEntityId;
  cache.isEdit = isEdit;
  cache.entityDataRef = entityData;
  cache.initialValuesRef = initialValues;
  cache.revision = readEntityContentRevision(
    isEdit ? entityData : entityData?.id != null ? entityData : null,
  );
  return cache.values;
}