/**
 * postMessage contract between third-party PopupPicker embed iframe and host page.
 */

import { validateMessageOrigin } from '@/gradian-ui/form-builder/types/embed-messages';

export type PickerEmbedSize = 'sm' | 'md' | 'lg' | 'fullscreen';

export type PickerEmbedMessageType =
  | 'picker-ready'
  | 'picker-context'
  | 'picker-selected'
  | 'picker-error'
  | 'picker-closed'
  | 'picker-close'
  | 'picker-auth-required';

export interface PickerEmbedMessage {
  type: PickerEmbedMessageType;
  payload?: unknown;
  timestamp: number;
  messageId?: string;
}

/**
 * Host → iframe context after `picker-ready`.
 * Prefer this over huge query strings for queryParams / staticItems / columnMap.
 */
export interface PickerEmbedContextPayload {
  schemaId?: string;
  sourceUrl?: string;
  title?: string;
  description?: string;
  language?: string;
  dir?: 'ltr' | 'rtl';
  size?: PickerEmbedSize;
  allowMultiselect?: boolean;
  minItems?: number;
  maxItems?: number;
  requireConfirm?: boolean;
  confirmButtonText?: string;
  selectedIds?: string[];
  excludeIds?: string[];
  includeIds?: string[];
  selectedItems?: unknown[];
  staticItems?: unknown[];
  /** Static query params merged into list fetches (filters, references, etc.). */
  queryParams?: Record<string, string | number | boolean | null | undefined>;
  /** Optional JSON body POSTed to sourceUrl. */
  requestBody?: Record<string, unknown>;
  columnMap?: Record<string, unknown>;
  sourceColumnRoles?: Array<{ column: string; role?: string }>;
  pageSize?: number;
  sortType?: 'ASC' | 'DESC' | null;
  showAddButton?: boolean;
  callerName?: string;
  enableGrouping?: boolean;
  groupingDefaultState?: 'expanded' | 'collapsed';
  showCategoryAsHierarchy?: boolean;
  mustSelectLeaves?: boolean;
  canViewList?: boolean;
  viewListUrl?: string;
  /** Reference navigation for "View list" (schema + entity). */
  viewListReferenceSchema?: string;
  viewListReferenceEntityId?: string;
  /**
   * Convenience bag: merged into `queryParams` for host apps that pass
   * parent/reference filters as a dedicated object.
   */
  references?: Record<string, string | number | boolean | null | undefined>;
  pickerDefaultValues?: Array<{
    fieldId: string;
    defaultValue: unknown;
    readOnly?: boolean;
    disabled?: boolean;
  }>;
}

export interface PickerReadyMessage extends PickerEmbedMessage {
  type: 'picker-ready';
  payload: {
    schemaId?: string;
  };
}

export interface PickerContextMessage extends PickerEmbedMessage {
  type: 'picker-context';
  payload: PickerEmbedContextPayload;
}

export interface PickerSelectedMessage extends PickerEmbedMessage {
  type: 'picker-selected';
  payload: {
    success: true;
    schemaId?: string;
    selections: Array<{
      id: string;
      label?: string;
      icon?: string;
      color?: string;
      code?: string;
      metadata?: Record<string, unknown>;
      [key: string]: unknown;
    }>;
    rawItems: unknown[];
    ids: string[];
  };
}

export interface PickerErrorMessage extends PickerEmbedMessage {
  type: 'picker-error';
  payload: {
    error: string;
    code?: string;
    statusCode?: number;
  };
}

export interface PickerClosedMessage extends PickerEmbedMessage {
  type: 'picker-closed';
  payload: {
    reason: 'user' | 'success' | 'error' | 'auth';
  };
}

export interface PickerCloseMessage extends PickerEmbedMessage {
  type: 'picker-close';
  payload?: Record<string, never>;
}

export interface PickerAuthRequiredMessage extends PickerEmbedMessage {
  type: 'picker-auth-required';
  payload: {
    error?: string;
  };
}

export function createPickerEmbedMessage<T extends PickerEmbedMessage>(
  type: T['type'],
  payload?: T['payload'],
): T {
  return {
    type,
    payload,
    timestamp: Date.now(),
    messageId: `picker_msg_${Date.now()}_${Math.random().toString(36).slice(2, 11)}`,
  } as T;
}

export function isPickerEmbedMessage(message: unknown): message is PickerEmbedMessage {
  return (
    !!message &&
    typeof message === 'object' &&
    'type' in message &&
    'timestamp' in message &&
    typeof (message as PickerEmbedMessage).type === 'string' &&
    typeof (message as PickerEmbedMessage).timestamp === 'number' &&
    String((message as PickerEmbedMessage).type).startsWith('picker-')
  );
}

export { validateMessageOrigin };
