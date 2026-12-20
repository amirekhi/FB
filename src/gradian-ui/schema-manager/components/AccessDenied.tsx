'use client';

import { ResourceStatusPanel } from '@/gradian-ui/schema-manager/components/ResourceStatusPanel';
import { useBackIcon } from '@/gradian-ui/shared/hooks/use-back-icon';
import { getDefaultLanguage, getT } from '@/gradian-ui/shared/utils/translation-utils';
import { translateKnownApiErrorMessage } from '@/gradian-ui/shared/utils/api-error-message.util';
import { TRANSLATION_KEYS } from '@/gradian-ui/shared/translations';
import { useLanguageStore } from '@/stores/language.store';
import { AccessCheckResult } from '@/gradian-ui/shared/utils/access-control';

interface AccessDeniedProps {
  title?: string;
  description?: string;
  helperText?: string;
  onGoBack?: () => void;
  showGoBackButton?: boolean;
  homeHref?: string;
  showHomeButton?: boolean;
  onRefresh?: () => void | Promise<void>;
  refreshing?: boolean;
  accessCheck?: AccessCheckResult;
  layout?: 'inset' | 'full';
}

/** English defaults historically passed by callers — map to translated copy. */
const LEGACY_TITLES = new Set(['Access Denied', 'Authentication Required', 'Not found', 'Not Found']);
const LEGACY_DESCRIPTIONS = new Set([
  "You don't have permission to access this resource.",
  "You don't have permission to view this resource.",
  'You must be signed in to access this page.',
  'This feature is not enabled for your organization.',
  'This page is restricted to System Administrators.',
  'This feature is restricted to System Administrators for this tenant.',
]);
const LEGACY_HELPERS = new Set([
  'If you believe you should have access, please contact your system administrator.',
  'Viewer access is read-only. Ask an administrator for Contributor or Admin mapping.',
]);

const LEGACY_REASON_KEYS: Record<string, string> = {
  'Sign in to access this page.': 'ACCESS_DENIED_AUTH_REQUIRED_DESCRIPTION',
  'Exit view-as before opening System Administrator tools.': 'ACCESS_DENIED_EXIT_VIEW_AS',
  'This page is only available to users with the System Administrator entity type.':
    'ACCESS_DENIED_SYSTEM_ADMIN_ENTITY_TYPE',
  'This page is restricted to System Administrators.': 'ACCESS_DENIED_SYSTEM_ADMIN_ONLY',
  'This feature is restricted to System Administrators for this tenant.':
    'ACCESS_DENIED_SYSTEM_ADMIN_FEATURE',
  'This feature is not enabled for your organization.': 'ACCESS_DENIED_FEATURE_DISABLED',
  'This schema is not published for this tenant.': 'ACCESS_DENIED_DRAFT_SCHEMA',
  'This schema is not published for this tenant and is only available to System Administrators.':
    'ACCESS_DENIED_DRAFT_SCHEMA_REASON',
  ACCESS_DENIED_SCHEMA_ROLE_VIEW: 'ACCESS_DENIED_SCHEMA_ROLE_VIEW',
  'Your role does not have access to this schema.': 'ACCESS_DENIED_SCHEMA_ROLE_VIEW',
  'You do not have access to this schema.': 'ACCESS_DENIED_SCHEMA_ROLE_VIEW',
  ACCESS_DENIED_SCHEMA_ROLE_CREATE_UPDATE: 'ACCESS_DENIED_SCHEMA_ROLE_CREATE_UPDATE',
  'You do not have permission to modify records for this schema.':
    'ACCESS_DENIED_SCHEMA_ROLE_CREATE_UPDATE',
  'You do not have permission to modify this schema definition.':
    'ACCESS_DENIED_SCHEMA_ROLE_CREATE_UPDATE',
  ACCESS_DENIED_SCHEMA_ROLE_DELETE: 'ACCESS_DENIED_SCHEMA_ROLE_DELETE',
  'You do not have permission to delete records for this schema.':
    'ACCESS_DENIED_SCHEMA_ROLE_DELETE',
  'You do not have access to this dashboard.': 'ACCESS_DENIED_DASHBOARD_DESCRIPTION',
  'You do not have permission to edit this dashboard.': 'ACCESS_DENIED_DASHBOARD_EDIT_DESCRIPTION',
};

