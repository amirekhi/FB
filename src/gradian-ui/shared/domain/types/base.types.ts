// Base Domain Types
// Common types used across all domains

export interface BaseEntity {
  id: string;
  createdAt?: Date | string;
  updatedAt?: Date | string;
}

export interface PaginationParams {
  page?: number;
  limit?: number;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
  sortArray?: Array<{ column: string; isAscending: boolean }>;
}

export interface FilterParams {
  search?: string;
  status?: string;
  category?: string;
  /** Inclusive dueDate range filtering (e.g. tasks). */
  fromDueDate?: string;
  /** Inclusive dueDate range filtering (e.g. tasks). */
  toDueDate?: string;
  tenantIds?: string | string[];
  allowDataRelatedTenants?: boolean;
  [key: string]: any;
}

import type { PaginationMeta } from '@/gradian-ui/shared/utils/pagination-utils';

export interface PaginatedResponse<T> {
  data: T[];
  pagination: {
    page: number;
    limit: number;
    totalItems: number;
    totalPages: number;
    hasMore: boolean;
  };
}

export interface ApiResponse<T = any> {
  success: boolean;
  data?: T;
  error?: string;
  message?: string;
  statusCode?: number;
  meta?: PaginationMeta | Record<string, unknown>;
}

export interface ValidationErrorDetail {
  field: string;
  message: string;
  code?: string;
}

export interface ValidationResult {
  isValid: boolean;
  errors: ValidationErrorDetail[];
}

