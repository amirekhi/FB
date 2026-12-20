// Logging Configuration

import {
  isNextPublicDebugFormModalEnabled,
  isNextPublicEnableEnvLogEnabled,
} from '../utils/next-public-env-flags';
import { isEnvTruthy } from '../utils/env-bool';

export enum LogType {
  FORM_DATA = 'FORM_DATA',
  REQUEST_BODY = 'REQUEST_BODY',
  REQUEST_RESPONSE = 'REQUEST_RESPONSE',
  AI_BODY_LOG = 'AI_BODY_LOG',
  AI_RESPONSE_LOG = 'AI_RESPONSE_LOG',
  AI_MODEL_LOG = 'AI_MODEL_LOG',
  /** Moderation API outcome (scores / triggered categories; no raw user text) */
  AI_MODERATION_LOG = 'AI_MODERATION_LOG',
  SCHEMA_LOADER = 'SCHEMA_LOADER',
  /** Outbound HTTP from Next API routes to other backends (e.g. data/schemas proxies). Not browser→Next requests. */
  CALL_BACKEND = 'CALL_BACKEND',
  ENDPOINT_LOG = 'ENDPOINT_LOG',
  INDEXDB_CACHE = 'INDEXDB_CACHE',
  INTEGRATION_LOG = 'INTEGRATION_LOG',
  GRAPH_LOG = 'GRAPH_LOG',
  EMAIL_LOG = 'EMAIL_LOG',
  LOGIN_LOG = 'LOGIN_LOG',
  INFRA_LOG = 'INFRA_LOG',
  CLIENT_LOG = 'CLIENT_LOG',
  /** Verbose component mount/render/trace (e.g. FormModal dev diagnostics) */
  COMPONENT_RENDER = 'COMPONENT_RENDER',
  /** Startup env diagnostics (masked NEXT_PUBLIC_* / server env reads) */
  ENV_LOG = 'ENV_LOG',
  /**
   * Schema ACL / catch-all visibility (Our Users). Always useful for monitoring —
   * kept on even when ENABLE_LOGGING is off.
   */
  SCHEMA_ACL = 'SCHEMA_ACL',
  /**
   * Escalation lifecycle (complete+continue, open, grants). Always on even when
   * ENABLE_LOGGING is off — same narrow exception pattern as ENDPOINT_LOG / SCHEMA_ACL.
   */
  ESCALATION = 'ESCALATION',
}

function isEnvLogDefaultEnabled(): boolean {
  if (isNextPublicEnableEnvLogEnabled()) {
    return true;
  }
  if (typeof process !== 'undefined' && process.env.NODE_ENV === 'development') {
    return true;
  }
  return false;
}

// Default log configuration
const defaultLogConfig: Record<LogType, boolean> = {
  [LogType.FORM_DATA]: false,
  [LogType.REQUEST_BODY]: false,
  [LogType.REQUEST_RESPONSE]: false,
  [LogType.AI_BODY_LOG]: false,
  [LogType.AI_RESPONSE_LOG]: false,
  [LogType.AI_MODEL_LOG]: true,
  [LogType.AI_MODERATION_LOG]: false,
  [LogType.SCHEMA_LOADER]: false,
  [LogType.CALL_BACKEND]: false,
  [LogType.ENDPOINT_LOG]: true,
  [LogType.INDEXDB_CACHE]: true,
  [LogType.INTEGRATION_LOG]: true,
  [LogType.GRAPH_LOG]: true,
  [LogType.EMAIL_LOG]: true,
  [LogType.LOGIN_LOG]: false,
  [LogType.INFRA_LOG]: false,
  [LogType.CLIENT_LOG]: true,
  [LogType.COMPONENT_RENDER]: false,
  [LogType.ENV_LOG]: isEnvLogDefaultEnabled(),
  [LogType.SCHEMA_ACL]: true,
  [LogType.ESCALATION]: true,
};

/**
 * Check if logging is enabled via environment variable
 * For server: ENABLE_LOGGING=true
 * For client: NEXT_PUBLIC_ENABLE_LOGGING=true
 */
function isLoggingEnabled(): boolean {
  if (typeof process !== 'undefined') {
    if (isEnvTruthy(process.env?.ENABLE_LOGGING)) {
      return true;
    }
    if (isEnvTruthy(process.env?.NEXT_PUBLIC_ENABLE_LOGGING)) {
      return true;
    }
  }

  return false;
}

// Load configuration
// Note: Logging is controlled by ENABLE_LOGGING=true (server) or NEXT_PUBLIC_ENABLE_LOGGING=true (client)
// See logging-custom.ts for the master switch
// If ENABLE_LOGGING is false, all log types are disabled regardless of defaults
// EXCEPT: ENDPOINT_LOG, ENV_LOG, SCHEMA_ACL, ESCALATION keep defaults when off
function loadLogConfig(): Record<LogType, boolean> {
  const config = { ...defaultLogConfig };
  
  // If logging is not enabled globally, disable all log types
  if (!isLoggingEnabled()) {
    const endpointLogValue = config[LogType.ENDPOINT_LOG];
    const envLogValue = config[LogType.ENV_LOG];
    const schemaAclValue = config[LogType.SCHEMA_ACL];
    const escalationValue = config[LogType.ESCALATION];
    const result = Object.values(LogType).reduce((acc, logType) => {
      acc[logType] = false;
      return acc;
    }, {} as Record<LogType, boolean>);
    result[LogType.ENDPOINT_LOG] = endpointLogValue;
    result[LogType.ENV_LOG] = envLogValue;
    // Operational ACL alerts must reach monitoring even without verbose logging.
    result[LogType.SCHEMA_ACL] = schemaAclValue;
    result[LogType.ESCALATION] = escalationValue;
    return result;
  }
  
  config[LogType.ENV_LOG] = true;
  // Respect defaultLogConfig for INFRA_LOG (often left off — ServerTokenCache
  // lookup/miss spam is noisy; enable explicitly when debugging auth/cache).
  config[LogType.CALL_BACKEND] = true;
  config[LogType.INTEGRATION_LOG] = true;
  config[LogType.REQUEST_RESPONSE] = false;

  if (isNextPublicDebugFormModalEnabled()) {
    config[LogType.COMPONENT_RENDER] = true;
  }
  return config;
}

export const LOG_CONFIG = loadLogConfig();

