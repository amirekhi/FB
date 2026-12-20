import { NextResponse } from 'next/server';
import { getSession, ok } from '@/lib/mock-store';

export async function GET() {
  const session = getSession();
  return NextResponse.json(ok(session.roles));
}
