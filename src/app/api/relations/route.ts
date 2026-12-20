import { NextRequest, NextResponse } from 'next/server';
import { listRelations, ok, fail } from '@/lib/mock-store';
import { ulid } from 'ulid';

export async function GET() {
  return NextResponse.json(ok(listRelations()));
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const row = { id: ulid(), ...body };
    listRelations().push(row);
    return NextResponse.json(ok(row));
  } catch (error) {
    return NextResponse.json(
      fail(error instanceof Error ? error.message : 'Invalid relation'),
      { status: 400 },
    );
  }
}
