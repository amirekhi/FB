import { NextResponse } from 'next/server';
import { getSession, ok } from '@/lib/mock-store';

export async function POST() {
  return NextResponse.json(
    ok({
      token: 'mock-token',
      ...getSession(),
    }),
  );
}
