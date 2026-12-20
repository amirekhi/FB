'use client';

import { loggingCustom } from './logging-custom';
import { LogType } from '../configs/log-config';
import { getAuthSessionValidatedAgeMs } from './auth-session-bootstrap';
import { getCrossTabSessionHintAgeMs } from './auth-cross-tab-session.util';
import { isUserIdleExceeded, shouldEnforceIdleLogout } from './user-activity';

const DIAG_BUFFER_KEY = 'gradian:auth:logout-diag-buffer';
const DIAG_BUFFER_MAX = 5;

export type AuthLogoutDiagnosticContext = {
  reason: string;
  source: string;
  bootstrapMode?: string;
  deferProbe?: boolean;
  lastApiStatus?: number;
  extra?: Record<string, unknown>;
};

export type AuthLogoutDiagnosticRecord = AuthLogoutDiagnosticContext & {
  at: string;
  pathname: string;
  sessionFlagAgeMs: number | null;
  crossTabHintAgeMs: number | null;
  idleExceeded: boolean;
  enforceIdleLogout: boolean;
  tabVisible: boolean;
  hasAccessTokenInMemory: boolean;
};

function readDiagBuffer(): AuthLogoutDiagnosticRecord[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = sessionStorage.getItem(DIAG_BUFFER_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as AuthLogoutDiagnosticRecord[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeDiagBuffer(record: AuthLogoutDiagnosticRecord): void {
  if (typeof window === 'undefined') return;
  try {
    const next = [record, ...readDiagBuffer()].slice(0, DIAG_BUFFER_MAX);
    sessionStorage.setItem(DIAG_BUFFER_KEY, JSON.stringify(next));
  } catch {
    // ignore quota errors
  }
}

export function getAuthLogoutDiagnosticBuffer(): AuthLogoutDiagnosticRecord[] {
  return readDiagBuffer();
}

export function recordAuthLogoutDiagnostics(
  ctx: AuthLogoutDiagnosticContext,
  options?: { hasAccessTokenInMemory?: boolean },
): AuthLogoutDiagnosticRecord {
  const record: AuthLogoutDiagnosticRecord = {
    ...ctx,
    at: new Date().toISOString(),
    pathname: typeof window !== 'undefined' ? window.location.pathname : '',
    sessionFlagAgeMs: getAuthSessionValidatedAgeMs(),
    crossTabHintAgeMs: getCrossTabSessionHintAgeMs(),
    idleExceeded: isUserIdleExceeded(),
    enforceIdleLogout: shouldEnforceIdleLogout(),
    tabVisible: typeof document !== 'undefined' ? document.visibilityState === 'visible' : true,
    hasAccessTokenInMemory: options?.hasAccessTokenInMemory ?? false,
  };

  if (typeof console !== 'undefined') {
    console.warn('[AUTH_LOGOUT_DIAG]', record);
  }
  loggingCustom(LogType.CLIENT_LOG, 'warn', `[AUTH_LOGOUT_DIAG] ${JSON.stringify(record)}`);
  writeDiagBuffer(record);
  return record;
}
