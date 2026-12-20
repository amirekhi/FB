// Base Repository
// Generic repository implementation for JSON file storage

import { ulid } from 'ulid';
import { IRepository } from '../interfaces/repository.interface';
import { BaseEntity, FilterParams } from '../types/base.types';
import { readSchemaData, writeSchemaData, ensureSchemaCollection } from '../utils/data-storage.util';
import { EntityNotFoundError } from '../errors/domain.errors';
import { processPasswordFields } from '../utils/password-processor.util';
import { processSensitiveFields } from '../utils/sensitive-field-processor.util';
import { applySchemaDefaults } from '../utils/default-processor.util';
import { entityMatchesSearch } from '../utils/entity-role-search.util';
import { getSchemaById } from '@/gradian-ui/schema-manager/utils/schema-registry.server';
import type { FormSchema } from '@/gradian-ui/schema-manager/types/form-schema';
import { stripApiKeyPreviewFields } from '@/gradian-ui/shared/utils/api-key-utils';
import {
  entityMatchesCompanyIds,
  normalizeCompanyIdsParam,
} from '../utils/entity-company-scope.util';
import { filterActiveEntities, isEntityDeleted } from '../utils/entity-deleted.util';
import { softDeleteEntityCascade } from '../utils/entity-soft-delete.util';
import {
  filterEntitiesByGenoraFilter,
  parseGenoraFilterParam,
} from '@/gradian-ui/data-display/utils/matches-genora-filter.util';
import { entityMatchesCalendarDateFilter } from '../utils/calendar-date-overlap.util';

const FLAT_FILTER_EXCLUDED_KEYS = [
  'search',
  'status',
  'category',
  'page',
  'limit',
  'sortBy',
  'sortOrder',
  'includeIds',
  'excludeIds',
  'companyId',
  'companyIds',
  'createdByIds',
  'assignedToIds',
  'tenantIds',
  'allowDataRelatedTenants',
  'allowDataRelatedCompanies',
  'calculationArray',
  'includeRelationCalculations',
  'includeAllFields',
  // API-only: skip picker/KV hydration (must not filter entity fields)
  'includeFieldEnrichment',
  'allTenants',
  'sortArray',
  'includeDeleted',
  // Applied by the due-date / calendar-window filter, not as entity fields.
  'fromDueDate',
  'toDueDate',
  'calendarOverlap',
  'calendarStartField',
  'calendarDueField',
  // Genora nested filter tree — applied separately
  'filter',
] as const;

export class BaseRepository<T extends BaseEntity> implements IRepository<T> {
  constructor(protected schemaId: string) {
    ensureSchemaCollection(schemaId);
  }

  /**
   * Apply filters to entities
   */
  protected applyFilters(entities: T[], filters?: FilterParams, schema?: FormSchema | null): T[] {
    if (!filters) {
      return filterActiveEntities(entities);
    }

    let filtered = filterActiveEntities(
      [...entities],
      filters.includeDeleted === true || filters.includeDeleted === 'true',
    );

    // Include IDs filter - only show items with these IDs
    const includeIdsList = (
      Array.isArray(filters.includeIds)
        ? filters.includeIds
        : typeof filters.includeIds === 'string'
          ? filters.includeIds.split(',')
          : []
    )
      .map((id) => String(id).trim())
      .filter(Boolean);
    const hasIncludeIds = includeIdsList.length > 0;
    if (hasIncludeIds) {
      const includeIdSet = new Set(includeIdsList);
      filtered = filtered.filter((entity: any) =>
        includeIdSet.has(String(entity?.id ?? '').trim()),
      );
    }

    // Exclude IDs filter - exclude items with these IDs
    if (filters.excludeIds) {
      const excludeIds = Array.isArray(filters.excludeIds)
        ? filters.excludeIds
        : typeof filters.excludeIds === 'string'
          ? filters.excludeIds.split(',').map(id => id.trim())
          : [];
      filtered = filtered.filter((entity: any) => !excludeIds.includes(entity.id));
    }

    // Search filter: schema role fields (title, subtitle, description, code) then legacy columns
    if (filters.search) {
      const searchQuery = String(filters.search);
      filtered = filtered.filter((entity: any) => entityMatchesSearch(schema, entity, searchQuery));
    }

    // Status filter
    if (filters.status) {
      const requested = String(filters.status)
        .split(',')
        .map((v) => v.trim().toLowerCase())
        .filter((v) => v.length > 0);

      const extractStatusTokens = (value: unknown): string[] => {
        if (value == null) return [];
        if (Array.isArray(value)) {
          return value.flatMap((v) => extractStatusTokens(v));
        }
        if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') {
          return [String(value).trim().toLowerCase()].filter(Boolean);
        }
        if (typeof value === 'object') {
          const o = value as Record<string, unknown>;
          const tokens: string[] = [];
          if (o.id != null) tokens.push(String(o.id).trim().toLowerCase());
          // Common label-ish fields we may store alongside id
          if (o.value != null) tokens.push(String(o.value).trim().toLowerCase());
          if (o.name != null) tokens.push(String(o.name).trim().toLowerCase());
          if (o.label != null) tokens.push(String(o.label).trim().toLowerCase());
          return tokens.filter((t) => t.length > 0);
        }
        return [];
      };

      if (requested.length > 0) {
        filtered = filtered.filter((entity: any) => {
          const entityTokens = extractStatusTokens(entity?.status);
          if (entityTokens.length === 0) return false;
          return entityTokens.some((t) => requested.includes(t));
        });
      }
    }

