import { NextRequest, NextResponse } from 'next/server';
import {
  getMockRoles,
  getSession,
  ok,
  setSessionRoles,
} from '@/lib/mock-store';

export async function GET() {
  return NextResponse.json(
    ok({
      available: getMockRoles(),
      session: getSession(),
    }),
  );
}

export async function POST(request: NextRequest) {
  const body = await request.json().catch(() => ({}));
  const roleIds = Array.isArray(body?.roleIds)
    ? body.roleIds.map(String)
    : body?.roleId
      ? [String(body.roleId)]
      : [];
  const session = setSessionRoles(roleIds);
  return NextResponse.json(ok(session));
}
