import { NextResponse } from 'next/server';
import { ok } from '@/lib/mock-store';

export async function GET() {
  return NextResponse.json(ok({ active: false, actor: null, subject: null }));
}

export async function POST() {
  return NextResponse.json(ok({}));
}
