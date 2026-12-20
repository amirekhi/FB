import { NextRequest, NextResponse } from 'next/server';

type Ctx = { params: Promise<{ name: string }> };

export async function GET(_request: NextRequest, ctx: Ctx) {
  const { name } = await ctx.params;
  return new NextResponse(`mock file: ${name}`, {
    headers: { 'Content-Type': 'text/plain' },
  });
}
