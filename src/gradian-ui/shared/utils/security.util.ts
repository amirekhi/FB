/**
 * Security utilities for protecting sensitive data from client-side exposure
 * and preventing React DevTools from accessing sensitive information
 */

'use client';

const DEVTOOLS_POLL_INTERVAL_KEY = '__gradianDevtoolsPollInterval';

/**
 * Check if the application is running in production mode
 */
export const isProduction = (): boolean => {
  if (typeof window === 'undefined') {
    return process.env.NODE_ENV === 'production';
  }
  
  // Check environment variables first
  if (process.env.NODE_ENV === 'production' || process.env.NEXT_PUBLIC_ENVIRONMENT === 'production') {
    return true;
  }
  
  // Check hostname - production if not localhost or dev domains
  const hostname = window.location.hostname;
  return (
    hostname !== 'localhost' &&
    !hostname.includes('127.0.0.1') &&
    !hostname.includes('dev') &&
    !hostname.includes('localhost')
  );
};

/**
 * True when the app is loaded from a local machine hostname (including IPv6 loopback).
 * Used to avoid production-only client hardening that breaks debugging on `next start` / local HTTPS.
 */
const isLocalMachineHost = (): boolean => {
  if (typeof window === 'undefined') {
    return false;
  }
  const h = window.location.hostname;
  return (
    h === 'localhost' ||
    h === '127.0.0.1' ||
    h === '[::1]' ||
    h.endsWith('.localhost')
  );
};

/**
 * Disable React DevTools in production builds
 * This prevents inspection of React component state and props
 */
export const disableReactDevTools = (): void => {
  if (typeof window === 'undefined' || !isProduction()) {
    return;
  }

  // Disable React DevTools by overriding the __REACT_DEVTOOLS_GLOBAL_HOOK__
  try {
    const noop = () => undefined;
    const devtools = (window as any).__REACT_DEVTOOLS_GLOBAL_HOOK__;

    if (devtools) {
      // Override DevTools methods to prevent access
      devtools.inject = noop;
      devtools.onCommitFiberRoot = noop;
      devtools.onCommitFiberUnmount = noop;
      devtools.renderers = new Map();
      devtools.renderers.set(1, {
        supportsFiber: false,
        render: noop,
        findFiberByHostInstance: noop,
        version: '0.0.0',
      });
      // Do not call Object.defineProperty on the hook: React or the DevTools extension may have
      // already installed a non-configurable property, which throws "Cannot redefine property".
    }
  } catch (error) {
    // Silently fail if DevTools cannot be disabled
    console.warn('[Security] Could not disable React DevTools:', error);
  }
};

/**
 * Remove React DevTools from the DOM
 */
export const removeReactDevTools = (): void => {
  if (typeof window === 'undefined' || !isProduction()) {
    return;
  }

  try {
    // Remove DevTools panel if injected
    const devtools = document.getElementById('__REACT_DEVTOOLS_GLOBAL_HOOK__');
    if (devtools) {
      devtools.remove();
    }
  } catch (error) {
    // Silently fail
  }
};

/**
 * Sanitize sensitive data before storing in React state
 * Removes or masks sensitive fields
 */
export const sanitizeUserData = <T extends Record<string, any>>(data: T): T => {
  const sensitiveKeys = [
    'password',
    'token',
    'accessToken',
    'refreshToken',
    'secret',
    'apiKey',
    'privateKey',
    'creditCard',
    'ssn',
    'socialSecurityNumber',
    'passport',
  ];

  const sanitized = { ...data };

  for (const key of sensitiveKeys) {
    if (key in sanitized) {
      delete sanitized[key];
    }
  }

  return sanitized;
};

/**
 * Sanitize nested objects recursively
 */
export const sanitizeNestedData = <T>(data: T): T => {
  if (data === null || data === undefined) {
    return data;
  }

  if (Array.isArray(data)) {
    return data.map(sanitizeNestedData) as unknown as T;
  }

  if (typeof data === 'object') {
    const sanitized = sanitizeUserData(data as Record<string, any>);
    const result: Record<string, any> = {};

    for (const [key, value] of Object.entries(sanitized)) {
      result[key] = sanitizeNestedData(value);
    }

    return result as T;
  }

  return data;
};

