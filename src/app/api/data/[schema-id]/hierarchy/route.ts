import { NextRequest, NextResponse } from 'next/server';
import { fail, getSchema, listData, ok } from '@/lib/mock-store';
import {
  collectHierarchyLazyLevel,
  HierarchyLazyScope,
} from '@/gradian-ui/shared/domain/utils/hierarchy-lazy.util';
import {
  filterEntitiesByFlatFieldFilters,
  pickFlatFieldFilterParams,
} from '@/gradian-ui/data-display/utils/match-flat-field-query-filters.util';

type Ctx = { params: Promise<{ 'schema-id': string }> };

function parseScope(value: string | null): HierarchyLazyScope {
  const normalized = (value ?? 'roots').trim().toLowerCase();
  if (normalized === 'forest' || normalized === 'leaves') return normalized;
  return 'roots';
}

export async function GET(request: NextRequest, ctx: Ctx) {
  const { 'schema-id': schemaId } = await ctx.params;
  const schema = getSchema(schemaId);
  if (!schema?.allowHierarchicalParent) {
    return NextResponse.json(
      fail('Schema does not support hierarchical parent traversal'),
      { status: 400 },
    );
  }

  const sp = request.nextUrl.searchParams;
  const parentId = sp.get('parentId')?.trim() || undefined;
  const fieldFilters = pickFlatFieldFilterParams(Object.fromEntries(sp.entries()));

  const collected = collectHierarchyLazyLevel({
    schemaId,
    query: {
      scope: parentId ? undefined : parseScope(sp.get('scope')),
      parentId,
      includeDeleted: sp.get('includeDeleted') === 'true',
      includeHasChildren: sp.get('includeHasChildren') !== 'false',
      page: Math.max(1, parseInt(sp.get('page') ?? '1', 10) || 1),
      limit: Math.max(1, parseInt(sp.get('limit') ?? '1000', 10) || 1000),
    },
    getSchemaData: (sid) => {
      const rows = listData(sid) as Array<Record<string, unknown>>;
      return sid === schemaId && Object.keys(fieldFilters).length > 0
        ? filterEntitiesByFlatFieldFilters(rows, fieldFilters)
        : rows;
    },
  });

  return NextResponse.json(ok(collected, collected.meta));
}