    // Due date range (inclusive), or calendar overlap when calendarOverlap is set.
    // Query params: fromDueDate, toDueDate, calendarOverlap
    const fromDueDateRaw = filters.fromDueDate;
    const toDueDateRaw = filters.toDueDate;
    if (fromDueDateRaw != null || toDueDateRaw != null) {
      filtered = filtered.filter((entity: any) =>
        entityMatchesCalendarDateFilter(
          entity ?? {},
          fromDueDateRaw,
          toDueDateRaw,
          filters.calendarOverlap,
          {
            start: typeof filters.calendarStartField === 'string' ? filters.calendarStartField : undefined,
            due: typeof filters.calendarDueField === 'string' ? filters.calendarDueField : undefined,
          },
        ),
      );
    }

    // Category filter
    if (filters.category) {
      filtered = filtered.filter((entity: any) => {
        if (Array.isArray(entity.categories)) {
          return entity.categories.includes(filters.category);
        }
        return entity.category === filters.category;
      });
    }

    // Handle companyIds filter - match entity.companyId and relatedCompanies ids.
    // allCompanies=true → skip company filter for that entity.
    // isNotCompanyBased schemas (and companies itself) are global — ignore companyIds when passed.
    // Explicit includeIds lookups (e.g. hydrate users by id) must not be company-scoped —
    // otherwise display names fall back to raw ids when the user belongs to another company.
    const shouldApplyCompanyFilter =
      !hasIncludeIds &&
      this.schemaId !== 'companies' &&
      schema?.isNotCompanyBased !== true;

    if (shouldApplyCompanyFilter && filters.companyIds) {
      const normalizedCompanyIds = normalizeCompanyIdsParam(
        filters.companyIds as string | string[],
      );
      if (normalizedCompanyIds.length > 0) {
        filtered = filtered.filter((entity: any) =>
          entityMatchesCompanyIds(entity, normalizedCompanyIds),
        );
      }
    } else if (shouldApplyCompanyFilter && filters.companyId) {
      const companyId = String(filters.companyId).trim();
      if (companyId.length > 0) {
        filtered = filtered.filter((entity: any) =>
          entityMatchesCompanyIds(entity, [companyId]),
        );
      }
    }

    // Handle createdByIds filter - comma-separated user IDs; entity.createdBy (string ID) must match one of the IDs
    if (filters.createdByIds) {
      const createdByIds = Array.isArray(filters.createdByIds)
        ? filters.createdByIds
        : typeof filters.createdByIds === 'string'
          ? filters.createdByIds.split(',').map(id => id.trim()).filter(id => id.length > 0)
          : [];
      if (createdByIds.length > 0) {
        filtered = filtered.filter((entity: any) => {
          const creatorId = entity.createdBy;
          if (creatorId == null) return false;
          const normalized = typeof creatorId === 'object' && creatorId !== null && 'id' in creatorId
            ? String(creatorId.id)
            : String(creatorId);
          return createdByIds.includes(normalized);
        });
      }
    }

