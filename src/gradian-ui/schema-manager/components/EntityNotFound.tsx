'use client';

import { ResourceStatusPanel } from '@/gradian-ui/schema-manager/components/ResourceStatusPanel';
import { useBackIcon } from '@/gradian-ui/shared/hooks/use-back-icon';
import { getDefaultLanguage, getT } from '@/gradian-ui/shared/utils/translation-utils';
import { TRANSLATION_KEYS } from '@/gradian-ui/shared/translations';
import { useLanguageStore } from '@/stores/language.store';

interface EntityNotFoundProps {
  title?: string;
  description?: string;
  entityName?: string;
  entityId?: string;
  helperText?: string;
  onGoBack?: () => void;
  showGoBackButton?: boolean;
  homeHref?: string;
  showHomeButton?: boolean;
  listHref?: string;
  showListButton?: boolean;
  onRefresh?: () => void | Promise<void>;
  refreshing?: boolean;
  errorCodeText?: string;
  layout?: 'inset' | 'full';
}

export function EntityNotFound({
  title,
  description,
  entityName = 'Entity',
  entityId,
  helperText,
  onGoBack,
  showGoBackButton = true,
  homeHref = '/apps',
  showHomeButton = false,
  listHref,
  showListButton = true,
  onRefresh,
  refreshing = false,
  errorCodeText,
  layout = 'inset',
}: EntityNotFoundProps) {
  const BackIcon = useBackIcon();
  const language = useLanguageStore((s) => s.language) ?? getDefaultLanguage();
  const defaultLang = getDefaultLanguage();
  const t = (key: string) => getT(key, language, defaultLang);

  const defaultTitle = title || t(TRANSLATION_KEYS.RESOURCE_NOT_FOUND_TITLE);
  const defaultDescription =
    description ||
    (entityId
      ? `The ${entityName.toLowerCase()} with ID "${entityId}" doesn't exist or has been deleted.`
      : t(TRANSLATION_KEYS.RESOURCE_NOT_FOUND_DESCRIPTION));
  const defaultHelperText = helperText || t(TRANSLATION_KEYS.RESOURCE_NOT_FOUND_HELPER);

  const details = [
    t(TRANSLATION_KEYS.ACCESS_DENIED_ERROR_CODE)
      .replace('{status}', '404')
      .replace('{code}', errorCodeText || 'NOT_FOUND'),
    entityId
      ? t(TRANSLATION_KEYS.ACCESS_DENIED_LABEL_DATA).replace('{id}', entityId)
      : null,
  ].filter((item): item is string => Boolean(item));

  return (
    <ResourceStatusPanel
      kind="not-found"
      status={404}
      title={defaultTitle}
      description={defaultDescription}
      helperLabel={t(TRANSLATION_KEYS.RESOURCE_NOT_FOUND_WHAT_HAPPENED)}
      helperText={defaultHelperText}
      details={details}
      onGoBack={onGoBack}
      goBackLabel={t(TRANSLATION_KEYS.BUTTON_GO_BACK)}
      showGoBackButton={showGoBackButton}
      BackIcon={BackIcon}
      homeHref={homeHref}
      homeLabel={t(TRANSLATION_KEYS.ACTION_GO_TO_APPS)}
      showHomeButton={showHomeButton}
      listHref={listHref}
      listLabel={`View all ${entityName}s`}
      showListButton={showListButton && Boolean(listHref)}
      onRefresh={onRefresh}
      refreshLabel={t(TRANSLATION_KEYS.BUTTON_REFRESH)}
      refreshingLabel={t(TRANSLATION_KEYS.MESSAGE_REFRESHING)}
      refreshing={refreshing}
      layout={layout}
    />
  );
}
