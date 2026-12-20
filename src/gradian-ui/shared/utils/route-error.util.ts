import { isSchemaAccessDenied } from '@/gradian-ui/shared/utils/schema-access-denied.util';
import { isGradianAiConnectionErrorMessage } from '@/gradian-ui/ai/builder/utils/gradian-ai-connection-error.util';

const INTERNAL_SERVICE_AUTH_PATTERN =
  /invalid or missing internal api key|service authentication failed|internal api key/i;

export function getRouteErrorMessage(error: unknown): string {
  if (error instanceof Error) return error.message;
  if (typeof error === 'string') return error;
  return '';
}

export function isInternalServiceAuthError(message: string): boolean {
  return INTERNAL_SERVICE_AUTH_PATTERN.test(message);
}

/** Upstream AI / gateway outages that must not render as generic Unexpected Error. */
export function isUpstreamAiServiceUnavailableError(message: string): boolean {
  return isGradianAiConnectionErrorMessage(message);
}

const ACCESS_DENIED_MESSAGE_PATTERN =
  /access denied|do not have access|don't have access|do not have permission|don't have permission|permission to (access|view|edit)/i;

export function isRouteAccessDeniedError(message: string): boolean {
  return isSchemaAccessDenied(null, message) || ACCESS_DENIED_MESSAGE_PATTERN.test(message);
}

export function shouldShowAccessDeniedForRouteError(error: unknown): boolean {
  const message = getRouteErrorMessage(error);
  if (!message) return false;
  return (
    isInternalServiceAuthError(message) ||
    isUpstreamAiServiceUnavailableError(message) ||
    isRouteAccessDeniedError(message)
  );
}
