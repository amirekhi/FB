// Dynamic Entity Hook
// Generic hook for managing any entity based on schema

import { useState, useCallback, useEffect, useRef } from 'react';
import { FormSchema } from '@/gradian-ui/schema-manager/types/form-schema';
import { apiRequest } from '../utils/api';
import { useCompanyStore } from '@/stores/company.store';
import {
  normalizePaginationMeta,
  PaginationMeta,
  buildPaginationMeta,
} from '../utils/pagination-utils';
import { ApiResponse } from '../types/common';
import { SortConfig } from '../utils/sort-utils';
import { getListBaseEndpoint, getDetailEndpoint } from '../utils/external-base-url';
import type { RelationCalculationSpec } from '@/gradian-ui/shared/types/relation-calculation-spec';
import { buildEntityListQueryParams } from './build-entity-list-query-params';

function isAbortError(err: unknown): boolean {
  if (err instanceof DOMException && err.name === 'AbortError') return true;
  if (err instanceof Error && err.name === 'AbortError') return true;
  return false;
}

interface EntityFilters {
  search?: string;
  status?: string;
  category?: string;
  companyId?: string; // Backward compatibility - single company ID
  companyIds?: string[]; // Array of company IDs for filtering by multiple companies
  /** Comma-separated or array of user IDs; filter by createdBy (initiated by) */
  createdByIds?: string | string[];
  /** Comma-separated or array of user IDs; filter by assignedTo (assigned to) */
  assignedToIds?: string | string[];
  /** Genora GET /api/data?filter= nested or flat payload */
  filter?: {
    conditions: Array<{
      property?: string;
      operator?: string;
      value?: unknown;
      valueType?: string;
    }>;
    logicalOperator?: string;
    groups?: unknown[];
  };
}

interface EntityState<T = any> {
  entities: T[];
  currentEntity: T | null;
  isLoading: boolean;
  error: string | null;
  selectedEntity: T | null;
  isCreateModalOpen: boolean;
  isEditModalOpen: boolean;
  isModalOpen: boolean;
  modalTitle: string;
  currentFilters: EntityFilters;
  formState: {
    values: any;
    setValue: (field: string, value: any) => void;
    reset: () => void;
  };
}

interface EntityMutationResult {
  success: boolean;
  error?: string;
}

export interface UseDynamicEntityOptions {
  /**
   * When true, list loading starts false because the page loads data through another path
   * (e.g. lazy hierarchy). Avoids a stuck loading indicator when bulk list fetch is skipped.
   */
  skipInitialLoading?: boolean;
}

