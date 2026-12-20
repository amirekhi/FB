/**
 * COMPONENT_RENDER diagnostics for FormModal / useFormModal / SchemaFormWrapper.
 * Set NEXT_PUBLIC_DEBUG_FORM_MODAL=true — logs appear in the browser console without NEXT_PUBLIC_ENABLE_LOGGING.
 * With NEXT_PUBLIC_ENABLE_LOGGING=true, the same lines also go through loggingCustom.
 */

import { loggingCustom } from '@/gradian-ui/shared/utils/logging-custom';
import { LogType } from '@/gradian-ui/shared/configs/log-config';
import { isNextPublicDebugFormModalEnabled } from '@/gradian-ui/shared/utils/next-public-env-flags';

function shouldLog(): boolean {
  return (
    process.env.NODE_ENV === 'development' &&
    typeof process !== 'undefined' &&
    isNextPublicDebugFormModalEnabled()
  );
}

function emitComponentRender(level: 'log' | 'warn', message: string): void {
  if (!shouldLog()) return;
  const stamp = new Date().toISOString();
  const line = `[${LogType.COMPONENT_RENDER}] ${stamp} | ${message}`;
  if (process.env.NEXT_PUBLIC_ENABLE_LOGGING === 'true') {
    loggingCustom(LogType.COMPONENT_RENDER, level === 'warn' ? 'warn' : 'debug', message);
  } else {
    if (level === 'warn') {
      console.warn(line);
    } else {
      console.info(line);
    }
  }
}

/**
 * Generic COMPONENT_RENDER line (DynamicPageRenderer, SchemaFormWrapper, etc.).
 */
export function componentRenderDevLog(message: string, level: 'log' | 'warn' = 'log'): void {
  emitComponentRender(level === 'warn' ? 'warn' : 'log', message);
}

export function formModalDevLog(phase: string, detail?: Record<string, unknown>): void {
  const suffix = detail && Object.keys(detail).length > 0 ? ` ${JSON.stringify(detail)}` : '';
  emitComponentRender('log', `[FormModal] ${phase}${suffix}`);
}

export function formModalDevTimeStart(label: string): (extra?: string) => void {
  if (!shouldLog()) {
    return () => {};
  }
  const t0 = typeof performance !== 'undefined' ? performance.now() : Date.now();
  return (extra?: string) => {
    const t1 = typeof performance !== 'undefined' ? performance.now() : Date.now();
    const ms = (t1 - t0).toFixed(1);
    emitComponentRender('log', `[FormModal] ${label}: ${ms}ms${extra ? ` ${extra}` : ''}`);
  };
}

export function formModalRenderWarn(message: string): void {
  emitComponentRender('warn', `[FormModal] ${message}`);
}
