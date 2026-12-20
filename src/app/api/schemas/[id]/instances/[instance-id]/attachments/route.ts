import { NextResponse } from 'next/server';
import { ok } from '@/lib/mock-store';

export async function GET() {
  return NextResponse.json(ok([]));
}

export async function POST() {
  return NextResponse.json(ok({
    id: 'mock-attachment',
    name: 'upload.bin',
    url: '/api/mock-files/upload.bin',
  }));
}