export function useDynamicEntity<T = any>(
  schema: FormSchema,
  options?: UseDynamicEntityOptions,
) {
  const { getCompanyId } = useCompanyStore();
  const [entities, setEntities] = useState<T[]>([]);
  const [currentEntity, setCurrentEntity] = useState<T | null>(null);
  const [isLoading, setIsLoading] = useState(!options?.skipInitialLoading);
  const [error, setError] = useState<string | null>(null);
  const [errorStatusCode, setErrorStatusCode] = useState<number | undefined>(undefined);
  const [errorReason, setErrorReason] = useState<string | undefined>(undefined);
  const [selectedEntity, setSelectedEntity] = useState<T | null>(null);
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [currentFilters, setCurrentFilters] = useState<EntityFilters>({});
  const [formValues, setFormValues] = useState<any>({});
  const [paginationMeta, setPaginationMeta] = useState<PaginationMeta | null>(null);

  const mountedRef = useRef(true);
  const listFetchAbortRef = useRef<AbortController | null>(null);
  const detailFetchAbortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      listFetchAbortRef.current?.abort();
      detailFetchAbortRef.current?.abort();
    };
  }, []);

  // List base endpoint (supports externalBaseUrl and external-proxy for absolute URLs)
  const listBaseEndpoint = getListBaseEndpoint(schema);

  // Fetch all entities
  const fetchEntities = useCallback(async (
    filters?: EntityFilters, 
      options?: { 
      disableCache?: boolean;
      page?: number;
      limit?: number | 'all';
      sortArray?: SortConfig[];
      /**
       * When `false`, sends `includeRelationCalculations=false` so list/detail skip relation aggregate enrichment
       * (better performance). Default: enabled (omit param).
       */
      includeRelationCalculations?: boolean;
      /**
       * When `false`, sends `includeFieldEnrichment=false` so Genora skips picker/KV hydration on list.
       * Default for list fetches from DynamicPageRenderer: false.
       */
      includeFieldEnrichment?: boolean;
      /** Optional override: forwarded as `calculationArray` when non-empty (otherwise schema `listRelationCalculations` is used). */
      relationCalculationSpecs?: RelationCalculationSpec[] | null;
    }
  ) => {
    listFetchAbortRef.current?.abort();
    const controller = new AbortController();
    listFetchAbortRef.current = controller;

    if (mountedRef.current) {
      setIsLoading(true);
      setError(null);
      setErrorStatusCode(undefined);
      setErrorReason(undefined);
    }
    
    try {
      const queryParams = buildEntityListQueryParams(filters, options);

      const sep = listBaseEndpoint.includes('?') ? '&' : '?';
      const url = queryParams.toString()
        ? `${listBaseEndpoint}${sep}${queryParams.toString()}`
        : listBaseEndpoint;

      const response = await apiRequest<T[]>(url, {
        disableCache: options?.disableCache,
        signal: controller.signal,
      });

      if (controller.signal.aborted || !mountedRef.current) {
        return { success: false as const, error: 'Aborted' };
      }
      
      if (response.success && response.data) {
        setEntities(response.data);
        // Extract pagination metadata from response if available
        // The API response may include a meta property even though ApiResponse type doesn't include it
        const responseWithMeta = response as ApiResponse<T[]>;
        const normalizedMeta = normalizePaginationMeta(
          responseWithMeta.meta as Parameters<typeof normalizePaginationMeta>[0],
        );
        setPaginationMeta(normalizedMeta);
        return { success: true as const, meta: normalizedMeta ?? undefined };
      } else {
        const errorMessage =
          (typeof response.message === 'string' && response.message.trim()) ||
          response.error ||
          'Failed to fetch entities';
        setError(errorMessage);
        setErrorStatusCode(response.statusCode);
        setErrorReason(typeof response.reason === 'string' ? response.reason : undefined);
        return {
          success: false as const,
          error: errorMessage,
          statusCode: response.statusCode,
          reason: typeof response.reason === 'string' ? response.reason : undefined,
        };
      }
    } catch (err) {
      if (isAbortError(err) || controller.signal.aborted || !mountedRef.current) {
        return { success: false as const, error: 'Aborted' };
      }
      const errorMessage = err instanceof Error ? err.message : 'Failed to fetch entities';
      setError(errorMessage);
      setErrorStatusCode(undefined);
      setErrorReason(undefined);
      return { success: false as const, error: errorMessage };
    } finally {
      if (!controller.signal.aborted && mountedRef.current) {
        setIsLoading(false);
      }
      if (listFetchAbortRef.current === controller) {
        listFetchAbortRef.current = null;
      }
    }
  }, [listBaseEndpoint]);

  // Fetch entity by ID
  const fetchEntityById = useCallback(
    async (
      id: string,
      opts?: {
        relationCalculationSpecs?: RelationCalculationSpec[] | null;
        includeRelationCalculations?: boolean;
      },
    ): Promise<T | null> => {
      detailFetchAbortRef.current?.abort();
      const controller = new AbortController();
      detailFetchAbortRef.current = controller;

      try {
        let url = getDetailEndpoint(schema, id);
        const q = new URLSearchParams();
        if (opts?.includeRelationCalculations === false) {
          q.set('includeRelationCalculations', 'false');
        }
        if (opts?.relationCalculationSpecs && opts.relationCalculationSpecs.length > 0) {
          q.set('calculationArray', JSON.stringify(opts.relationCalculationSpecs));
        }
        const qs = q.toString();
        if (qs) {
          url = `${url}${url.includes('?') ? '&' : '?'}${qs}`;
        }
        const response = await apiRequest<T>(url, { signal: controller.signal });

        if (controller.signal.aborted || !mountedRef.current) {
          return null;
        }

        if (response.success && response.data) {
          return response.data;
        }

        return null;
      } catch (err) {
        if (isAbortError(err) || controller.signal.aborted) {
          return null;
        }
        console.error('Failed to fetch entity:', err);
        return null;
      } finally {
        if (detailFetchAbortRef.current === controller) {
          detailFetchAbortRef.current = null;
        }
      }
    },
    [schema],
  );

  // Create entity
  const createEntity = useCallback(async (data: Partial<T>) => {
    try {
      // Automatically add companyId from store if not already present
      const enrichedData = { ...data } as any;
      if (!enrichedData.companyId) {
        const companyId = getCompanyId();
        if (companyId !== null && companyId !== -1) {
          enrichedData.companyId = String(companyId);
        }
      }

      const response = await apiRequest<T>(listBaseEndpoint, {
        method: 'POST',
        body: enrichedData,
      });
      
      if (response.success && response.data) {
        setEntities(prev => [...prev, response.data as T]);
        return { success: true, data: response.data };
      }
      
      return { success: false, error: response.error || 'Failed to create entity' };
    } catch (err) {
      return { 
        success: false, 
        error: err instanceof Error ? err.message : 'Failed to create entity' 
      };
    }
  }, [listBaseEndpoint, getCompanyId]);

  // Update entity
  const updateEntity = useCallback(async (id: string, data: Partial<T>) => {
    try {
      const url = getDetailEndpoint(schema, id);
      const response = await apiRequest<T>(url, {
        method: 'PUT',
        body: data,
      });
      
      if (response.success && response.data) {
        setEntities(prev => 
          prev.map(entity => 
            (entity as any).id === id ? response.data as T : entity
          )
        );
        return { success: true, data: response.data };
      }
      
      return { success: false, error: response.error || 'Failed to update entity' };
    } catch (err) {
      return { 
        success: false, 
        error: err instanceof Error ? err.message : 'Failed to update entity' 
      };
    }
  }, [schema]);

  // Delete entity
  const deleteEntity = useCallback(async (id: string) => {
    try {
      const url = getDetailEndpoint(schema, id);
      const response = await apiRequest(url, {
        method: 'DELETE',
        callerName: 'useDynamicEntity.deleteEntity',
      });
      
      if (response.success) {
        setEntities(prev => prev.filter(entity => (entity as any).id !== id));
        setSelectedEntity(prev => ((prev as any)?.id === id ? null : prev));
        setCurrentEntity(prev => ((prev as any)?.id === id ? null : prev));
        setPaginationMeta((prev) => {
          if (!prev) return prev;
          const nextTotal = Math.max(0, prev.totalItems - 1);
          const limit =
            typeof prev.limit === 'number' && prev.limit > 0
              ? prev.limit
              : Math.max(1, nextTotal || 1);
          return buildPaginationMeta(nextTotal, prev.page, limit);
        });
        return { success: true };
      }
      
      return { success: false, error: response.error || 'Failed to delete entity' };
    } catch (err) {
      return { 
        success: false, 
        error: err instanceof Error ? err.message : 'Failed to delete entity' 
      };
    }
  }, [schema]);

  // Patch entities locally without refetching (e.g. hierarchy point updates)
  const patchEntities = useCallback((updater: (prev: T[]) => T[]) => {
    setEntities(updater);
  }, []);

  // Modal handlers
  const openCreateModal = useCallback(() => {
    setSelectedEntity(null);
    setIsCreateModalOpen(true);
    setIsEditModalOpen(false);
  }, []);

  const closeCreateModal = useCallback(() => {
    setIsCreateModalOpen(false);
    setSelectedEntity(null);
    setFormValues({});
  }, []);

  const openEditModal = useCallback((entity: T) => {
    setSelectedEntity(entity);
    setCurrentEntity(entity);
    // Set form values to entity data for form population
    setFormValues(entity as any);
    setIsEditModalOpen(true);
    setIsCreateModalOpen(false);
  }, []);

  const closeEditModal = useCallback(() => {
    setIsEditModalOpen(false);
    setSelectedEntity(null);
    setCurrentEntity(null);
    setFormValues({});
  }, []);

  // Filter handlers
  const setFilters = useCallback((filters: EntityFilters) => {
    setCurrentFilters(filters);
  }, []);

  const handleSearch = useCallback((search: string) => {
    setCurrentFilters(prev => ({ ...prev, search }));
  }, []);

  const handleFilterChange = useCallback((key: string, value: string) => {
    setCurrentFilters(prev => ({ ...prev, [key]: value }));
  }, []);

  // Entity action handlers
  const handleEditEntity = useCallback((entity: T) => {
    openEditModal(entity);
  }, [openEditModal]);

  const handleDeleteEntity = useCallback(async (entity: any): Promise<EntityMutationResult> => {
    const id = entity.id;
    // Note: Confirmation should be handled by the calling component
    // This function just executes the delete
    return deleteEntity(id);
  }, [deleteEntity]);

  const clearError = useCallback(() => {
    setError(null);
    setErrorStatusCode(undefined);
    setErrorReason(undefined);
  }, []);

  /** Stop list loading without fetching (e.g. company scope unavailable). */
  const stopListLoading = useCallback(() => {
    if (mountedRef.current) {
      setIsLoading(false);
    }
  }, []);

  // Form state management
  const formState = {
    values: formValues,
    setValue: (field: string, value: any) => {
      setFormValues((prev: any) => ({ ...prev, [field]: value }));
    },
    reset: () => {
      setFormValues({});
    },
  };

  const isModalOpen = isCreateModalOpen || isEditModalOpen;
  const modalTitle = isCreateModalOpen 
    ? `Create New ${schema.singular_name || 'Entity'}`
    : `Edit ${schema.singular_name || 'Entity'}`;

  return {
    entities,
    currentEntity,
    isLoading,
    error,
    errorStatusCode,
    errorReason,
    selectedEntity,
    isCreateModalOpen,
    isEditModalOpen,
    isModalOpen,
    modalTitle,
    currentFilters,
    formState,
    paginationMeta,
    fetchEntities,
    fetchEntityById,
    createEntity,
    updateEntity,
    deleteEntity,
    patchEntities,
    setFilters,
    setCurrentEntity,
    clearError,
    stopListLoading,
    handleSearch,
    handleFilterChange,
    openCreateModal,
    closeCreateModal,
    openEditModal,
    closeEditModal,
    handleEditEntity,
    handleDeleteEntity,
  };
}
