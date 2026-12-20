'use client';

import { memo } from 'react';
import { motion } from 'framer-motion';
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { FormSchema } from '../types';
import { IconRenderer } from '@/gradian-ui/shared/utils/icon-renderer';
import { UI_PARAMS } from '@/gradian-ui/shared/configs/ui-config';
import { LoadingSkeleton } from '@/gradian-ui/layout/components';
import { getDefaultLanguage } from '@/gradian-ui/shared/utils/translation-utils';
import { useLanguageStore } from '@/stores/language.store';
import { getSchemaTranslatedPluralName, getSchemaTranslatedDescription, highlightText } from '../utils/schema-utils';
import { SchemaRowActionsMenu } from './SchemaRowActionsMenu';

interface SchemaCardGridProps {
  schemas: FormSchema[];
  onEdit: (schema: FormSchema) => void;
  onView: (schema: FormSchema) => void;
  onDelete: (schema: FormSchema) => void;
  canEdit?: boolean;
  canDeactivate?: boolean;
  searchQuery?: string;
}

interface SchemaCardProps {
  schema: FormSchema;
  index: number;
  onEdit: (schema: FormSchema) => void;
  onView: (schema: FormSchema) => void;
  onDelete: (schema: FormSchema) => void;
  canEdit?: boolean;
  canDeactivate?: boolean;
  searchQuery?: string;
}

interface SchemaCardSkeletonGridProps {
  count?: number;
}

const SchemaCardComponent = memo(({
  schema,
  index,
  onEdit,
  onView,
  onDelete,
  canEdit = true,
  canDeactivate = true,
  searchQuery,
}: SchemaCardProps) => {
  const language = useLanguageStore((s) => s.language) || getDefaultLanguage();
  const animationDelay = Math.min(index * UI_PARAMS.CARD_INDEX_DELAY.STEP, UI_PARAMS.CARD_INDEX_DELAY.MAX);
  const isInactive = schema.inactive;
  const showStats = false;

  return (
    <motion.div
      initial={{ opacity: 0, y: 20, scale: 0.985 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ duration: 0.18, delay: animationDelay, ease: 'easeOut' }}
      whileHover={{
        scale: 1.01,
        transition: { type: 'spring', stiffness: 420, damping: 22 },
      }}
    >
      <Card
        className={`group relative flex h-full flex-col overflow-hidden border shadow-sm transition-all duration-300 hover:-translate-y-0.5 hover:border-violet-300/80 hover:shadow-lg ${
          isInactive
            ? 'border-slate-200 bg-slate-50/95 dark:border-slate-800/70 dark:bg-slate-900/75 opacity-75'
            : [
                // Light mode: soft violet gradient
                'border-violet-100/80 bg-gradient-to-br from-violet-50/90 via-white to-indigo-50/80',
                // Dark mode: softer neutral (less black)
                'dark:border-slate-700/80 dark:bg-gradient-to-br dark:from-slate-900/85 dark:via-slate-900/80 dark:to-zinc-900/80',
              ].join(' ')
        }`}
      >
        {!isInactive && (
          <div
            className="pointer-events-none absolute inset-0 opacity-20 dark:opacity-10"
            style={{
              backgroundImage:
                'radial-gradient(circle at 2px 2px, rgba(148,163,184,0.30) 1px, transparent 0)',
              backgroundSize: '22px 22px',
            }}
          />
        )}
        <CardHeader className="relative z-10 pb-3 pt-4 px-4">
          <div className="flex items-start justify-between">
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 mb-1.5">
                {schema.icon && (
                  <IconRenderer 
                    iconName={schema.icon} 
                    className={`h-5 w-5 shrink-0 ${
                      isInactive ? 'text-slate-400' : 'text-violet-600 dark:text-violet-300'
                    }`} 
                  />
                )}
                <CardTitle
                  className={`text-base font-semibold truncate ${
                    isInactive ? 'text-slate-500 dark:text-slate-400' : 'text-slate-900 dark:text-slate-100'
                  }`}
                >
                  {highlightText(
                    getSchemaTranslatedPluralName(schema, language, schema.plural_name ?? schema.singular_name ?? schema.id ?? ''),
                    searchQuery,
                  )}
                </CardTitle>
                {schema.showInNavigation && (
                  <Badge variant="secondary" className="text-[10px] px-1.5 py-0 bg-violet-100 text-violet-700 dark:bg-violet-900/30 dark:text-violet-300">
                    Nav
                  </Badge>
                )}
                {isInactive && (
                  <Badge variant="secondary" className="text-[10px] px-1.5 py-0 bg-slate-300 text-slate-600">
                    Inactive
                  </Badge>
                )}
              </div>
              {(schema.description || schema.description_translations?.length) && (
                <p className={`text-xs line-clamp-1 mt-1 ${
                  isInactive ? 'text-slate-400 dark:text-slate-500' : 'text-slate-500 dark:text-slate-400'
                }`}>
                  {highlightText(
                    getSchemaTranslatedDescription(schema, language, schema.description ?? ''),
                    searchQuery,
                  )}
                </p>
              )}
            </div>
            <div className="ms-2 shrink-0">
              <SchemaRowActionsMenu
                schema={schema}
                canEdit={canEdit}
                canDeactivate={canDeactivate}
                onView={onView}
                onEdit={onEdit}
                onDelete={onDelete}
                minimalButtons
              />
            </div>
          </div>
        </CardHeader>
        {showStats && null}
      </Card>
    </motion.div>
  );
});

SchemaCardComponent.displayName = 'SchemaCardComponent';

export function SchemaCardGrid({
  schemas,
  onEdit,
  onView,
  onDelete,
  canEdit = true,
  canDeactivate = true,
  searchQuery,
}: SchemaCardGridProps) {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
      {schemas.map((schema, index) => (
        <SchemaCardComponent
          key={schema.id}
          schema={schema}
          index={index}
          onEdit={onEdit}
          onView={onView}
          onDelete={onDelete}
          canEdit={canEdit}
          canDeactivate={canDeactivate}
          searchQuery={searchQuery}
        />
      ))}
    </div>
  );
}

export function SchemaCardSkeletonGrid({ count = 6 }: SchemaCardSkeletonGridProps) {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
      {Array.from({ length: count }).map((_, index) => (
        <motion.div
          key={index}
          initial={{ opacity: 0, y: 15 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{
            duration: 0.25,
            delay: Math.min(index * UI_PARAMS.CARD_INDEX_DELAY.STEP, UI_PARAMS.CARD_INDEX_DELAY.SKELETON_MAX ?? 0.25),
            ease: 'easeOut',
          }}
        >
          <div className="h-32 rounded-xl border border-violet-100/70 bg-gradient-to-br from-violet-50/70 via-white to-indigo-50/70 shadow-sm dark:border-slate-700/80 dark:bg-gradient-to-br dark:from-slate-900/85 dark:via-slate-900/80 dark:to-zinc-900/80 animate-pulse" />
        </motion.div>
      ))}
    </div>
  );
}
