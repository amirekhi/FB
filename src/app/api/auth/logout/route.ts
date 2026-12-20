import { NextResponse } from 'next/server';
import { ok } from '@/lib/mock-store';

export async function POST() {
  return NextResponse.json(ok({ loggedOut: true }));
}