export function AccessDenied({
  title,
  description,
  helperText,
  onGoBack,
  showGoBackButton = true,
  homeHref = '/apps',
  showHomeButton = true,
  onRefresh,
  refreshing = false,
  accessCheck,
  layout = 'inset',
}: AccessDeniedProps) {
  const BackIcon = useBackIcon();
  const language = useLanguageStore((s) => s.language) ?? getDefaultLanguage();
  const defaultLang = getDefaultLanguage();
  const t = (key: string) => getT(key, language, defaultLang);

  const isUnauthorized = accessCheck?.code === 'UNAUTHORIZED';
  const isNotFound = accessCheck?.code === 'NOT_FOUND';
  const kind = isUnauthorized ? 'unauthorized' : isNotFound ? 'not-found' : 'forbidden';
  const status = isUnauthorized ? 401 : isNotFound ? 404 : 403;

  const finalTitle = isUnauthorized
    ? t(TRANSLATION_KEYS.ACCESS_DENIED_AUTH_REQUIRED_TITLE)
    : isNotFound
      ? !title || LEGACY_TITLES.has(title)
        ? t(TRANSLATION_KEYS.RESOURCE_NOT_FOUND_TITLE)
        : title
      : !title || LEGACY_TITLES.has(title)
        ? t(TRANSLATION_KEYS.ACCESS_DENIED_TITLE)
        : title;

  const defaultDescription = isUnauthorized
    ? t(TRANSLATION_KEYS.ACCESS_DENIED_AUTH_REQUIRED_DESCRIPTION)
    : isNotFound
      ? t(TRANSLATION_KEYS.RESOURCE_NOT_FOUND_DESCRIPTION)
      : t(TRANSLATION_KEYS.ACCESS_DENIED_DESCRIPTION);

  const resolveCopy = (value: string | undefined, fallback: string) => {
    if (!value) return fallback;
    const reasonKey = LEGACY_REASON_KEYS[value];
    if (reasonKey) return t(TRANSLATION_KEYS[reasonKey as keyof typeof TRANSLATION_KEYS]);
    if (LEGACY_DESCRIPTIONS.has(value)) return fallback;
    // Genora / API bodies (e.g. Schema "id" is not published for this tenant).
    const translated = translateKnownApiErrorMessage(value, language, defaultLang);
    return translated !== value ? translated : value;
  };

  const finalDescription = resolveCopy(accessCheck?.reason || description, defaultDescription);

  const baseHelper =
    !helperText || LEGACY_HELPERS.has(helperText)
      ? isNotFound
        ? t(TRANSLATION_KEYS.RESOURCE_NOT_FOUND_HELPER)
        : t(TRANSLATION_KEYS.ACCESS_DENIED_HELPER)
      : helperText;

  const finalHelperText = accessCheck?.requiredRole
    ? `${t(TRANSLATION_KEYS.ACCESS_DENIED_REQUIRES_ROLE).replace('{role}', accessCheck.requiredRole)} ${baseHelper}`
    : baseHelper;

  const helperLabel = isNotFound
    ? t(TRANSLATION_KEYS.RESOURCE_NOT_FOUND_WHAT_HAPPENED)
    : t(TRANSLATION_KEYS.ACCESS_DENIED_NEED_ACCESS);

  const details = [
    t(TRANSLATION_KEYS.ACCESS_DENIED_ERROR_CODE)
      .replace('{status}', String(status))
      .replace('{code}', accessCheck?.code || (isNotFound ? 'NOT_FOUND' : t(TRANSLATION_KEYS.ACCESS_DENIED_TITLE))),
    accessCheck?.requiredPermission ? String(accessCheck.requiredPermission) : null,
    accessCheck?.schemaId
      ? t(TRANSLATION_KEYS.ACCESS_DENIED_LABEL_SCHEMA).replace('{id}', String(accessCheck.schemaId))
      : null,
    accessCheck?.dataId
      ? t(TRANSLATION_KEYS.ACCESS_DENIED_LABEL_DATA).replace('{id}', String(accessCheck.dataId))
      : null,
  ].filter((item): item is string => Boolean(item));

  return (
    <ResourceStatusPanel
      kind={kind}
      status={status}
      title={finalTitle}
      description={finalDescription}
      helperLabel={helperLabel}
      helperText={finalHelperText}
      details={details}
      onGoBack={onGoBack}
      goBackLabel={t(TRANSLATION_KEYS.BUTTON_GO_BACK)}
      showGoBackButton={showGoBackButton}
      BackIcon={BackIcon}
      homeHref={homeHref}
      homeLabel={t(TRANSLATION_KEYS.ACTION_GO_TO_APPS)}
      showHomeButton={showHomeButton}
      onRefresh={onRefresh}
      refreshLabel={t(TRANSLATION_KEYS.BUTTON_REFRESH)}
      refreshingLabel={t(TRANSLATION_KEYS.MESSAGE_REFRESHING)}
      refreshing={refreshing}
      showLoginButton={isUnauthorized}
      loginLabel={t(TRANSLATION_KEYS.ACCESS_DENIED_GO_TO_LOGIN)}
      layout={layout}
    />
  );
}
