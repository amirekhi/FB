import { NextResponse } from 'next/server';

export const GRADIAN_FLOW_SOURCE = 'gradian-flow' as const;

export function gradianFlowMeta(
  extra?: Record<string, unknown>,
): { source: typeof GRADIAN_FLOW_SOURCE } & Record<string, unknown> {
  return { source: GRADIAN_FLOW_SOURCE, ...extra };
}

/** Merge `meta.source: gradian-flow` into a BFF JSON envelope (same pattern as gradian-ai). */
export function withGradianFlowMeta<T extends Record<string, unknown>>(
  payload: T,
  extraMeta?: Record<string, unknown>,
): T & { meta: ReturnType<typeof gradianFlowMeta> } {
  const existing = payload.meta;
  const merged =
    existing && typeof existing === 'object' && !Array.isArray(existing)
      ? gradianFlowMeta({ ...(existing as Record<string, unknown>), ...extraMeta })
      : gradianFlowMeta(extraMeta);
  return { ...payload, meta: merged };
}

/** Standard JSON response for gradian-flow-backed BFF routes. */
export function flowBffJson(body: unknown, status = 200): NextResponse {
  const isSuccess = status >= 200 && status < 300;
  if (body && typeof body === 'object' && !Array.isArray(body)) {
    const record = body as Record<string, unknown>;
    const payload =
      isSuccess && record.success === undefined ? { ...record, success: true } : record;
    return NextResponse.json(withGradianFlowMeta(payload), { status });
  }
  return NextResponse.json(
    withGradianFlowMeta({ success: isSuccess, data: body }),
    { status },
  );
}

export async function attachGradianFlowMetaToResponse(response: NextResponse): Promise<NextResponse> {
  if (response.status === 204 || response.status === 205) {
    return response;
  }
  const contentType = response.headers.get('content-type');
  if (!contentType?.includes('application/json')) {
    return response;
  }
  try {
    const payload = await response.clone().json();
    return flowBffJson(payload, response.status);
  } catch {
    return response;
  }
}
