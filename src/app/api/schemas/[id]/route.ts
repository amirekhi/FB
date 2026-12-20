import { NextRequest, NextResponse } from 'next/server';
import {
  deleteSchema,
  fail,
  getSchema,
  ok,
  upsertSchema,
} from '@/lib/mock-store';

type Ctx = { params: Promise<{ id: string }> };

export async function GET(_request: NextRequest, ctx: Ctx) {
  const { id } = await ctx.params;
  const schema = getSchema(id);
  if (!schema) {
    return NextResponse.json(fail('Schema not found', 404), { status: 404 });
  }
  return NextResponse.json(ok(schema));
}

export async function PUT(request: NextRequest, ctx: Ctx) {
  const { id } = await ctx.params;
  try {
    const body = await request.json();
    const saved = upsertSchema({ ...(body?.schema ?? body), id });
    return NextResponse.json(ok(saved));
  } catch (error) {
    return NextResponse.json(
      fail(error instanceof Error ? error.message : 'Invalid schema payload'),
      { status: 400 },
    );
  }
}

export async function DELETE(_request: NextRequest, ctx: Ctx) {
  const { id } = await ctx.params;
  if (!getSchema(id)) {
    return NextResponse.json(fail('Schema not found', 404), { status: 404 });
  }
  deleteSchema(id);
  return NextResponse.json(ok({ id }));
}