    // Handle assignedToIds filter - comma-separated user IDs; entity.assignedTo array must contain an item with id in the list
    if (filters.assignedToIds) {
      const assignedToIds = Array.isArray(filters.assignedToIds)
        ? filters.assignedToIds
        : typeof filters.assignedToIds === 'string'
          ? filters.assignedToIds.split(',').map(id => id.trim()).filter(id => id.length > 0)
          : [];
      if (assignedToIds.length > 0) {
        filtered = filtered.filter((entity: any) => {
          const assigned = entity.assignedTo;
          if (!Array.isArray(assigned) || assigned.length === 0) return false;
          const entityAssignedIds = assigned
            .map((item: any) => (item && (item.id != null) ? String(item.id) : null))
            .filter((id: string | null): id is string => id != null);
          return entityAssignedIds.some((id: string) => assignedToIds.includes(id));
        });
      }
    }

    // Handle tenantIds filter - filter by multiple tenant IDs.
    // SECURITY / MULTI-TENANCY:
    // - Only applies when schema has allowDataRelatedTenants: true (passed as filter.allowDataRelatedTenants)
    // - Entities with allTenants=true remain visible to all tenants in the filter context.
    // - Filter is based on "relatedTenants" metadata when present.
    // - Entities without "relatedTenants" are visible to all tenants (not filtered out).
    if (filters.tenantIds && filters.allowDataRelatedTenants === true) {
      const tenantIds = Array.isArray(filters.tenantIds)
        ? filters.tenantIds
        : typeof filters.tenantIds === 'string'
          ? filters.tenantIds.split(',').map(id => id.trim())
          : [];

      if (tenantIds.length > 0) {
        // Normalize tenantIds: trim and filter empty strings
        const normalizedTenantIds = tenantIds
          .map((id) => String(id).trim())
          .filter((id) => id.length > 0);

        if (normalizedTenantIds.length > 0) {
          filtered = filtered.filter((entity: any) => {
            if (entity?.allTenants === true) {
              return true;
            }

            const relatedTenants = entity['relatedTenants'];
            
            // If relatedTenants is empty/undefined/null, entity is visible to all tenants
            if (!relatedTenants || !Array.isArray(relatedTenants) || relatedTenants.length === 0) {
              return true;
            }

            // If relatedTenants has values, check if any tenant ID matches
            const relatedIds = relatedTenants
              .map((item: any) => {
                if (typeof item === 'string') {
                  return String(item).trim();
                }
                if (item && item.id) {
                  return String(item.id).trim();
                }
                return null;
              })
              .filter((id: string | null): id is string => !!id);

            if (relatedIds.length > 0) {
              return relatedIds.some((id) => normalizedTenantIds.includes(id));
            }

            // If relatedTenants exists but has no valid IDs, treat as visible to all
            return true;
          });
        }
      }
    }

    // Genora nested ?filter= JSON (demo / local JSON store)
    const genoraFilter = parseGenoraFilterParam(filters.filter);
    if (genoraFilter) {
      filtered = filterEntitiesByGenoraFilter(
        filtered as Array<Record<string, unknown>>,
        genoraFilter,
        schema,
      ) as T[];
    }

    // Apply any other custom filters (excluding known keys we've already handled)
    // For unknown keys, support array field filtering by IDs via comma-separated query values:
    //   ?entityType=EXCLUSIVE_GATEWAY,INCLUSIVE_GATEWAY
    // This will match when entity.entityType is:
    //   - array of objects with { id }
    //   - array of primitive values
    Object.keys(filters).forEach(key => {
      if (!(FLAT_FILTER_EXCLUDED_KEYS as readonly string[]).includes(key)) {
        const filterValue = filters[key];
        const requestedValues = typeof filterValue === 'string'
          ? filterValue.split(',').map(v => v.trim()).filter(v => v.length > 0)
          : [];

        filtered = filtered.filter((entity: any) => {
          const entityValue = entity[key];

          if (Array.isArray(entityValue)) {
            if (requestedValues.length === 0) return true;

            const entityArrayValues = entityValue
              .map((item: any) => {
                if (item == null) return null;
                if (typeof item === 'object' && 'id' in item && item.id != null) {
                  return String(item.id);
                }
                return typeof item === 'object' ? null : String(item);
              })
              .filter((value: string | null): value is string => value != null);

            return entityArrayValues.some((value: string) => requestedValues.includes(value));
          }

          if (
            entityValue &&
            typeof entityValue === 'object' &&
            !Array.isArray(entityValue) &&
            'id' in entityValue &&
            (entityValue as any).id != null
          ) {
            if (requestedValues.length > 0) {
              return requestedValues.includes(String((entityValue as any).id));
            }
            return String((entityValue as any).id) === String(filterValue);
          }

          // Primitive comparison:
          // Query params arrive as strings, so normalize scalar comparisons.
          if (
            entityValue == null ||
            filterValue == null ||
            typeof entityValue === 'object' ||
            typeof filterValue === 'object'
          ) {
            return entityValue === filterValue;
          }

          return String(entityValue) === String(filterValue);
        });
      }
    });

