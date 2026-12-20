'use client';

import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { handleForceLogout } from '../utils/auth-events';
import { REQUIRE_LOGIN } from '../configs/env-config';
import {
  DEFAULT_IDLE_TIMEOUT_MS,
  getLastUserActivityTimestamp,
  isUserIdleExceeded,
  shouldEnforceIdleLogout,
  touchUserActivity,
} from '../utils/user-activity';

type IdleContextValue = {
  lastInteraction: number | null;
  idleTimeoutMs: number;
  isIdle: boolean;
  touch: () => void;
};

const IdleContext = createContext<IdleContextValue | undefined>(undefined);

const HEARTBEAT_MS = 30 * 1000; // periodic check

/** @deprecated Use isUserIdleExceeded from user-activity.ts */
export function isIdleBeyondThreshold(thresholdMs: number): boolean {
  return isUserIdleExceeded(thresholdMs);
}

type ProviderProps = {
  idleTimeoutMs?: number;
  children: React.ReactNode;
};

const TOUCH_THROTTLE_MS = 1000;

export function IdleTimeoutProvider({ idleTimeoutMs = DEFAULT_IDLE_TIMEOUT_MS, children }: ProviderProps) {
  const [lastInteraction, setLastInteraction] = useState<number | null>(() => getLastUserActivityTimestamp());
  const [isIdle, setIsIdle] = useState(false);
  const timeoutRef = useRef<NodeJS.Timeout | null>(null);
  const hasDispatchedIdleLogoutRef = useRef(false);
  const lastTouchRef = useRef(0);

  const touch = useCallback(() => {
    const now = Date.now();
    lastTouchRef.current = now;
    setLastInteraction(now);
    setIsIdle(false);
    touchUserActivity();
  }, []);

  // One-time init: set lastInteraction if never set (run once on mount, ref guards against double-invocation in Strict Mode)
  const initDoneRef = useRef(false);
  useEffect(() => {
    if (initDoneRef.current) return;
    if (getLastUserActivityTimestamp() === null) {
      initDoneRef.current = true;
      touch();
    }
  }, [touch]);

  // Track user interactions (throttled to avoid "Maximum update depth" when many events fire in quick succession)
  useEffect(() => {
    const handler = () => {
      const now = Date.now();
      if (now - lastTouchRef.current < TOUCH_THROTTLE_MS) return;
      lastTouchRef.current = now;
      setLastInteraction(now);
      setIsIdle(false);
      touchUserActivity();
    };
    const events = ['click', 'touchstart', 'keydown', 'keypress', 'mousemove', 'scroll'];
    events.forEach((evt) => document.addEventListener(evt, handler, { passive: true }));
    return () => {
      events.forEach((evt) => document.removeEventListener(evt, handler));
    };
  }, []);

  // Returning to the tab counts as activity (e.g. after reading inbox without mouse movement)
  useEffect(() => {
    const onVisibilityChange = () => {
      if (document.visibilityState !== 'visible') return;
      touch();
    };
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => document.removeEventListener('visibilitychange', onVisibilityChange);
  }, [touch]);

  // Single heartbeat: enforce idle logout and periodically update isIdle (no per-second setState to avoid re-render cascade and "Maximum update depth")
  useEffect(() => {
    timeoutRef.current = setInterval(() => {
      if (typeof window === 'undefined') return;

      const onLoginPage = window.location.pathname.startsWith('/authentication/login');
      if (REQUIRE_LOGIN && shouldEnforceIdleLogout(idleTimeoutMs) && !onLoginPage) {
        if (!hasDispatchedIdleLogoutRef.current) {
          hasDispatchedIdleLogoutRef.current = true;
          queueMicrotask(() => {
            const stillOnLoginPage = window.location.pathname.startsWith('/authentication/login');
            if (!shouldEnforceIdleLogout(idleTimeoutMs) || stillOnLoginPage) {
              hasDispatchedIdleLogoutRef.current = false;
              return;
            }
            handleForceLogout('Idle timeout exceeded', {
              source: 'IdleTimeoutProvider',
            });
          });
        }
      } else {
        hasDispatchedIdleLogoutRef.current = false;
      }
      const now = Date.now();
      const idle = lastInteraction !== null && now - lastInteraction > idleTimeoutMs;
      setIsIdle(idle);
    }, HEARTBEAT_MS);

    return () => {
      if (timeoutRef.current) clearInterval(timeoutRef.current);
    };
  }, [idleTimeoutMs, lastInteraction]);

  const value = useMemo<IdleContextValue>(
    () => ({
      lastInteraction,
      idleTimeoutMs,
      isIdle,
      touch,
    }),
    [isIdle, idleTimeoutMs, lastInteraction, touch],
  );

  return <IdleContext.Provider value={value}>{children}</IdleContext.Provider>;
}

export function useIdleTimeout() {
  const ctx = useContext(IdleContext);
  if (!ctx) {
    throw new Error('useIdleTimeout must be used within IdleTimeoutProvider');
  }
  return ctx;
}