/**
 * Mask sensitive string values (e.g., tokens, keys)
 */
export const maskSensitiveValue = (value: string, visibleChars = 4): string => {
  if (!value || value.length <= visibleChars * 2) {
    return '***';
  }
  const start = value.substring(0, visibleChars);
  const end = value.substring(value.length - visibleChars);
  const middle = '*'.repeat(Math.min(value.length - visibleChars * 2, 20));
  return `${start}${middle}${end}`;
};

/**
 * Check if DevTools are open (basic detection)
 */
export const detectDevTools = (): boolean => {
  if (typeof window === 'undefined') {
    return false;
  }

  try {
    const widthThreshold = window.outerWidth - window.innerWidth > 160;
    const heightThreshold = window.outerHeight - window.innerHeight > 160;
    
    if (widthThreshold || heightThreshold) {
      return true;
    }
  } catch (error) {
    // Silently fail
  }

  return false;
};

/**
 * Initialize security measures on client-side
 */
export const initializeSecurity = (): void => {
  if (typeof window === 'undefined') {
    return;
  }

  // Disable React DevTools in production (skip on local machine so production builds stay debuggable)
  if (isProduction() && !isLocalMachineHost()) {
    disableReactDevTools();
    removeReactDevTools();

    const existingIntervalId = (window as any)[DEVTOOLS_POLL_INTERVAL_KEY] as number | undefined;
    if (typeof existingIntervalId === 'number') {
      window.clearInterval(existingIntervalId);
    }

    // Heuristic DevTools detection — log at most once to avoid console noise
    let devToolsWarned = false;
    (window as any)[DEVTOOLS_POLL_INTERVAL_KEY] = window.setInterval(() => {
      if (!devToolsWarned && detectDevTools()) {
        devToolsWarned = true;
        console.warn('[Security] Developer tools detected. Sensitive operations may be logged.');
      }
    }, 1000);
  }
};

/** MediaPipe / TensorFlow Lite often log informational init lines via console.error (Emscripten stderr). */
export function isBenignMlConsoleNoise(message: string): boolean {
  const text = message.trim();
  if (!text) return false;
  return (
    /^INFO:\s*Created TensorFlow Lite XNNPACK delegate/i.test(text) ||
    /TensorFlow Lite XNNPACK delegate for CPU/i.test(text) ||
    /^I\d{4}\s+\d{2}:\d{2}:\d{2}/.test(text) ||
    /^\[?MediaPipe\]?.*\bINFO\b/i.test(text) ||
    /gl_context.*WebGL/i.test(text)
  );
}

export function shouldSuppressConsoleError(args: unknown[]): boolean {
  const combined = args
    .map((arg) => {
      if (typeof arg === 'string') return arg;
      if (arg instanceof Error) return `${arg.name}: ${arg.message}\n${arg.stack ?? ''}`;
      return String(arg);
    })
    .join(' ');
  if (isBenignMlConsoleNoise(combined)) return true;
  // ECharts remount / filter refetch: disposed instance + size-sensor disconnect races.
  // Zero-size init warn often omits the `[ECharts]` prefix (hidden tabs / flex settle).
  // Milkdown → Vue esm-bundler feature-flag noise (flags injected via webpack DefinePlugin).
  return (
    /\[ECharts\]/i.test(combined) ||
    /width\(-1\).*height\(-1\).*chart should be greater than 0/i.test(combined) ||
    /has been disposed/i.test(combined) ||
    /ResizeObserver loop/i.test(combined) ||
    /reading ['"]disconnect['"]/i.test(combined) ||
    /__VUE_OPTIONS_API__/i.test(combined) ||
    /__VUE_PROD_DEVTOOLS__/i.test(combined) ||
    /__VUE_PROD_HYDRATION_MISMATCH_DETAILS__/i.test(combined) ||
    /esm-bundler build of Vue/i.test(combined) ||
    /Missing `Description` or `aria-describedby/i.test(combined) ||
    // Dexie: expected when deleting IndexedDB while another tab/connection still holds it.
    /Another connection wants to delete database/i.test(combined)
  );
}

