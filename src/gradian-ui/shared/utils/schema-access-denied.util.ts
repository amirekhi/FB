import type { AccessCheckResult } from '@/gradian-ui/shared/utils/access-control';

/**
 * Detect Genora schema-permission denials from /api/data and /api/schemas responses.
 */
const SCHEMA_OR_DASHBOARD_ACCESS_DENIED_PATTERN =
  /access denied(?:\s+for\s+schema)?|do not have access|don't have access|do not have permission|don't have permission/i;

export function isSchemaAccessDenied(
  statusCode?: number | null,
  messageOrError?: string | null,
): boolean {
  if (statusCode === 403) return true;
  if (!messageOrError) return false;
  return SCHEMA_OR_DASHBOARD_ACCESS_DENIED_PATTERN.test(messageOrError);
}

export function buildSchemaAccessDeniedCheck(options: {
  schemaId?: string;
  dataId?: string;
  message?: string | null;
  reason?: string | null;
}): AccessCheckResult {
  const message = options.message?.trim();
  const machineReason = options.reason?.trim();
  return {
    hasAccess: false,
    code: 'FORBIDDEN',
    schemaId: options.schemaId,
    dataId: options.dataId,
    reason:
      message ||
      machineReason ||
      "You don't have permission to access this resource.",
    // Surface Genora machine reason (e.g. deny_permission_matched) in the footer.
    requiredPermission: machineReason || undefined,
  };
}
