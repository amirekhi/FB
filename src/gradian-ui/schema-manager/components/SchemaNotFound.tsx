'use client';

import { motion } from 'framer-motion';
import Link from 'next/link';
import { FileQuestion, RefreshCw, Loader2, LayoutDashboard } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useBackIcon } from '@/gradian-ui/shared/hooks/use-back-icon';
import { getT, getDefaultLanguage } from '@/gradian-ui/shared/utils/translation-utils';
import { TRANSLATION_KEYS } from '@/gradian-ui/shared/translations';
import { Card } from '@/components/ui/card';
import { useLanguageStore } from '@/stores/language.store';

interface SchemaNotFoundProps {
  title?: string;
  description?: string;
  helperText?: string;
  onGoBack?: () => void;
  showGoBackButton?: boolean;
  homeHref?: string;
  showHomeButton?: boolean;
  onRefresh?: () => void | Promise<void>;
  refreshing?: boolean;
  errorCodeText?: string;
}

export function SchemaNotFound({
  title,
  description,
  helperText,
  onGoBack,
  showGoBackButton = true,
  homeHref = '/apps',
  showHomeButton = true,
  onRefresh,
  refreshing = false,
  errorCodeText,
}: SchemaNotFoundProps) {
  const BackIcon = useBackIcon();
  const language = useLanguageStore((s) => s.language) ?? getDefaultLanguage();
  const defaultLang = getDefaultLanguage();
  const t = (key: string) => getT(key, language, defaultLang);

  const resolvedTitle = title ?? t(TRANSLATION_KEYS.SCHEMA_NOT_FOUND);
  const resolvedDescription =
    description ?? t(TRANSLATION_KEYS.SCHEMA_NOT_FOUND_DESCRIPTION);
  const resolvedHelper = helperText ?? t(TRANSLATION_KEYS.SCHEMA_NOT_FOUND_HELPER);
  const needPageLabel = t(TRANSLATION_KEYS.SCHEMA_NOT_FOUND_NEED_PAGE);
  const errorCodeLabel = t(TRANSLATION_KEYS.ACCESS_DENIED_ERROR_CODE)
    .replace('{status}', '404')
    .replace('{code}', errorCodeText || resolvedTitle);

  const handleGoBack = () => {
    if (onGoBack) {
      onGoBack();
    } else {
      window.history.back();
    }
  };

  return (
    <div className="flex items-center justify-center min-h-[calc(100vh-14rem)]">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
        className="w-full max-w-2xl"
      >
        <Card className="p-8 md:p-12">
          <div className="flex flex-col items-center text-center space-y-6">
            <motion.div
              initial={{ scale: 0 }}
              animate={{ scale: 1 }}
              transition={{ delay: 0.2, type: 'spring', stiffness: 200 }}
              className="relative"
            >
              <div className="absolute inset-0 bg-violet-100 rounded-full blur-md opacity-50 dark:bg-violet-900/30" />
              <div className="relative bg-linear-to-br from-violet-50 to-violet-50 p-8 rounded-full w-32 h-32 flex items-center justify-center dark:from-violet-950/50 dark:to-violet-950/50">
                <FileQuestion className="h-16 w-16 text-violet-600 dark:text-violet-400" strokeWidth={1.5} />
              </div>
            </motion.div>

            <div className="space-y-3">
              <motion.h2
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: 0.3 }}
                className="text-3xl md:text-4xl font-bold text-slate-900 dark:text-slate-100"
              >
                {resolvedTitle}
              </motion.h2>
              <motion.p
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: 0.4 }}
                className="text-lg text-slate-600 dark:text-slate-300 max-w-md"
              >
                {resolvedDescription}
              </motion.p>
            </div>

            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.5 }}
              className="max-w-md rounded-lg border border-sky-200 bg-sky-50 p-4 dark:border-sky-400/30 dark:bg-sky-500/10"
            >
              <p className="text-sm text-sky-900 dark:text-sky-100">
                <strong>{needPageLabel}</strong> {resolvedHelper}
              </p>
            </motion.div>

            {(showGoBackButton || showHomeButton || onRefresh) && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: 0.6 }}
                className="flex flex-col sm:flex-row gap-3 pt-4 flex-wrap"
              >
                {showGoBackButton && (
                  <Button
                    onClick={handleGoBack}
                    variant="outline"
                    className="flex items-center gap-2"
                  >
                    <BackIcon className="h-4 w-4" />
                    <span>{t(TRANSLATION_KEYS.BUTTON_GO_BACK)}</span>
                  </Button>
                )}
                {onRefresh && (
                  <Button
                    variant="outline"
                    onClick={() => onRefresh()}
                    disabled={refreshing}
                    className="flex items-center gap-2"
                  >
                    {refreshing ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <RefreshCw className="h-4 w-4" />
                    )}
                    <span>
                      {refreshing
                        ? t(TRANSLATION_KEYS.MESSAGE_REFRESHING)
                        : t(TRANSLATION_KEYS.BUTTON_REFRESH)}
                    </span>
                  </Button>
                )}
                {showHomeButton && (
                  <Link href={homeHref}>
                    <Button className="flex items-center gap-2 bg-violet-600 hover:bg-violet-700">
                      <LayoutDashboard className="h-4 w-4" />
                      <span>{t(TRANSLATION_KEYS.ACTION_GO_TO_APPS)}</span>
                    </Button>
                  </Link>
                )}
              </motion.div>
            )}

            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.7 }}
              className="pt-8 border-t border-slate-200 w-full dark:border-slate-700"
            >
              <p className="text-xs text-slate-500 dark:text-slate-400">{errorCodeLabel}</p>
            </motion.div>
          </div>
        </Card>
      </motion.div>
    </div>
  );
}
