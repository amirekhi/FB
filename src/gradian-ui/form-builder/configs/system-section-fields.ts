// System Section Fields Schema Configuration
// This file defines the field schemas for system section fields
// These fields are rendered using FormElementFactory, similar to regular form fields

import { addDays, startOfDay } from 'date-fns';
import { FormSchema } from '@/gradian-ui/schema-manager/types/form-schema';
import { FormField } from '@/gradian-ui/schema-manager/types/form-schema';
import { TRANSLATION_KEYS } from '@/gradian-ui/shared/translations';
import { extractFirstId, normalizeOptionArray } from '@/gradian-ui/form-builder/form-elements/utils/option-normalizer';
import { isRequiredSystemSectionField } from '@/gradian-ui/form-builder/utils/required-system-section-fields.util';
import {
  componentIsLetterTemplate,
  isLetterTemplateFromEntityType,
} from '@/gradian-ui/schema-manager/utils/field-data-source-utils';
import { isFieldImmutableAfterCreate } from '@/gradian-ui/schema-manager/utils/immutable-after-create.util';
import {
  isReferenceEntityFeatureConfigured,
  isReferenceEntityRequired,
  shouldShowReferenceEntityField,
} from '@/gradian-ui/form-builder/utils/reference-entity-system-section.util';
import { ALL_RELATIONS_GROUPED_DATA_PATH } from '@/gradian-ui/shared/utils/column-mapper';
import {
  resolveLookupSource,
  type ResolvedLookupSource,
} from '@/gradian-ui/form-builder/utils/resolve-system-lookup-source.util';
import { POST_LEVEL_PARAMETER_GROUP_ID } from '@/gradian-ui/shared/utils/post-level.utils';
import { formatLocalDateIso } from '@/gradian-ui/shared/utils/date-utils';
import { shouldLockInitiatorOwnedApprovalFields } from '@/domains/process-flow/utils/initiator-owned-approval-fields.util';

/** Parameter-group pickers in system section: single-select, no add / view-list. */
const SYSTEM_PARAMETER_GROUP_PICKER_FIELD = {
  allowMultiselect: false,
  showAddButton: false,
  canViewList: false,
} as const;

/**
 * Target-schema system lookups (e.g. CMR entity type → `change-categories`):
 * single-select, no inline add; list opens `/page/{targetSchema}`.
 */
const SYSTEM_TARGET_SCHEMA_PICKER_FIELD = {
  allowMultiselect: false,
  showAddButton: false,
  canViewList: true,
} as const;

const LOOKUP_ITEM_COLUMN_MAP = {
  item: {
    id: 'id',
    label: 'label',
    icon: 'icon',
    color: 'color',
    parent: 'parent',
  },
} as const;

/**
 * Build picker wiring for parameter-group vs target-schema lookup sources.
 * Target schema wins when set; otherwise parameter-group relation URL.
 */
function buildSystemLookupPickerParts(
  source: ResolvedLookupSource,
  opts: {
    groupTemplatePath: string;
    parameterType?: string;
    mustSelectLeaves?: boolean;
  },
): Partial<FormField> {
  if (source.mode === 'targetSchema' && source.targetSchemaId) {
    return {
      targetSchema: source.targetSchemaId,
      mustSelectLeaves: opts.mustSelectLeaves ?? true,
      columnMap: { ...LOOKUP_ITEM_COLUMN_MAP },
      metadata: {
        ...SYSTEM_TARGET_SCHEMA_PICKER_FIELD,
      },
    };
  }

  const groupId = source.groupId;
  const template = `{{${opts.groupTemplatePath}}}`;
  return {
    targetSchema: 'parameter-items',
    sourceUrl: groupId
      ? `/api/all-relations/parameter-groups/${encodeURIComponent(
          String(groupId),
        )}/parameter-items/HAS_PARAMETER_ITEM?direction=both`
      : `/api/all-relations/parameter-groups/${template}/parameter-items/HAS_PARAMETER_ITEM?direction=both`,
    referenceSchema: 'parameter-groups',
    referenceRelationTypeId: 'HAS_PARAMETER_ITEM',
    referenceEntityId: groupId || template,
    columnMap: {
      response: { data: ALL_RELATIONS_GROUPED_DATA_PATH },
      ...LOOKUP_ITEM_COLUMN_MAP,
    },
    metadata: {
      ...SYSTEM_PARAMETER_GROUP_PICKER_FIELD,
    },
    ...(opts.parameterType
      ? {
          queryParams: {
            parameterType: opts.parameterType,
          },
        }
      : {}),
    mustSelectLeaves: opts.mustSelectLeaves,
  };
}

/**
 * A write-once letter-template field that takes its template from the entity type pins the entity
 * type too: once a saved record has one, it can no longer be changed (the server guard agrees).
 */
function isEntityTypeLockedByLetterTemplate(schema: FormSchema, values: any): boolean {
  const recordId = values?.id ?? values?._id;
  if (!recordId) return false;
  const entityType = values?.entityType;
  if (entityType == null || (Array.isArray(entityType) && entityType.length === 0)) return false;
  return (schema.fields ?? []).some(
    (field) =>
      field.inactive !== true &&
      componentIsLetterTemplate(field.component) &&
      isLetterTemplateFromEntityType(field) &&
      isFieldImmutableAfterCreate(field),
  );
}

function normalizeDateToken(value: unknown): string | null {
  if (value == null) return null;
  const s = String(value).trim();
  return s !== '' ? s : null;
}

/**
 * Resolve earliest allowed due date ISO (`yyyy-MM-dd`) from schema config.
 * Returns null when unset / invalid (no extra constraint).
 */
function resolveMinimumDueDateIso(
  schema: FormSchema,
  anchor: Date = new Date(),
): string | null {
  const raw = schema.minimumDistanceToDueDate;
  if (raw == null) return null;
  const n = typeof raw === 'number' ? raw : Number(raw);
  if (!Number.isFinite(n) || n < 0) return null;
  return formatLocalDateIso(addDays(startOfDay(anchor), Math.floor(n)));
}

