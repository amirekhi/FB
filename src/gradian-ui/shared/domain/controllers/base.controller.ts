// Base Controller
// Generic controller for handling HTTP requests

import { NextRequest, NextResponse } from 'next/server';
import { IService } from '../interfaces/service.interface';
import { BaseEntity, FilterParams } from '../types/base.types';
import { handleDomainError } from '../errors/domain.errors';
import { parsePaginationParams, paginateArray, buildPaginationMeta, withStatusCode } from '@/gradian-ui/shared/utils/pagination-utils';
import { parseSortArray, multiSort, SortConfig } from '@/gradian-ui/shared/utils/sort-utils';
import { isDemoModeEnabled } from '@/app/api/data/utils';
import { FormSchema } from '@/gradian-ui/schema-manager/types/form-schema';
import { resolveFieldById } from '@/gradian-ui/form-builder/form-elements/utils/field-resolver';
import { RELATION_CALC_SORT_COLUMN_PREFIX } from '@/gradian-ui/shared/types/relation-calculation-spec';
import { collectFormulaFieldsByName } from '@/gradian-ui/formula-engine/utils/evaluate-formula-field-value';

export class BaseController<T extends BaseEntity> {
  constructor(
    protected service: IService<T>,
    protected entityName: string = 'Entity',
    protected isNotCompanyBased: boolean = false,
    protected schema?: FormSchema
  ) {}

