import { NextRequest, NextResponse } from 'next/server';
import {
  deleteData,
  fail,
  getData,
  ok,
  updateData,
} from '@/lib/mock-store';

type Ctx = { params: Promise<{ 'schema-id': string; id: string }> };

export async function GET(_request: NextRequest, ctx: Ctx) {
  const { 'schema-id': schemaId, id } = await ctx.params;
  const row = getData(schemaId, id);
  if (!row) {
    return NextResponse.json(fail('Not found', 404), { status: 404 });
  }
  return NextResponse.json(ok(row));
}

export async function PUT(request: NextRequest, ctx: Ctx) {
  const { 'schema-id': schemaId, id } = await ctx.params;
  try {
    const body = await request.json();
    const row = updateData(schemaId, id, body);
    if (!row) {
      return NextResponse.json(fail('Not found', 404), { status: 404 });
    }
    return NextResponse.json(ok(row));
  } catch (error) {
    return NextResponse.json(
      fail(error instanceof Error ? error.message : 'Invalid payload'),
      { status: 400 },
    );
  }
}

export async function PATCH(request: NextRequest, ctx: Ctx) {
  return PUT(request, ctx);
}

export async function DELETE(_request: NextRequest, ctx: Ctx) {
  const { 'schema-id': schemaId, id } = await ctx.params;
  if (!deleteData(schemaId, id)) {
    return NextResponse.json(fail('Not found', 404), { status: 404 });
  }
  return NextResponse.json(ok({ id }));
}