function buildDueDateMinimumDistanceValidation(
  schema: FormSchema,
  t: (key: string, fallback: string, params?: Record<string, string>) => string,
): Pick<NonNullable<FormField['validation']>, 'min' | 'custom'> | null {
  const minIso = resolveMinimumDueDateIso(schema);
  const days = schema.minimumDistanceToDueDate;
  if (minIso == null || days == null) return null;
  const daysFloor = Math.floor(Number(days));
  return {
    min: minIso,
    custom: (dueValue: unknown) => {
      const dueDate = normalizeDateToken(dueValue);
      if (!dueDate) return { isValid: true };
      if (dueDate >= minIso) return { isValid: true };
      return {
        isValid: false,
        error: t(
          TRANSLATION_KEYS.VALIDATION_DUE_DATE_MINIMUM_DISTANCE,
          `Due date must be at least ${daysFloor} day(s) from today.`,
          { days: String(daysFloor) },
        ),
      };
    },
  };
}

/**
 * When Force is turned off, clear related system fields so stale force
 * metadata (group, reason, due date) does not remain on the record.
 */
export function applyForceOffFieldClears(
  onChange: (fieldName: string, value: unknown) => void,
): void {
  onChange('isForce', false);
  onChange('forceGroup', []);
  onChange('_forceGroup_resolved', undefined);
  onChange('forceReason', '');
  onChange('dueDate', '');
}

export interface SystemSectionFieldConfig {
  field: Partial<FormField>;
  shouldShow: (schema: FormSchema, values: any) => boolean;
  getFieldConfig: (schema: FormSchema, values: any) => Partial<FormField>;
  getValue?: (values: any) => any;
  onChange?: (value: any, onChange: (fieldName: string, value: any) => void) => void;
  group?: 'switches' | 'main' | 'hierarchical' | 'multi-select';
  /**
   * Keeps paired scope fields (e.g. related + all) on one grid row in FormSystemSection.
   * Layout uses container queries (`@sm` / `@md`) against the form section width — not viewport media queries.
   */
  rowGroup?: 'company-scope' | 'tenant-scope';
  order?: number;
}

/** Optional translator: (key, fallback, params?) => string. Params are used to replace {key} in the result. */
export type SystemSectionTranslator = (key: string, fallback: string, params?: Record<string, string>) => string;

export interface GetSystemSectionFieldsOptions {
  t?: SystemSectionTranslator;
  /** Resolve display name for a schema (e.g. for "Choose a parent {entity}" description). */
  getEntityDisplayName?: (schema: FormSchema) => string;
  /** Process-flow initiator; when set with actingUserId, locks approval gate fields for non-initiators. */
  initiatorUserId?: string | null;
  /** Current / acting-as user evaluating the form. */
  actingUserId?: string | null;
}

/**
 * Get system section field configurations based on schema settings.
 * When options.t is provided, labels, placeholders, and descriptions are translated.
 */