    return filtered;
  }

  async findAll(filters?: FilterParams): Promise<T[]> {
    const entities = readSchemaData<T>(this.schemaId);
    let schema: FormSchema | null = null;
    const needsSchema =
      Boolean(filters?.search?.trim()) ||
      Boolean(filters?.companyIds) ||
      Boolean(filters?.companyId) ||
      Boolean(parseGenoraFilterParam(filters?.filter));
    if (needsSchema) {
      try {
        schema = await getSchemaById(this.schemaId);
      } catch {
        schema = null;
      }
    }
    return this.applyFilters(entities, filters, schema);
  }

  async findById(id: string, options?: { includeDeleted?: boolean }): Promise<T | null> {
    const entities = readSchemaData<T>(this.schemaId);
    const entity = entities.find((entry) => entry.id === id) || null;
    if (!entity) return null;
    if (!options?.includeDeleted && isEntityDeleted(entity)) return null;
    return entity;
  }

  /**
   * Clean up data by removing undefined, null, or string "undefined" values
   */
  private cleanData(data: Record<string, any>): Record<string, any> {
    const cleaned: Record<string, any> = {};
    for (const [key, value] of Object.entries(data)) {
      // Skip undefined, null, or the string "undefined"
      if (value !== undefined && value !== null && value !== 'undefined') {
        cleaned[key] = value;
      }
    }
    return cleaned;
  }

  async create(data: Omit<T, 'id' | 'createdAt' | 'updatedAt'>): Promise<T> {
    const entities = readSchemaData<T>(this.schemaId);
    
    // Apply schema defaults first (e.g., language, timezone)
    let processedData = await applySchemaDefaults(
      this.schemaId,
      stripApiKeyPreviewFields(data as Record<string, any>)
    );

    // Then process password fields if this is the users schema
    processedData = await processPasswordFields(
      this.schemaId,
      processedData
    );
    
    // Process sensitive fields for all schemas
    processedData = await processSensitiveFields(
      this.schemaId,
      processedData
    );
    
    // Clean up undefined/null/"undefined" values before saving
    processedData = this.cleanData(processedData);
    
    // Check if an ID is provided in the data (for schemas like relation-types that allow custom IDs)
    let entityId: string;
    const providedId = (processedData as any).id;
    
    if (providedId && typeof providedId === 'string' && providedId.trim().length > 0) {
      // Check if an entity with this ID already exists
      const existingEntity = entities.find(entity => entity.id === providedId.trim());
      if (existingEntity) {
        throw new Error(`Entity with ID "${providedId}" already exists`);
      }
      entityId = providedId.trim();
      // Remove id from processedData since we'll set it explicitly
      delete (processedData as any).id;
    } else {
      // Generate a new ULID if no ID is provided
      entityId = ulid();
    }
    
    const newEntity: T = {
      ...processedData,
      id: entityId,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    } as T;

    entities.push(newEntity);
    writeSchemaData(this.schemaId, entities);
    
    return newEntity;
  }

  async update(id: string, data: Partial<T>): Promise<T | null> {
    const entities = readSchemaData<T>(this.schemaId);
    const index = entities.findIndex(entity => entity.id === id);

    if (index === -1) {
      return null;
    }

    const existingEntity = entities[index] as Record<string, any>;
    let processedData = stripApiKeyPreviewFields(data as Record<string, any>);
    
    // Cast data to Record for dynamic property access
    const dataRecord = data as Record<string, any>;
    
    // Get schema once for both password and sensitive field processing (loaded once to avoid duplicates)
    const schema = await (async () => {
      try {
        const { getSchemaById } = await import('@/gradian-ui/schema-manager/utils/schema-registry.server');
        return await getSchemaById(this.schemaId);
      } catch {
        return null;
      }
    })();
    
    // Merge existing data with new data for processing
    // This ensures we have all fields needed for password processing
    const mergedData = { ...existingEntity, ...data };
    
    // Process password fields - this will detect fields with component="password" or role="password" from schema
    const processed = await processPasswordFields(this.schemaId, mergedData);
    
    processedData = { ...stripApiKeyPreviewFields(data as Record<string, any>) };
    
    if (schema && schema.fields) {
      // Find all password fields (component="password" or role="password")
      const passwordFields = schema.fields.filter(
        (field: any) => field.component === 'password' || field.role === 'password'
      );
      
      // Update each irreversible password field that was in the update data
      for (const field of passwordFields) {
        if (field.validation?.isReversible === true) {
          continue;
        }
        const fieldName = field.name;
        if (fieldName in dataRecord) {
          // Check if password hashing failed
          if (processed._passwordHashFailed) {
            console.error(`[PASSWORD] Password hashing failed for field ${fieldName}: ${processed._passwordHashError || 'Unknown error'}`);
            // Don't update the password if hashing failed - keep the existing one
            // Remove password from update data to prevent unhashed password from being saved
            delete processedData[fieldName];
            console.warn(`[PASSWORD] Password update skipped for ${fieldName} due to hashing failure. Please set PEPPER environment variable.`);
          } else if (processed[fieldName] !== undefined && processed._passwordHashed) {
            // Use the processed password (which will be hashed if it wasn't already)
            processedData[fieldName] = processed[fieldName];
            const originalLength =
              typeof dataRecord[fieldName] === 'string' ? dataRecord[fieldName].length : 0;
            const hashedLength =
              typeof processed[fieldName] === 'string' ? processed[fieldName].length : 0;
          } else if (processed[fieldName] === undefined && fieldName in dataRecord) {
            // Password was removed during processing (hashing failed), don't update it
            delete processedData[fieldName];
            console.warn(`[PASSWORD] Password update skipped for ${fieldName} - password was not processed`);
          }
        }
      }
      
      // Clean up internal flags
      delete processedData._passwordHashed;
      delete processedData._passwordHashFailed;
      delete processedData._passwordHashError;
      delete processedData.hashType;
    }

    // Process sensitive fields for all schemas
    // Merge existing data with new data for processing
    const mergedDataForSensitive = { ...existingEntity, ...processedData };
    const processedSensitive = await processSensitiveFields(this.schemaId, mergedDataForSensitive);
    
    // Update only fields that were actually changed and are sensitive
    // Check which sensitive fields exist in the schema and update them if they were in the original update data
    // Reuse the same schema variable loaded earlier (no duplicate declaration)
    if (schema && schema.fields) {
      const sensitiveFields = schema.fields.filter((field: any) => field.isSensitive === true);
      
      for (const field of sensitiveFields) {
        const fieldName = field.name;
        // Only update if this field was in the original update data
        if (fieldName in dataRecord && processedSensitive[fieldName] !== undefined) {
          processedData[fieldName] = processedSensitive[fieldName];
        }
      }
    }

    if (schema?.fields) {
      for (const field of schema.fields) {
        const isApiKey = field.component === 'apiKey';
        const isReversiblePassword =
          field.component === 'password' && field.validation?.isReversible === true;
        if (!isApiKey && !isReversiblePassword) continue;
        const fieldName = field.name;
        if (!(fieldName in processedData)) continue;
        const v = processedData[fieldName];
        if (v === undefined || v === null || (typeof v === 'string' && v.trim() === '')) {
          delete processedData[fieldName];
        }
      }
    }

    processedData = this.cleanData(processedData);

    const updatedEntity: T = {
      ...entities[index],
      ...processedData,
      id, // Ensure ID doesn't change
      updatedAt: new Date().toISOString(),
    };

    entities[index] = updatedEntity;
    writeSchemaData(this.schemaId, entities);
    
    return updatedEntity;
  }

  async delete(id: string, deletedBy?: string): Promise<boolean> {
    return softDeleteEntityCascade({
      schemaId: this.schemaId,
      entityId: id,
      deletedBy,
    });
  }

  async exists(id: string): Promise<boolean> {
    const entity = await this.findById(id);
    return entity !== null;
  }

  async count(filters?: FilterParams): Promise<number> {
    const entities = await this.findAll(filters);
    return entities.length;
  }
}

