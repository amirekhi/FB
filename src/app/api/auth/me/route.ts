import { NextResponse } from 'next/server';
import { getSession, ok } from '@/lib/mock-store';

export async function GET() {
  return NextResponse.json(ok(getSession()));
}