export const getSystemSectionFields = (
  schema: FormSchema,
  values: any,
  options?: GetSystemSectionFieldsOptions
): SystemSectionFieldConfig[] => {
  const t = options?.t ?? ((_key: string, fallback: string, params?: Record<string, string>) => {
    if (!params || !fallback) return fallback;
    return Object.entries(params).reduce(
      (acc, [key, value]) => acc.replace(new RegExp(`\\{${key}\\}`, 'g'), value),
      fallback,
    );
  });
  const getEntityName = options?.getEntityDisplayName ?? ((s: FormSchema) => s.singular_name || 'item');
  const entityName = getEntityName(schema);
  const named = { name: entityName };
  const statusSource = resolveLookupSource(schema.statusGroup, schema.statusTargetSchema);
  const entityTypeSource = resolveLookupSource(
    schema.entityTypeGroup,
    schema.entityTypeTargetSchema,
  );
  const entityCategorySource = resolveLookupSource(
    schema.entityCategoryGroup,
    schema.entityCategoryTargetSchema,
  );
  const hasStatusLookup = statusSource.mode !== 'none';
  const hasEntityTypeLookup = entityTypeSource.mode !== 'none';
  const hasEntityCategoryLookup = entityCategorySource.mode !== 'none';
  const hasForceGroup = Array.isArray(schema.forceGroup) && schema.forceGroup.length > 0;
  const forceGroupId = hasForceGroup && Array.isArray(schema.forceGroup) && schema.forceGroup.length > 0
    ? schema.forceGroup[0]?.id
    : null;
  const forceValue = values?.isForce === true;
  const isParentLocked = values?.__parentLocked === true;

  const fields: SystemSectionFieldConfig[] = [];

  // Switch fields (inactive, test data, force)
  if (schema.allowDataInactive === true) {
    fields.push({
      field: {
        id: 'system-inactive',
        name: 'inactive',
        label: t(TRANSLATION_KEYS.LABEL_INACTIVE, 'Inactive'),
        sectionId: 'system-section',
        component: 'switch',
        icon: 'CircleOff',
        order: 1,
        colSpan: 1,
      },
      shouldShow: () => schema.allowDataInactive === true,
      getFieldConfig: () => ({
        id: 'system-inactive',
        name: 'inactive',
        label: t(TRANSLATION_KEYS.LABEL_INACTIVE, 'Inactive'),
        sectionId: 'system-section',
        component: 'switch',
        icon: 'CircleOff',
        colSpan: 1,
      }),
      getValue: (vals) => vals?.inactive === true,
      onChange: (value, onChange) => onChange('inactive', value),
      group: 'switches',
      order: 1,
    });
  }

  // Always register so the name stays reserved; show only during view-as.
  fields.push({
    field: {
      id: 'system-test-data',
      name: 'isTestData',
      label: t(TRANSLATION_KEYS.LABEL_TEST_DATA, 'Test data'),
      description: t(
        TRANSLATION_KEYS.DESC_TEST_DATA,
        'Mark this record as test data. Hidden from normal users in CRM and flow.',
      ),
      sectionId: 'system-section',
      component: 'switch',
      icon: 'FlaskConical',
      order: 2,
      colSpan: 1,
    },
    shouldShow: (_sch, vals) => vals?.__viewAsActive === true,
    getFieldConfig: () => ({
      id: 'system-test-data',
      name: 'isTestData',
      label: t(TRANSLATION_KEYS.LABEL_TEST_DATA, 'Test data'),
      description: t(
        TRANSLATION_KEYS.DESC_TEST_DATA,
        'Mark this record as test data. Hidden from normal users in CRM and flow.',
      ),
      sectionId: 'system-section',
      component: 'switch',
      icon: 'FlaskConical',
      colSpan: 1,
    }),
    getValue: (vals) => vals?.isTestData === true,
    onChange: (value, onChange) => onChange('isTestData', value === true),
    group: 'switches',
    order: 2,
  });

  if (schema.allowPublish === true) {
    fields.push({
      field: {
        id: 'system-allow-publish',
        name: 'allowPublish',
        label: t(TRANSLATION_KEYS.LABEL_ALLOW_PUBLISH_CONTROLS, 'Publish controls'),
        description: t(
          TRANSLATION_KEYS.DESC_ALLOW_PUBLISH_CONTROLS,
          'When enabled, this version can show publish actions (subject to app rules).',
        ),
        sectionId: 'system-section',
        component: 'switch',
        icon: 'Rocket',
        order: 18,
        colSpan: 1,
      },
      shouldShow: () => schema.allowPublish === true,
      getFieldConfig: () => ({
        id: 'system-allow-publish',
        name: 'allowPublish',
        label: t(TRANSLATION_KEYS.LABEL_ALLOW_PUBLISH_CONTROLS, 'Publish controls'),
        sectionId: 'system-section',
        component: 'switch',
        icon: 'Rocket',
        colSpan: 1,
      }),
      getValue: (vals) => vals?.allowPublish === true,
      onChange: (value, onChange) => onChange('allowPublish', value),
      group: 'switches',
      order: 18,
    });
  }

  if (schema.allowDataForce === true) {
    fields.push({
      field: {
        id: 'system-force-group',
        name: 'forceGroup',
        label: t(TRANSLATION_KEYS.LABEL_FORCE_GROUP, 'Force Group'),
        sectionId: 'system-section',
        component: 'picker',
        description: t(
          TRANSLATION_KEYS.DESCRIPTION_FORCE_GROUP_FROM_GROUP,
          'Force group values from the configured force group.',
        ),
        targetSchema: 'parameter-items',
        sourceUrl: forceGroupId
          ? `/api/all-relations/parameter-groups/${encodeURIComponent(
              String(forceGroupId),
            )}/parameter-items/HAS_PARAMETER_ITEM?direction=both`
          : '/api/all-relations/parameter-groups/{{formSchema.forceGroup.[0].id}}/parameter-items/HAS_PARAMETER_ITEM?direction=both',
        referenceSchema: 'parameter-groups',
        referenceRelationTypeId: 'HAS_PARAMETER_ITEM',
        referenceEntityId: forceGroupId || '{{formSchema.forceGroup.[0].id}}',
        metadata: {
          ...SYSTEM_PARAMETER_GROUP_PICKER_FIELD,
        },
        // Force path: force group is required whenever Force is on (same as dueDate).
        // Layout: Force switch (3) → Force Group (3.5) → Due Date (4) on one row.
        validation: {
          required: forceValue,
        },
        colSpan: 1,
        queryParams: {
          parameterType: 'force-group',
        },
        order: 3.5,
      },
      shouldShow: () => schema.allowDataForce === true && hasForceGroup === true && forceValue === true,
      getFieldConfig: (sch, vals) => {
        const isForceOn = vals?.isForce === true;
        const fgId = Array.isArray(sch.forceGroup) && sch.forceGroup.length > 0
          ? sch.forceGroup[0]?.id
          : null;
        return {
          id: 'system-force-group',
          name: 'forceGroup',
          label: t(TRANSLATION_KEYS.LABEL_FORCE_GROUP, 'Force Group'),
          sectionId: 'system-section',
          component: 'picker',
          description: t(
            TRANSLATION_KEYS.DESCRIPTION_FORCE_GROUP_FROM_GROUP,
            'Force group values from the configured force group.',
          ),
          targetSchema: 'parameter-items',
          sourceUrl: fgId
            ? `/api/all-relations/parameter-groups/${encodeURIComponent(
                String(fgId),
              )}/parameter-items/HAS_PARAMETER_ITEM?direction=both`
            : '/api/all-relations/parameter-groups/{{formSchema.forceGroup.[0].id}}/parameter-items/HAS_PARAMETER_ITEM?direction=both',
          referenceSchema: 'parameter-groups',
          referenceRelationTypeId: 'HAS_PARAMETER_ITEM',
          referenceEntityId: fgId || '{{formSchema.forceGroup.[0].id}}',
          metadata: {
            ...SYSTEM_PARAMETER_GROUP_PICKER_FIELD,
          },
          validation: {
            required: isForceOn,
          },
          colSpan: 1,
          queryParams: {
            parameterType: 'force-group',
          },
        };
      },
      getValue: (vals) => Array.isArray(vals?.forceGroup) ? vals.forceGroup : vals?.forceGroup ? [vals.forceGroup] : [],
      onChange: (value, onChange) => onChange('forceGroup', value),
      group: 'main',
      order: 3.5,
    });

    fields.push({
      field: {
        id: 'system-force',
        name: 'isForce',
        label: t(TRANSLATION_KEYS.LABEL_FORCE, 'Force'),
        sectionId: 'system-section',
        component: 'switch',
        icon: 'Zap',
        order: 3,
        colSpan: 1,
      },
      shouldShow: () => schema.allowDataForce === true,
      getFieldConfig: () => ({
        id: 'system-force',
        name: 'isForce',
        label: t(TRANSLATION_KEYS.LABEL_FORCE, 'Force'),
        sectionId: 'system-section',
        component: 'switch',
        icon: 'Zap',
        colSpan: 1,
      }),
      getValue: (vals) => vals?.isForce === true,
      onChange: (value, onChange) => {
        if (value === true) {
          onChange('isForce', true);
          return;
        }
        applyForceOffFieldClears(onChange);
      },
      group: 'switches',
      order: 3,
    });
  }

  if (schema.allowDataBookmark === true) {
    fields.push({
      field: {
        id: 'system-bookmark',
        name: 'isBookmarked',
        label: t(TRANSLATION_KEYS.LABEL_BOOKMARK, 'Bookmark'),
        sectionId: 'system-section',
        component: 'switch',
        icon: 'Bookmark',
        order: 2,
        colSpan: 1,
      },
      shouldShow: () => schema.allowDataBookmark === true,
      getFieldConfig: () => ({
        id: 'system-bookmark',
        name: 'isBookmarked',
        label: t(TRANSLATION_KEYS.LABEL_BOOKMARK, 'Bookmark'),
        sectionId: 'system-section',
        component: 'switch',
        icon: 'Bookmark',
        colSpan: 1,
      }),
      getValue: (vals) => vals?.isBookmarked === true,
      onChange: (value, onChange) => onChange('isBookmarked', value),
      group: 'switches',
      order: 2,
    });
  }

  // Force reason (conditional on force being enabled)
  if (schema.allowDataForce === true) {
    fields.push({
      field: {
        id: 'system-force-reason',
        name: 'forceReason',
        label: t(TRANSLATION_KEYS.LABEL_FORCE_REASON, 'Force Reason'),
        sectionId: 'system-section',
        component: 'textarea',
        // Force path: force reason is required whenever Force is on (same as dueDate).
        validation: {
          required: forceValue,
        },
        colSpan: 3,
        order: 5,
      },
      shouldShow: () => schema.allowDataForce === true && forceValue === true,
      getFieldConfig: (_sch, vals) => {
        const isForceOn = vals?.isForce === true;
        return {
        id: 'system-force-reason',
        name: 'forceReason',
        label: t(TRANSLATION_KEYS.LABEL_FORCE_REASON, 'Force Reason'),
        sectionId: 'system-section',
        component: 'textarea',
        validation: {
          required: isForceOn,
        },
        colSpan: 3,
      };
      },
      getValue: (vals) => vals?.forceReason || '',
      onChange: (value, onChange) => onChange('forceReason', value),
      group: 'main',
      order: 5,
    });
  }

  // Main fields (entityCode, assignedTo, dueDate, status, entityType)
  if (schema.allowDataEntityCode === true) {
    const hasSerializationStrategy =
      schema.serializationStrategy != null &&
      typeof schema.serializationStrategy === 'object';
    fields.push({
      field: {
        id: 'system-entity-code',
        name: 'entityCode',
        label: t(TRANSLATION_KEYS.LABEL_ENTITY_CODE, '{name} Code', named),
        sectionId: 'system-section',
        component: 'text',
        role: 'code',
        placeholder: hasSerializationStrategy
          ? t(TRANSLATION_KEYS.SCHEMA_LABEL_ENTITY_CODE_AUTO, 'Auto-generated from serialization strategy')
          : t(TRANSLATION_KEYS.PLACEHOLDER_ENTITY_CODE, 'Enter {name} code', named),
        description: hasSerializationStrategy
          ? t(TRANSLATION_KEYS.SCHEMA_LABEL_ENTITY_CODE_AUTO, 'Auto-generated from serialization strategy')
          : undefined,
        validation: {
          required: !hasSerializationStrategy && isRequiredSystemSectionField(schema, 'entityCode'),
        },
        order: 9,
        colSpan: 1,
      },
      shouldShow: (_sch, vals) => {
        if (schema.allowDataEntityCode !== true) return false;
        // Auto-serialized codes belong in the form header until generated — avoid empty inputs.
        if (hasSerializationStrategy) {
          const code = typeof vals?.entityCode === 'string' ? vals.entityCode.trim() : '';
          return code !== '';
        }
        return true;
      },
      getFieldConfig: (sch) => {
        const auto =
          sch.serializationStrategy != null && typeof sch.serializationStrategy === 'object';
        return {
          id: 'system-entity-code',
          name: 'entityCode',
          label: t(TRANSLATION_KEYS.LABEL_ENTITY_CODE, '{name} Code', named),
          sectionId: 'system-section',
          component: 'text',
          role: 'code',
          placeholder: auto
            ? t(TRANSLATION_KEYS.SCHEMA_LABEL_ENTITY_CODE_AUTO, 'Auto-generated from serialization strategy')
            : t(TRANSLATION_KEYS.PLACEHOLDER_ENTITY_CODE, 'Enter {name} code', named),
          description: auto
            ? t(TRANSLATION_KEYS.SCHEMA_LABEL_ENTITY_CODE_AUTO, 'Auto-generated from serialization strategy')
            : undefined,
          readonly: auto,
          validation: {
            required: !auto && isRequiredSystemSectionField(sch, 'entityCode'),
          },
          colSpan: 1,
        };
      },
      getValue: (vals) => (typeof vals?.entityCode === 'string' ? vals.entityCode : vals?.entityCode ?? ''),
      onChange: (value, onChange) => onChange('entityCode', value),
      group: 'main',
      order: 9,
    });
  }

  if (schema.allowDataAssignedTo === true) {
    fields.push({
      field: {
        id: 'system-assigned-to',
        name: 'assignedTo',
        label: t(TRANSLATION_KEYS.LABEL_ASSIGNED_TO, 'Assigned To'),
        sectionId: 'system-section',
        component: 'picker',
        targetSchema: 'users',
        validation: {
          required: isRequiredSystemSectionField(schema, 'assignedTo'),
        },
        metadata: {
          allowMultiselect: false,
        },
        order: 11,
        colSpan: 1,
      },
      shouldShow: () => schema.allowDataAssignedTo === true,
      getFieldConfig: (sch) => ({
        id: 'system-assigned-to',
        name: 'assignedTo',
        label: t(TRANSLATION_KEYS.LABEL_ASSIGNED_TO, 'Assigned To'),
        sectionId: 'system-section',
        component: 'picker',
        targetSchema: 'users',
        validation: {
          required: isRequiredSystemSectionField(sch, 'assignedTo'),
        },
        metadata: {
          allowMultiselect: false,
        },
        colSpan: 1,
      }),
      getValue: (vals) => Array.isArray(vals?.assignedTo) ? vals.assignedTo : vals?.assignedTo ? [vals.assignedTo] : [],
      onChange: (value, onChange) => onChange('assignedTo', value),
      group: 'main',
      order: 11,
    });
  }

  if (schema.allowDataAssignedToProcessDefinition === true) {
    const approvalGatesLockedForValues = (vals: any) =>
      shouldLockInitiatorOwnedApprovalFields({
        initiatorUserId: options?.initiatorUserId,
        actingUserId: options?.actingUserId,
        createdBy: vals?.createdBy,
      });

    fields.push({
      field: {
        id: 'system-approval-to-post-level',
        name: 'approvalToPostLevel',
        label: t(TRANSLATION_KEYS.LABEL_APPROVAL_TO_POST_LEVEL, 'Approval To Post Level'),
        sectionId: 'system-section',
        component: 'select',
        description: t(
          TRANSLATION_KEYS.DESCRIPTION_APPROVAL_TO_POST_LEVEL,
          'Target post level for process-definition approval (same options as process activities).',
        ),
        targetSchema: 'parameter-items',
        referenceSchema: 'parameter-groups',
        referenceRelationTypeId: 'HAS_PARAMETER_ITEM',
        referenceEntityId: POST_LEVEL_PARAMETER_GROUP_ID,
        validation: {
          required: isRequiredSystemSectionField(schema, 'approvalToPostLevel'),
        },
        disabled: approvalGatesLockedForValues(values),
        readonly: approvalGatesLockedForValues(values),
        order: 12,
        colSpan: 1,
      },
      shouldShow: () => schema.allowDataAssignedToProcessDefinition === true,
      getFieldConfig: (sch, vals) => {
        const locked = approvalGatesLockedForValues(vals);
        return {
          id: 'system-approval-to-post-level',
          name: 'approvalToPostLevel',
          label: t(TRANSLATION_KEYS.LABEL_APPROVAL_TO_POST_LEVEL, 'Approval To Post Level'),
          sectionId: 'system-section',
          component: 'select',
          description: t(
            TRANSLATION_KEYS.DESCRIPTION_APPROVAL_TO_POST_LEVEL,
            'Target post level for process-definition approval (same options as process activities).',
          ),
          targetSchema: 'parameter-items',
          referenceSchema: 'parameter-groups',
          referenceRelationTypeId: 'HAS_PARAMETER_ITEM',
          referenceEntityId: POST_LEVEL_PARAMETER_GROUP_ID,
          validation: {
            required: isRequiredSystemSectionField(sch, 'approvalToPostLevel'),
          },
          disabled: locked,
          readonly: locked,
          colSpan: 1,
        };
      },
      getValue: (vals) =>
        Array.isArray(vals?.approvalToPostLevel)
          ? vals.approvalToPostLevel
          : vals?.approvalToPostLevel
            ? [vals.approvalToPostLevel]
            : [],
      onChange: (value, onChange) => onChange('approvalToPostLevel', value),
      group: 'main',
      order: 12,
    });

    fields.push({
      field: {
        id: 'system-require-my-approval',
        name: 'requireMyApproval',
        label: t(TRANSLATION_KEYS.LABEL_REQUIRE_MY_APPROVAL, 'Require My Approval'),
        sectionId: 'system-section',
        component: 'switch',
        disabled: approvalGatesLockedForValues(values),
        readonly: approvalGatesLockedForValues(values),
        order: 19,
        colSpan: 1,
      },
      shouldShow: () => schema.allowDataAssignedToProcessDefinition === true,
      getFieldConfig: (_sch, vals) => {
        const locked = approvalGatesLockedForValues(vals);
        return {
          id: 'system-require-my-approval',
          name: 'requireMyApproval',
          label: t(TRANSLATION_KEYS.LABEL_REQUIRE_MY_APPROVAL, 'Require My Approval'),
          sectionId: 'system-section',
          component: 'switch',
          disabled: locked,
          readonly: locked,
          colSpan: 1,
        };
      },
      getValue: (vals) => vals?.requireMyApproval === true,
      onChange: (value, onChange) => onChange('requireMyApproval', value),
      group: 'switches',
      order: 19,
    });
  }

  if (schema.allowDataDueDate === true || schema.allowDataForce === true) {
    // When Force is on: after Force (3) and Force Group (3.5). Otherwise stays with main fields.
    const dueDateOrderForValues = (vals: any) =>
      schema.allowDataForce === true && vals?.isForce === true ? 4 : 10;
    // Force path: due date is required whenever Force is on.
    // allowDataDueDate path: required only when listed in requiredSystemSectionFields.
    const isDueDateRequiredForValues = (sch: FormSchema, vals: any) =>
      (sch.allowDataForce === true && vals?.isForce === true) ||
      isRequiredSystemSectionField(sch, 'dueDate');
    const shouldShowDueDate = (sch: FormSchema, vals: any) =>
      sch.allowDataDueDate === true ||
      (sch.allowDataForce === true && vals?.isForce === true);

    const dueDateMinDistance = buildDueDateMinimumDistanceValidation(schema, t);

    fields.push({
      field: {
        id: 'system-due-date',
        name: 'dueDate',
        label: t(TRANSLATION_KEYS.LABEL_DUE_DATE, 'Due Date'),
        sectionId: 'system-section',
        component: 'date',
        role: 'duedate',
        validation: {
          required: isDueDateRequiredForValues(schema, values),
          ...(dueDateMinDistance ?? {}),
        },
        order: dueDateOrderForValues(values),
        colSpan: 1,
      },
      shouldShow: (sch, vals) => shouldShowDueDate(sch, vals),
      getFieldConfig: (sch, vals) => {
        const minDistance = buildDueDateMinimumDistanceValidation(sch, t);
        return {
          id: 'system-due-date',
          name: 'dueDate',
          label: t(TRANSLATION_KEYS.LABEL_DUE_DATE, 'Due Date'),
          sectionId: 'system-section',
          component: 'date',
          role: 'duedate',
          validation: {
            required: isDueDateRequiredForValues(sch, vals),
            ...(minDistance ?? {}),
          },
          colSpan: 1,
        };
      },
      getValue: (vals) => vals?.dueDate || '',
      onChange: (value, onChange) => onChange('dueDate', value),
      group: 'main',
      order: dueDateOrderForValues(values),
    });
  }

  if (schema.allowDataStartDate === true) {
    fields.push({
      field: {
        id: 'system-start-date',
        name: 'startDate',
        label: t(TRANSLATION_KEYS.LABEL_START_DATE, 'Start Date'),
        sectionId: 'system-section',
        component: 'date',
        role: 'startdate',
        validation: {
          required: isRequiredSystemSectionField(schema, 'startDate'),
          custom: (startValue: unknown) => {
            const startDate = normalizeDateToken(startValue);
            if (!startDate) return { isValid: true };
            const dueDate = normalizeDateToken(values?.dueDate);
            if (!dueDate) return { isValid: true };
            if (startDate <= dueDate) return { isValid: true };
            return {
              isValid: false,
              error: t(
                TRANSLATION_KEYS.VALIDATION_START_DATE_BEFORE_DUE_DATE,
                'Start date must be less than or equal to due date.',
              ),
            };
          },
        },
        order: 9,
        colSpan: 1,
      },
      shouldShow: () => schema.allowDataStartDate === true,
      getFieldConfig: (sch, vals) => ({
        id: 'system-start-date',
        name: 'startDate',
        label: t(TRANSLATION_KEYS.LABEL_START_DATE, 'Start Date'),
        sectionId: 'system-section',
        component: 'date',
        role: 'startdate',
        validation: {
          required: isRequiredSystemSectionField(sch, 'startDate'),
          custom: (startValue: unknown) => {
            const startDate = normalizeDateToken(startValue);
            if (!startDate) return { isValid: true };
            const dueDate = normalizeDateToken(vals?.dueDate);
            if (!dueDate) return { isValid: true };
            if (startDate <= dueDate) return { isValid: true };
            return {
              isValid: false,
              error: t(
                TRANSLATION_KEYS.VALIDATION_START_DATE_BEFORE_DUE_DATE,
                'Start date must be less than or equal to due date.',
              ),
            };
          },
        },
        colSpan: 1,
      }),
      getValue: (vals) => vals?.startDate || '',
      onChange: (value, onChange) => onChange('startDate', value),
      group: 'main',
      order: 9,
    });
  }

  if (hasStatusLookup) {
    fields.push({
      field: {
        id: 'system-status',
        name: 'status',
        label: t(TRANSLATION_KEYS.LABEL_STATUS, 'Status'),
        sectionId: 'system-section',
        component: 'picker',
        description: t(
          TRANSLATION_KEYS.DESCRIPTION_STATUS_FROM_GROUP,
          'Status for this record from the configured status group.',
        ),
        ...buildSystemLookupPickerParts(statusSource, {
          groupTemplatePath: 'formSchema.statusGroup.[0].id',
          parameterType: 'status',
        }),
        validation: {
          required: isRequiredSystemSectionField(schema, 'status'),
        },
        role: 'status',
        order: 8,
        colSpan: 1,
      },
      shouldShow: () => hasStatusLookup === true,
      getFieldConfig: (sch) => {
        const source = resolveLookupSource(sch.statusGroup, sch.statusTargetSchema);
        return {
          id: 'system-status',
          name: 'status',
          label: t(TRANSLATION_KEYS.LABEL_STATUS, 'Status'),
          sectionId: 'system-section',
          component: 'picker',
          description: t(
            TRANSLATION_KEYS.DESCRIPTION_STATUS_FROM_GROUP,
            'Status for this record from the configured status group.',
          ),
          ...buildSystemLookupPickerParts(source, {
            groupTemplatePath: 'formSchema.statusGroup.[0].id',
            parameterType: 'status',
          }),
          validation: {
            required: isRequiredSystemSectionField(sch, 'status'),
          },
          role: 'status',
          colSpan: 1,
        };
      },
      getValue: (vals) => Array.isArray(vals?.status) ? vals.status : (vals?.status ? [vals.status] : []),
      onChange: (value, onChange) => onChange('status', value),
      group: 'main',
      order: 8,
    });
  }

  if (hasEntityTypeLookup) {
    fields.push({
      field: {
        id: 'system-entity-type',
        name: 'entityType',
        label: t(TRANSLATION_KEYS.LABEL_ENTITY_TYPE, '{name} Type', named),
        sectionId: 'system-section',
        component: 'picker',
        description: t(
          TRANSLATION_KEYS.DESCRIPTION_ENTITY_TYPE_FROM_GROUP,
          '{name} type for this record from the configured type group.',
          named,
        ),
        ...buildSystemLookupPickerParts(entityTypeSource, {
          groupTemplatePath: 'formSchema.entityTypeGroup.[0].id',
          parameterType: 'entity-type',
          mustSelectLeaves: true,
        }),
        validation: {
          required: isRequiredSystemSectionField(schema, 'entityType'),
        },
        role: 'entityType',
        mustSelectLeaves: true,
        order: 7,
        // Half-width in the 2-col system grid (pairs with entityCategory / status).
        colSpan: 1,
      },
      shouldShow: () => hasEntityTypeLookup === true,
      getFieldConfig: (sch, vals) => {
        const source = resolveLookupSource(sch.entityTypeGroup, sch.entityTypeTargetSchema);
        const lockedByLetterTemplate = isEntityTypeLockedByLetterTemplate(sch, vals);
        return {
          ...(lockedByLetterTemplate ? { disabled: true, readonly: true } : {}),
          id: 'system-entity-type',
          name: 'entityType',
          label: t(TRANSLATION_KEYS.LABEL_ENTITY_TYPE, '{name} Type', named),
          sectionId: 'system-section',
          component: 'picker',
          description: t(
            TRANSLATION_KEYS.DESCRIPTION_ENTITY_TYPE_FROM_GROUP,
            '{name} type for this record from the configured type group.',
            named,
          ),
          ...buildSystemLookupPickerParts(source, {
            groupTemplatePath: 'formSchema.entityTypeGroup.[0].id',
            parameterType: 'entity-type',
            mustSelectLeaves: true,
          }),
          validation: {
            required: isRequiredSystemSectionField(sch, 'entityType'),
          },
          role: 'entityType',
          mustSelectLeaves: true,
          colSpan: 1,
        };
      },
      getValue: (vals) => Array.isArray(vals?.entityType) ? vals.entityType : (vals?.entityType ? [vals.entityType] : []),
      onChange: (value, onChange) => onChange('entityType', value),
      group: 'main',
      order: 7,
    });
  }

  if (hasEntityCategoryLookup) {
    fields.push({
      field: {
        id: 'system-entity-category',
        name: 'entityCategory',
        label: t(TRANSLATION_KEYS.LABEL_ENTITY_CATEGORY, '{name} Category', named),
        sectionId: 'system-section',
        component: 'picker',
        description: t(
          TRANSLATION_KEYS.DESCRIPTION_ENTITY_CATEGORY_FROM_GROUP,
          '{name} category for this record from the configured category group.',
          named,
        ),
        ...buildSystemLookupPickerParts(entityCategorySource, {
          groupTemplatePath: 'formSchema.entityCategoryGroup.[0].id',
          parameterType: 'entity-type',
          mustSelectLeaves: true,
        }),
        validation: {
          required: isRequiredSystemSectionField(schema, 'entityCategory'),
        },
        role: 'entityCategory',
        mustSelectLeaves: true,
        order: 7.5,
        // Half-width in the 2-col system grid (pairs with entityType).
        colSpan: 1,
      },
      shouldShow: () => hasEntityCategoryLookup === true,
      getFieldConfig: (sch) => {
        const source = resolveLookupSource(
          sch.entityCategoryGroup,
          sch.entityCategoryTargetSchema,
        );
        return {
          id: 'system-entity-category',
          name: 'entityCategory',
          label: t(TRANSLATION_KEYS.LABEL_ENTITY_CATEGORY, '{name} Category', named),
          sectionId: 'system-section',
          component: 'picker',
          description: t(
            TRANSLATION_KEYS.DESCRIPTION_ENTITY_CATEGORY_FROM_GROUP,
            '{name} category for this record from the configured category group.',
            named,
          ),
          ...buildSystemLookupPickerParts(source, {
            groupTemplatePath: 'formSchema.entityCategoryGroup.[0].id',
            parameterType: 'entity-type',
            mustSelectLeaves: true,
          }),
          validation: {
            required: isRequiredSystemSectionField(sch, 'entityCategory'),
          },
          role: 'entityCategory',
          mustSelectLeaves: true,
          colSpan: 1,
        };
      },
      getValue: (vals) => Array.isArray(vals?.entityCategory) ? vals.entityCategory : (vals?.entityCategory ? [vals.entityCategory] : []),
      onChange: (value, onChange) => onChange('entityCategory', value),
      group: 'main',
      order: 7.5,
    });
  }

  if (isReferenceEntityFeatureConfigured(schema)) {
    fields.push({
      field: {
        id: 'system-reference-entity',
        name: 'referenceEntity',
        label: t(TRANSLATION_KEYS.LABEL_REFERENCE_ENTITY, 'Reference to {name}', named),
        sectionId: 'system-section',
        component: 'picker',
        targetSchema: schema.id,
        description: t(
          TRANSLATION_KEYS.DESCRIPTION_REFERENCE_ENTITY,
          'Choose another {entity} to reference for this record.',
          { entity: getEntityName(schema) },
        ),
        excludeIds: ['{{formData.id}}'],
        validation: {
          required: isReferenceEntityRequired(schema, values),
        },
        role: 'referenceEntity',
        order: 12,
        colSpan: 3,
      },
      shouldShow: (_sch, vals) => shouldShowReferenceEntityField(schema, vals),
      getFieldConfig: (sch, vals) => ({
        id: 'system-reference-entity',
        name: 'referenceEntity',
        label: t(TRANSLATION_KEYS.LABEL_REFERENCE_ENTITY, 'Reference to {name}', named),
        sectionId: 'system-section',
        component: 'picker',
        targetSchema: sch.id,
        description: t(
          TRANSLATION_KEYS.DESCRIPTION_REFERENCE_ENTITY,
          'Choose another {entity} to reference for this record.',
          { entity: getEntityName(sch) },
        ),
        excludeIds: ['{{formData.id}}'],
        metadata: {
          ...SYSTEM_TARGET_SCHEMA_PICKER_FIELD,
        },
        validation: {
          required: isReferenceEntityRequired(sch, vals),
        },
        role: 'referenceEntity',
        colSpan: 3,
      }),
      getValue: (vals) => {
        if (vals?.referenceEntity === undefined || vals?.referenceEntity === null) return [];
        return Array.isArray(vals.referenceEntity)
          ? vals.referenceEntity
          : [vals.referenceEntity];
      },
      onChange: (value, onChange) => onChange('referenceEntity', value),
      group: 'main',
      order: 12,
    });
  }

  // Hierarchical parent field
  if (schema.allowHierarchicalParent === true) {
    fields.push({
      field: {
        id: 'system-parent',
        name: 'parent',
        label: t(TRANSLATION_KEYS.LABEL_PARENT_HIERARCHICAL, 'Parent (hierarchical)'),
        sectionId: 'system-section',
        component: 'picker',
        targetSchema: schema.id,
        description: t(TRANSLATION_KEYS.DESCRIPTION_PARENT_HIERARCHICAL, 'Choose a parent {entity} for hierarchical view', { entity: getEntityName(schema) }),
        validation: {
          required: isRequiredSystemSectionField(schema, 'parent'),
        },
        order: 13,
        // Full-width in the 3-col system grid.
        colSpan: 3,
      },
      shouldShow: () => schema.allowHierarchicalParent === true,
      getFieldConfig: (sch, vals) => ({
        id: 'system-parent',
        name: 'parent',
        label: t(TRANSLATION_KEYS.LABEL_PARENT_HIERARCHICAL, 'Parent (hierarchical)'),
        sectionId: 'system-section',
        component: 'picker',
        targetSchema: sch.id,
        description: t(TRANSLATION_KEYS.DESCRIPTION_PARENT_HIERARCHICAL, 'Choose a parent {entity} for hierarchical view', { entity: getEntityName(sch) }),
        validation: {
          required: isRequiredSystemSectionField(sch, 'parent'),
        },
        colSpan: 3,
      }),
      getValue: (vals) => {
        const parentId = extractFirstId(vals?.parent);
        if (!parentId) return null;
        return vals?.parent;
      },
      onChange: (value, onChange) => {
        onChange('parent', extractFirstId(value) ?? null);
      },
      group: 'main',
      order: 13,
    });
  }

  // Multi-select fields (companies, tenants)
  if (schema.canSelectMultiCompanies === true) {
    fields.push({
      field: {
        id: 'system-all-companies',
        name: 'allCompanies',
        label: t(TRANSLATION_KEYS.LABEL_ALL_COMPANIES, 'All Companies'),
        sectionId: 'system-section',
        component: 'switch',
        compact: true,
        description: t(
          TRANSLATION_KEYS.DESCRIPTION_ALL_COMPANIES,
          'When enabled, this record is available across all companies.',
        ),
        order: 15,
        colSpan: 1,
      },
      shouldShow: () => schema.canSelectMultiCompanies === true,
      getFieldConfig: () => ({
        id: 'system-all-companies',
        name: 'allCompanies',
        label: t(TRANSLATION_KEYS.LABEL_ALL_COMPANIES, 'All Companies'),
        sectionId: 'system-section',
        component: 'switch',
        compact: true,
        description: t(
          TRANSLATION_KEYS.DESCRIPTION_ALL_COMPANIES,
          'When enabled, this record is available across all companies.',
        ),
        colSpan: 1,
      }),
      getValue: (vals) => vals?.allCompanies !== false,
      onChange: (value, onChange) => {
        const nextValue = value === true;
        onChange('allCompanies', nextValue);
        if (nextValue) {
          onChange('relatedCompanies', []);
        }
      },
      group: 'multi-select',
      rowGroup: 'company-scope',
      order: 15,
    });

    fields.push({
      // Related Companies: options load via `/api/data/companies` (PopupPicker → fetchOptionsFromSchemaOrUrl).
      // Never use `CompanySelector` as api callerName here — it bypasses tenant/company injection and returns
      // the global companies list. Leaving callerName unset keeps normal client scoping for this field.
      field: {
        id: 'system-related-companies',
        name: 'relatedCompanies',
        label: t(TRANSLATION_KEYS.LABEL_RELATED_COMPANIES, 'Related Companies'),
        sectionId: 'system-section',
        component: 'picker',
        targetSchema: 'companies',
        description: schema.isNotCompanyBased === true
          ? t(TRANSLATION_KEYS.DESCRIPTION_RELATED_COMPANIES_OPTIONAL, 'Choose one or more companies related to this record (optional).')
          : t(TRANSLATION_KEYS.DESCRIPTION_RELATED_COMPANIES_REQUIRED, 'Choose one or more companies related to this record. Required for company-based schemas.'),
        validation: {
          required:
            isRequiredSystemSectionField(schema, 'relatedCompanies') &&
            schema.isNotCompanyBased !== true &&
            values?.allCompanies !== true,
        },
        disabled: values?.allCompanies === true,
        metadata: {
          allowMultiselect: true,
        },
        order: 14,
        colSpan: 1,
      },
      shouldShow: () => schema.canSelectMultiCompanies === true,
      getFieldConfig: (sch, vals) => ({
        id: 'system-related-companies',
        name: 'relatedCompanies',
        label: t(TRANSLATION_KEYS.LABEL_RELATED_COMPANIES, 'Related Companies'),
        sectionId: 'system-section',
        component: 'picker',
        targetSchema: 'companies',
        description: sch.isNotCompanyBased === true
          ? t(
              TRANSLATION_KEYS.DESCRIPTION_RELATED_COMPANIES_OPTIONAL,
              'Choose one or more companies related to this record (optional).',
            )
          : t(
              TRANSLATION_KEYS.DESCRIPTION_RELATED_COMPANIES_REQUIRED,
              'Choose one or more companies related to this record. Required for company-based schemas.',
            ),
        validation: {
          required:
            isRequiredSystemSectionField(sch, 'relatedCompanies') &&
            sch.isNotCompanyBased !== true &&
            vals?.allCompanies !== true,
        },
        disabled: vals?.allCompanies === true,
        metadata: {
          allowMultiselect: true,
        },
        colSpan: 1,
      }),
      getValue: (vals) => {
        const raw = vals?.relatedCompanies || [];
        if (!Array.isArray(raw) || raw.length === 0) return raw;
        // Normalize so label/name translation arrays become strings (avoid [object Object] in UI).
        // Uses current language from useLanguageStore inside normalizeOptionArray → resolveDisplayLabel.
        return normalizeOptionArray(raw);
      },
      onChange: (value, onChange) => {
        onChange('relatedCompanies', value);
        if (Array.isArray(value) && value.length > 0) {
          onChange('allCompanies', false);
        }
      },
      group: 'multi-select',
      rowGroup: 'company-scope',
      order: 14,
    });
  }

  if (schema.allowDataRelatedTenants === true) {
    fields.push({
      field: {
        id: 'system-all-tenants',
        name: 'allTenants',
        label: t(TRANSLATION_KEYS.LABEL_ALL_TENANTS, 'All Tenants'),
        sectionId: 'system-section',
        component: 'switch',
        compact: true,
        description: t(
          TRANSLATION_KEYS.DESCRIPTION_ALL_TENANTS,
          'When enabled, this record is available across all tenants.',
        ),
        order: 17,
        colSpan: 1,
      },
      shouldShow: () => schema.allowDataRelatedTenants === true,
      getFieldConfig: () => ({
        id: 'system-all-tenants',
        name: 'allTenants',
        label: t(TRANSLATION_KEYS.LABEL_ALL_TENANTS, 'All Tenants'),
        sectionId: 'system-section',
        component: 'switch',
        compact: true,
        description: t(
          TRANSLATION_KEYS.DESCRIPTION_ALL_TENANTS,
          'When enabled, this record is available across all tenants.',
        ),
        colSpan: 1,
      }),
      getValue: (vals) => vals?.allTenants !== false,
      onChange: (value, onChange) => {
        const nextValue = value === true;
        onChange('allTenants', nextValue);
        if (nextValue) {
          onChange('relatedTenants', []);
        }
      },
      group: 'multi-select',
      rowGroup: 'tenant-scope',
      order: 17,
    });

    fields.push({
      field: {
        id: 'system-related-tenants',
        name: 'relatedTenants',
        label: t(TRANSLATION_KEYS.LABEL_RELATED_TENANTS, 'Related Tenants'),
        sectionId: 'system-section',
        component: 'picker',
        targetSchema: 'tenants',
        metadata: {
          callerName: 'TenantSelector',
          allowMultiselect: true,
        },
        description: t(TRANSLATION_KEYS.DESCRIPTION_RELATED_TENANTS_OPTIONAL, 'Choose one or more tenants related to this record (optional).'),
        validation: {
          required: isRequiredSystemSectionField(schema, 'relatedTenants'),
        },
        disabled: values?.allTenants !== false,
        order: 16,
        colSpan: 1,
      },
      shouldShow: () => schema.allowDataRelatedTenants === true,
      getFieldConfig: (sch, vals) => ({
        id: 'system-related-tenants',
        name: 'relatedTenants',
        label: t(TRANSLATION_KEYS.LABEL_RELATED_TENANTS, 'Related Tenants'),
        sectionId: 'system-section',
        component: 'picker',
        targetSchema: 'tenants',
        metadata: {
          callerName: 'TenantSelector',
          allowMultiselect: true,
        },
        description: t(TRANSLATION_KEYS.DESCRIPTION_RELATED_TENANTS_OPTIONAL, 'Choose one or more tenants related to this record (optional).'),
        validation: {
          required: isRequiredSystemSectionField(sch, 'relatedTenants'),
        },
        disabled: vals?.allTenants !== false,
        colSpan: 1,
      }),
      getValue: (vals) => {
        const raw = vals?.relatedTenants || [];
        if (!Array.isArray(raw) || raw.length === 0) return raw;
        return normalizeOptionArray(raw);
      },
      onChange: (value, onChange) => {
        onChange('relatedTenants', value);
        if (Array.isArray(value) && value.length > 0) {
          onChange('allTenants', false);
        }
      },
      group: 'multi-select',
      rowGroup: 'tenant-scope',
      order: 16,
    });
  }

  // Do not filter by shouldShow here — callers (FormSystemSection, validation)
  // gate visibility themselves. Filtering here dropped Force-only dueDate from
  // the reserved-name set while isForce was false, which let the virtual
  // dueDate field leak into the first business section.
  return fields.sort((a, b) => (a.order || 999) - (b.order || 999));
};

export { validateSystemSectionFields } from '@/gradian-ui/form-builder/utils/validate-system-section-fields';
export type { ValidateSystemSectionFieldsParams } from '@/gradian-ui/form-builder/utils/validate-system-section-fields';
export { getSystemSectionFieldNamesShownInForm } from '@/gradian-ui/form-builder/utils/system-section-form-fields';