  /**
   * Extract filters from URL search params
   */
  protected extractFilters(searchParams: URLSearchParams): FilterParams {
    const filters: FilterParams = {};

    if (searchParams.has('search')) {
      filters.search = searchParams.get('search') || undefined;
    }

    if (searchParams.has('status')) {
      filters.status = searchParams.get('status') || undefined;
    }

    if (searchParams.has('category')) {
      filters.category = searchParams.get('category') || undefined;
    }

    // Handle includeIds - can be comma-separated string or multiple params
    if (searchParams.has('includeIds')) {
      const includeIdsParam = searchParams.get('includeIds');
      if (includeIdsParam) {
        filters.includeIds = includeIdsParam.split(',').map(id => id.trim());
      }
    } else if (searchParams.getAll('includeIds[]').length > 0) {
      filters.includeIds = searchParams.getAll('includeIds[]');
    }

    // Handle excludeIds - can be comma-separated string or multiple params
    if (searchParams.has('excludeIds')) {
      const excludeIdsParam = searchParams.get('excludeIds');
      if (excludeIdsParam) {
        filters.excludeIds = excludeIdsParam.split(',').map(id => id.trim());
      }
    } else if (searchParams.getAll('excludeIds[]').length > 0) {
      filters.excludeIds = searchParams.getAll('excludeIds[]');
    }

    // Handle companyIds - comma-separated string format: companyIds=id1,id2
    if (searchParams.has('companyIds')) {
      const companyIdsParam = searchParams.get('companyIds');
      if (companyIdsParam) {
        filters.companyIds = companyIdsParam.split(',').map(id => id.trim()).filter(id => id.length > 0);
      }
    }

    // Handle createdByIds - comma-separated user IDs; filter entities where createdBy matches one of the IDs
    if (searchParams.has('createdByIds')) {
      const createdByIdsParam = searchParams.get('createdByIds');
      if (createdByIdsParam) {
        filters.createdByIds = createdByIdsParam.split(',').map(id => id.trim()).filter(id => id.length > 0);
      }
    }

    // Handle assignedToIds - comma-separated user IDs; filter entities where assignedTo array contains one of the IDs
    if (searchParams.has('assignedToIds')) {
      const assignedToIdsParam = searchParams.get('assignedToIds');
      if (assignedToIdsParam) {
        filters.assignedToIds = assignedToIdsParam.split(',').map(id => id.trim()).filter(id => id.length > 0);
      }
    }

    // Handle tenantIds - comma-separated string format: tenantIds=id1,id2
    // Used for data filtering based on relatedTenants field when schema has allowDataRelatedTenants: true
    if (searchParams.has('tenantIds')) {
      const tenantIdsParam = searchParams.get('tenantIds');
      if (tenantIdsParam) {
        filters.tenantIds = tenantIdsParam.split(',').map(id => id.trim()).filter(id => id.length > 0);
      }
    }

    // Handle allowDataRelatedTenants flag - enables tenant-based data filtering
    if (searchParams.has('allowDataRelatedTenants')) {
      const allowDataRelatedTenantsParam = searchParams.get('allowDataRelatedTenants');
      filters.allowDataRelatedTenants = allowDataRelatedTenantsParam === 'true';
    }

    // Handle allowDataRelatedCompanies flag - enables company-based data filtering via relatedCompanies/allCompanies
    if (searchParams.has('allowDataRelatedCompanies')) {
      const allowDataRelatedCompaniesParam = searchParams.get('allowDataRelatedCompanies');
      filters.allowDataRelatedCompanies = allowDataRelatedCompaniesParam === 'true';
    }

    if (searchParams.has('includeDeleted')) {
      filters.includeDeleted = searchParams.get('includeDeleted') === 'true';
    }

    // Genora nested filter tree (JSON). Parsed for demo/local matching — not a flat field key.
    if (searchParams.has('filter')) {
      const rawFilter = searchParams.get('filter');
      if (rawFilter) {
        try {
          const parsed = JSON.parse(rawFilter);
          if (
            parsed &&
            typeof parsed === 'object' &&
            (Array.isArray(parsed.conditions) || Array.isArray(parsed.groups))
          ) {
            filters.filter = parsed;
          }
        } catch {
          try {
            const parsed = JSON.parse(decodeURIComponent(rawFilter));
            if (
              parsed &&
              typeof parsed === 'object' &&
              (Array.isArray(parsed.conditions) || Array.isArray(parsed.groups))
            ) {
              filters.filter = parsed;
            }
          } catch {
            // Ignore invalid filter payloads (treat as no Genora filter)
          }
        }
      }
    }

    // Backward compatibility: Handle single companyId (will be converted to companyIds array in repository)
    // Add any other query params as filters (excluding params we've already handled)
    searchParams.forEach((value, key) => {
      if (
        ![
          'search',
          'status',
          'category',
          'includeIds',
          'excludeIds',
          'includeIds[]',
          'excludeIds[]',
          'companyIds',
          'companyId',
          'createdByIds',
          'assignedToIds',
          'tenantIds',
          'tenantId',
          'allowDataRelatedTenants',
          'allowDataRelatedCompanies',
          'includeDeleted',
          'sortArray',
          'sortBy',
          'sortOrder',
          'page',
          'limit',
          // API-only: demo relation aggregates (enriched after repository read)
          'calculationArray',
          'includeRelationCalculations',
          // API-only: list projection flag (handled in route, not entity filter)
          'includeAllFields',
          // API-only: skip picker/KV hydration (handled in route, not entity filter)
          'includeFieldEnrichment',
          'allTenants',
          // Genora nested filter JSON (handled above)
          'filter',
        ].includes(key)
      ) {
        filters[key] = value;
      }
    });

    return filters;
  }

