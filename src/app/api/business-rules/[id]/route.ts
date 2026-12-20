import { NextRequest, NextResponse } from 'next/server';
import { fail, listData, ok } from '@/lib/mock-store';

type Ctx = { params: Promise<{ id: string }> };

export async function GET(_request: NextRequest, ctx: Ctx) {
  const { id } = await ctx.params;
  const rules = listData('business-rules');
  const row = rules.find((r) => String(r?.id) === id) ?? { id, values: {} };
  return NextResponse.json(ok(row));
}
