'use client';

import { memo } from 'react';
import { motion } from 'framer-motion';
import { Badge } from '@/components/ui/badge';
import { FormSchema } from '../types';
import { IconRenderer } from '@/gradian-ui/shared/utils/icon-renderer';
import { UI_PARAMS } from '@/gradian-ui/shared/configs/ui-config';
import { useLanguageStore } from '@/stores/language.store';
import { getDefaultLanguage } from '@/gradian-ui/shared/utils/translation-utils';
import { getSchemaTranslatedPluralName, getSchemaTranslatedDescription, highlightText } from '../utils/schema-utils';
import { SchemaRowActionsMenu } from './SchemaRowActionsMenu';

interface SchemaListViewProps {
  schemas: FormSchema[];
  onEdit: (schema: FormSchema) => void;
  onView: (schema: FormSchema) => void;
  onDelete: (schema: FormSchema) => void;
  canEdit?: boolean;
  canDeactivate?: boolean;
  searchQuery?: string;
}

interface SchemaListItemProps {
  schema: FormSchema;
  index: number;
  onEdit: (schema: FormSchema) => void;
  onView: (schema: FormSchema) => void;
  onDelete: (schema: FormSchema) => void;
  canEdit?: boolean;
  canDeactivate?: boolean;
  searchQuery?: string;
}

const SchemaListItemComponent = memo(
  ({ schema, index, onEdit, onView, onDelete, canEdit = true, canDeactivate = true, searchQuery }: SchemaListItemProps) => {
    const language = useLanguageStore((s) => s.language) ?? getDefaultLanguage();
    const animationDelay = Math.min(
      index * UI_PARAMS.CARD_INDEX_DELAY.STEP,
      UI_PARAMS.CARD_INDEX_DELAY.MAX,
    );
    const isInactive = schema.inactive;
    const showStats = false;

    return (
      <motion.div
        initial={{ opacity: 0, x: -20, scale: 0.99 }}
        animate={{ opacity: 1, x: 0, scale: 1 }}
        transition={{ duration: 0.18, delay: animationDelay, ease: 'easeOut' }}
        whileHover={{
          scale: 1.01,
          transition: { type: 'spring', stiffness: 420, damping: 22 },
        }}
        className={`group relative flex items-center gap-4 overflow-hidden rounded-xl border p-4 shadow-sm transition-all duration-300 hover:-translate-y-0.5 hover:border-violet-300/80 hover:shadow-lg ${
          isInactive
            ? 'border-slate-200 bg-slate-50/95 dark:border-slate-800/70 dark:bg-slate-900/75 opacity-75'
            : [
                // Light mode
                'border-violet-100/80 bg-gradient-to-r from-violet-50/90 via-white to-indigo-50/80',
                // Dark mode (softer neutral)
                'dark:border-slate-700/80 dark:bg-gradient-to-r dark:from-slate-900/85 dark:via-slate-900/80 dark:to-zinc-900/80',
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
        <div className="relative z-10 flex items-center gap-3 flex-1 min-w-0">
          {schema.icon && (
            <IconRenderer
              iconName={schema.icon}
              className={`h-8 w-8 shrink-0 ${
                isInactive ? 'text-slate-400' : 'text-violet-600 dark:text-violet-300'
              }`}
            />
          )}
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 mb-1">
              <h3
                className={`text-base font-semibold truncate ${
                  isInactive
                    ? 'text-slate-500 dark:text-slate-400'
                    : 'text-slate-900 dark:text-slate-100'
                }`}
              >
                {highlightText(
                  getSchemaTranslatedPluralName(schema, language, schema.plural_name ?? schema.singular_name ?? schema.id ?? ''),
                  searchQuery,
                )}
              </h3>
              {isInactive && (
                <Badge className="text-[10px] px-1.5 py-0 bg-slate-300 text-slate-600">
                  Inactive
                </Badge>
              )}
            </div>
            {(schema.description || schema.description_translations?.length) && (
              <p
                className={`text-sm line-clamp-1 ${
                  isInactive
                    ? 'text-slate-400 dark:text-slate-500'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                {highlightText(
                  getSchemaTranslatedDescription(schema, language, schema.description ?? ''),
                  searchQuery,
                )}
              </p>
            )}
            {showStats && null}
          </div>
        </div>
        <div className="relative z-10 shrink-0">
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
      </motion.div>
    );
  },
);

SchemaListItemComponent.displayName = 'SchemaListItemComponent';

export function SchemaListView({
  schemas,
  onEdit,
  onView,
  onDelete,
  canEdit = true,
  canDeactivate = true,
  searchQuery,
}: SchemaListViewProps) {
  return (
    <div className="space-y-3">
      {schemas.map((schema, index) => (
        <SchemaListItemComponent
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

