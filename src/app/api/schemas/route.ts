import { NextRequest, NextResponse } from 'next/server';
import {
  fail,
  listSchemas,
  ok,
  upsertSchema,
} from '@/lib/mock-store';

export async function GET() {
  return NextResponse.json(ok(listSchemas()));
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const saved = upsertSchema(body?.schema ?? body);
    return NextResponse.json(ok(saved));
  } catch (error) {
    return NextResponse.json(
      fail(error instanceof Error ? error.message : 'Invalid schema payload'),
      { status: 400 },
    );
  }
}
