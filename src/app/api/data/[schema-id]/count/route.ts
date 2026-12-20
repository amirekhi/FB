import { NextRequest, NextResponse } from 'next/server';
import { listData, ok } from '@/lib/mock-store';

type Ctx = { params: Promise<{ 'schema-id': string }> };

export async function GET(_request: NextRequest, ctx: Ctx) {
  const { 'schema-id': schemaId } = await ctx.params;
  return NextResponse.json(ok({ count: listData(schemaId).length }));
}