  /**
   * GET - Get all entities
   */
  async getAll(request: NextRequest): Promise<NextResponse> {
    try {
      const { searchParams } = new URL(request.url);
      const filters = this.extractFilters(searchParams);

      // Global schemas ignore company scoping even when callers pass companyIds (e.g. apiRequest enrichment).
      if (this.isNotCompanyBased || this.schema?.id === 'companies') {
        delete filters.companyIds;
        delete filters.companyId;
      }
      const hasPagination = searchParams.has('page') || searchParams.has('limit');
      const pagination = hasPagination
        ? parsePaginationParams({
            page: searchParams.get('page'),
            limit: searchParams.get('limit'),
          })
        : null;

      // Parse sortArray parameter
      const sortArrayParam = searchParams.get('sortArray');
      let sortArray = parseSortArray(sortArrayParam);

      // Resolve field IDs to field names for sorting
      if (sortArray && this.schema) {
        sortArray = sortArray.map(sort => {
          if (sort.column.startsWith(RELATION_CALC_SORT_COLUMN_PREFIX)) {
            return sort;
          }
          // Check if it's a system field (status, updatedAt, etc.)
          const systemFields = ['status', 'entityType', 'entityCategory', 'updatedBy', 'updatedAt', 'createdBy', 'createdAt', 'companyId'];
          if (systemFields.includes(sort.column)) {
            return sort; // System fields use their IDs directly
          }
          
          // Resolve field ID to field name
          const field = resolveFieldById(this.schema!, sort.column);
          return {
            ...sort,
            column: field.name || sort.column // Use field.name if available, otherwise keep original
          };
        });
      }

      const result = await this.service.getAll(filters);

      if (!result.success) {
        return NextResponse.json(withStatusCode(result, 400), { status: 400 });
      }

      let processedData = result.data;

      const formulaFieldsByName = this.schema
        ? collectFormulaFieldsByName(this.schema)
        : {};
      const multiSortOptions =
        Object.keys(formulaFieldsByName).length > 0
          ? { formulaFieldsByName, formSchema: this.schema }
          : undefined;

      // Apply multi-sort if sortArray is provided
      if (sortArray && Array.isArray(processedData)) {
        processedData = multiSort(processedData, sortArray, multiSortOptions);
      } else if (!sortArray && Array.isArray(processedData)) {
        // Fallback to single sort for backward compatibility
        const sortBy = searchParams.get('sortBy');
        const sortOrder = searchParams.get('sortOrder') || 'asc';
        if (sortBy) {
          processedData = multiSort(processedData, [{
            column: sortBy,
            isAscending: sortOrder === 'asc'
          }], multiSortOptions);
        } else {
          // Default sorting by updatedAt descending when no sort is specified (applies to all modes)
          processedData = multiSort(processedData, [{
            column: 'updatedAt',
            isAscending: false
          }], multiSortOptions);
        }
      }

      if (pagination && Array.isArray(processedData)) {
        const totalItems = processedData.length;
        const pageItems = paginateArray(processedData, pagination.page, pagination.limit);
        const meta = buildPaginationMeta(totalItems, pagination.page, pagination.limit);
        return NextResponse.json(
          withStatusCode(
            {
              ...result,
              data: pageItems,
              meta,
            },
            200,
          ),
          { status: 200 },
        );
      }

      return NextResponse.json(withStatusCode({ ...result, data: processedData }, 200), { status: 200 });
    } catch (error) {
      const errorResponse = handleDomainError(error);
      return NextResponse.json(
        withStatusCode({ success: false, error: errorResponse.error }, errorResponse.statusCode),
        { status: errorResponse.statusCode },
      );
    }
  }

  /**
   * GET - Get entity by ID
   */
  async getById(id: string): Promise<NextResponse> {
    try {
      const result = await this.service.getById(id);

      if (!result.success) {
        return NextResponse.json(withStatusCode(result, 404), { status: 404 });
      }

      return NextResponse.json(withStatusCode(result, 200), { status: 200 });
    } catch (error) {
      const errorResponse = handleDomainError(error);
      return NextResponse.json(
        withStatusCode({ success: false, error: errorResponse.error }, errorResponse.statusCode),
        { status: errorResponse.statusCode },
      );
    }
  }

