export interface BaseEntity {
  id: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface PaginationParams {
  page: number;
  limit: number;
  search?: string;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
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
  message?: string | Record<string, string>;
  error?: string;
  errors?: Record<string, string[]>;
  statusCode?: number;
  /** Machine reason from upstream (e.g. schema permission deny_permission_matched). */
  reason?: string;
  /** List pagination metadata (gradian-genora shape). */
  meta?: PaginationMeta | Record<string, unknown>;
  messages?: Array<{
    path?: string;
    message: string | Record<string, string>;
  }>;
  /** Structured summary (e.g. bulk sync counts) for MessageBox accordions. */
  summary?: unknown;
  /** Operation or error details for MessageBox accordions. */
  details?: unknown;
  /** Stable machine code (e.g. FIELD_UNIQUENESS_VIOLATION). */
  code?: string;
  /** Conflict category (e.g. field_uniqueness). */
  conflictType?: string;
  /** Server-generated user guidance (prefer over parsing message). */
  hint?: string;
  /** Field or composite key involved in a uniqueness conflict. */
  field?: string;
  /** Human-readable duplicate value(s). */
  value?: string;
  /** Existing instance id that owns the unique key. */
  existingId?: string;
  /** Client-requested id on graph sync when it differs from existingId. */
  requestedInstanceId?: string;
}

export interface SelectOption {
  id: string;
  value?: string;
  label: string;
  disabled?: boolean;
}

export interface TableColumn<T = any> {
  key: keyof T | string;
  label: string;
  sortable?: boolean;
  render?: (value: any, item: T) => React.ReactNode;
  width?: string | number;
  align?: 'left' | 'center' | 'right';
}

export interface FormField {
  name: string;
  label: string;
  type: 'text' | 'email' | 'password' | 'number' | 'select' | 'textarea' | 'date' | 'checkbox' | 'radio';
  required?: boolean;
  placeholder?: string;
  options?: SelectOption[];
  validation?: any;
  disabled?: boolean;
  hidden?: boolean;
  compact?: boolean;
}

export interface LoadingState {
  isLoading: boolean;
  error?: string | null;
}

export interface User {
  id: string;
  email: string;
  name: string;
  role: 'admin' | 'procurement' | 'vendor';
  avatar?: string;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface Notification {
  id: string;
  title: string;
  message: string;
  type: 'info' | 'success' | 'warning' | 'error';
  isRead: boolean;
  createdAt: Date;
  userId: string;
}
