import { NextResponse } from 'next/server';
import { ok } from '@/lib/mock-store';

export async function GET() {
  return NextResponse.json(ok({ features: ['form-builder'] }));
}
