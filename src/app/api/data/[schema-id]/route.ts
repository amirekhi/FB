import { NextRequest, NextResponse } from 'next/server';
import {
  createData,
  fail,
  listData,
  ok,
  paginate,
} from '@/lib/mock-store';

type Ctx = { params: Promise<{ 'schema-id': string }> };

export async function GET(request: NextRequest, ctx: Ctx) {
  const { 'schema-id': schemaId } = await ctx.params;
  const url = request.nextUrl;
  const page = Number(url.searchParams.get('page') || '1');
  const limit = Number(url.searchParams.get('limit') || '25');
  const q = (url.searchParams.get('search') || '').toLowerCase().trim();

  let rows = listData(schemaId);
  if (q) {
    rows = rows.filter((row) =>
      JSON.stringify(row).toLowerCase().includes(q),
    );
  }
  const { items, meta } = paginate(rows, page, limit);
  return NextResponse.json(ok(items, meta));
}

export async function POST(request: NextRequest, ctx: Ctx) {
  const { 'schema-id': schemaId } = await ctx.params;
  try {
    const body = await request.json();
    const row = createData(schemaId, body);
    return NextResponse.json(ok(row));
  } catch (error) {
    return NextResponse.json(
      fail(error instanceof Error ? error.message : 'Invalid payload'),
      { status: 400 },
    );
  }
}
