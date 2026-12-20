import 'server-only';

import { cookies, headers } from 'next/headers';
import { NextRequest } from 'next/server';
import { isDemoModeEnabled } from '@/app/api/data/utils';
import { readSchemaData } from '@/gradian-ui/shared/domain/utils/data-storage.util';
import {
  fetchRemoteSchemaListStrict,
  fetchRemoteSchemaRecordByIdRequireAvailable,
} from '@/domains/auth/server/fetch-remote-schema-list';

/**
 * Build a NextRequest from the current RSC cookies/headers so Genora proxies
 * receive the same auth and tenant context as API routes.
 */
export async function createServerNextRequest(pathname = '/'): Promise<NextRequest> {
  const headersList = await headers();
  const cookieStore = await cookies();
  const host = headersList.get('x-forwarded-host') ?? headersList.get('host') ?? 'localhost';
  const protocol = headersList.get('x-forwarded-proto') ?? 'https';
  const reqHeaders = new Headers();
  headersList.forEach((value, key) => {
    reqHeaders.set(key, value);
  });
  const cookieHeader = cookieStore
    .getAll()
    .map((cookie) => `${cookie.name}=${cookie.value}`)
    .join('; ');
  if (cookieHeader) {
    reqHeaders.set('cookie', cookieHeader);
  }
  const path = pathname.startsWith('/') ? pathname : `/${pathname}`;
  return new NextRequest(`${protocol}://${host}${path}`, { headers: reqHeaders });
}

/** Demo: local JSON. Live: Genora list (fail closed on transport errors). */
export async function loadSchemaRowsForSsr(
  schemaId: string,
): Promise<Record<string, unknown>[]> {
  if (isDemoModeEnabled()) {
    try {
      return readSchemaData<Record<string, unknown>>(schemaId) ?? [];
    } catch {
      return [];
    }
  }
  const request = await createServerNextRequest();
  return fetchRemoteSchemaListStrict(request, schemaId, 'includeAllFields=true');
}

export async function loadSchemaRowByIdForSsr(
  schemaId: string,
  recordId: string,
): Promise<Record<string, unknown> | null> {
  if (isDemoModeEnabled()) {
    try {
      const rows = readSchemaData<Record<string, unknown>>(schemaId) ?? [];
      return rows.find((r) => String(r.id) === recordId) ?? null;
    } catch {
      return null;
    }
  }
  const request = await createServerNextRequest();
  return fetchRemoteSchemaRecordByIdRequireAvailable(request, schemaId, recordId);
}