  /**
   * POST - Create new entity
   */
  async create(request: NextRequest, body?: any): Promise<NextResponse> {
    try {
      // Use provided body if available, otherwise read from request
      const requestBody = body !== undefined ? body : await request.json();
      
      // Skip company validation if schema is not company-based
      if (!this.isNotCompanyBased) {
        // SECURITY: Require companyId in request body (from Zustand store)
        // Validate that it's provided and not "All Companies" (-1)
        const companyId = requestBody.companyId;
        
        if (!companyId) {
          return NextResponse.json(
            withStatusCode(
              { success: false, error: 'Company ID is required. Please select a company before creating a record.' },
              400,
            ),
            { status: 400 },
          );
        }
        
        // SECURITY: Validate companyId is not "All Companies" (-1) or empty
        if (companyId === '-1' || companyId === '' || companyId === null || companyId === undefined) {
          return NextResponse.json(
            withStatusCode(
              { success: false, error: 'Cannot create records when "All Companies" is selected. Please select a specific company first.' },
              400,
            ),
            { status: 400 },
          );
        }
      }
      
      // CompanyId is provided in body - use it directly (or skip if not company-based)
      const enrichedBody = { ...requestBody };
      
      const result = await this.service.create(enrichedBody);

      if (!result.success) {
        return NextResponse.json(withStatusCode(result, 400), { status: 400 });
      }

      return NextResponse.json(withStatusCode(result, 201), { status: 201 });
    } catch (error) {
      const errorResponse = handleDomainError(error);
      return NextResponse.json(
        withStatusCode({ success: false, error: errorResponse.error }, errorResponse.statusCode),
        { status: errorResponse.statusCode },
      );
    }
  }

  /**
   * PUT - Update entity
   */
  async update(id: string, request: NextRequest): Promise<NextResponse> {
    try {
      const body = await request.json();
      
      // Get existing entity to check if it has companyId
      const existingResult = await this.service.getById(id);
      const existingEntity = existingResult.success ? existingResult.data : null;
      
      const enrichedBody = { ...body };
      
      // Skip company validation if schema is not company-based
      if (!this.isNotCompanyBased) {
        // If entity already has companyId, preserve it (don't allow changing it)
        if (existingEntity && (existingEntity as any).companyId) {
          enrichedBody.companyId = (existingEntity as any).companyId;
        } else {
          // If entity doesn't have companyId, require it in request body (from Zustand store)
          const companyId = body.companyId;
          
          if (!companyId) {
            return NextResponse.json(
              withStatusCode(
                { success: false, error: 'Company ID is required. Please select a company before updating this record.' },
                400,
              ),
              { status: 400 },
            );
          }
          
          // SECURITY: Validate companyId is not "All Companies" (-1) or empty
          if (companyId === '-1' || companyId === '' || companyId === null || companyId === undefined) {
            return NextResponse.json(
              withStatusCode(
                { success: false, error: 'Cannot update records when "All Companies" is selected. Please select a specific company first.' },
                400,
              ),
              { status: 400 },
            );
          }
          
          enrichedBody.companyId = companyId;
        }
      }
      
      const result = await this.service.update(id, enrichedBody);

      if (!result.success) {
        return NextResponse.json(withStatusCode(result, 400), { status: 400 });
      }

      return NextResponse.json(withStatusCode(result, 200), { status: 200 });
    } catch (error) {
      const errorResponse = handleDomainError(error);
      return NextResponse.json(
        withStatusCode({ success: false, error: errorResponse.error }, errorResponse.statusCode),
        { status: errorResponse.statusCode },
      );
    }
  }

  /**
   * DELETE - Delete entity
   */
  async delete(id: string, deletedBy?: string): Promise<NextResponse> {
    try {
      const result = await this.service.delete(id, deletedBy);

      if (!result.success) {
        return NextResponse.json(withStatusCode(result, 404), { status: 404 });
      }

      return NextResponse.json(withStatusCode(result, 200), { status: 200 });
    } catch (error) {
      const errorResponse = handleDomainError(error);
      return NextResponse.json(
        withStatusCode({ success: false, error: errorResponse.error }, errorResponse.statusCode),
        { status: errorResponse.statusCode },
      );
    }
  }
}

