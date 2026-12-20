import type { NotebookDataProvider, RecordNode } from '../types/notebook.types';
import {
  MOCK_TICKET_RECORDS,
  mockHierarchyResponse,
  SAMPLE_TICKET_RECORD,
} from '../fixtures/tickets-notebook.fixtures';
import { normalizeRelationField } from '../utils/normalizeParameterItems';

function matchesFilters(
  record: RecordNode,
  entityTypeId?: string,
  entityCategoryIds?: string[],
  search?: string,
): boolean {
  if (entityTypeId) {
    const types = normalizeRelationField(record.entityType);
    if (!types.some((t) => t.id === entityTypeId)) return false;
  }
  if (entityCategoryIds && entityCategoryIds.length > 0) {
    const cats = normalizeRelationField(record.entityCategory);
    if (!cats.some((c) => entityCategoryIds.includes(c.id))) return false;
  }
  const q = String(search ?? '').trim().toLowerCase();
  if (q) {
    const hay = JSON.stringify(record.title ?? '').toLowerCase();
    if (!hay.includes(q) && !String(record.businessId ?? '').includes(q)) {
      return false;
    }
  }
  return true;
}

export function createMockNotebookProvider(
  records: RecordNode[] = MOCK_TICKET_RECORDS,
): NotebookDataProvider {
  return {
    async getRecords({
      entityTypeId,
      entityCategoryIds,
      search,
      page,
      limit,
      signal,
    }) {
      if (signal?.aborted) throw new DOMException('Aborted', 'AbortError');
      await new Promise((r) => setTimeout(r, 180));
      if (signal?.aborted) throw new DOMException('Aborted', 'AbortError');
      const filtered = records.filter((rec) =>
        matchesFilters(rec, entityTypeId, entityCategoryIds, search),
      );
      return mockHierarchyResponse(filtered, page, limit);
    },
    async getRecord(_schemaId, recordId) {
      const found =
        records.find((r) => r.id === recordId) ??
        (recordId === SAMPLE_TICKET_RECORD.id ? SAMPLE_TICKET_RECORD : undefined);
      if (!found) throw new Error(`Record not found: ${recordId}`);
      return found;
    },
  };
}

export const MockNotebookProvider = createMockNotebookProvider();
