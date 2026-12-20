'use client';

import React, { useMemo } from 'react';
import { cn } from '@/lib/utils';
import { IconRenderer } from '@/gradian-ui/shared/utils/icon-renderer';
import { resolveHighlightDirection } from '@/gradian-ui/shared/utils/highlighter';
import type { YamlFrontMatterData } from '../../utils/parse-yaml-front-matter';
import {
  buildGenericDetailFields,
  collectKnownTemplateKeys,
  resolveFrontMatterField,
  resolveSubtitleText,
  resolveTitleText,
} from '../../utils/yaml-front-matter-template.utils';
import { resolveFrontMatterTemplate } from '../../utils/yaml-front-matter-templates';
import type { YamlFrontMatterPanelTemplate } from '../../utils/yaml-front-matter-template.types';
import { YamlFrontMatterFieldRenderer } from './YamlFrontMatterFieldRenderer';

function collectFrontMatterDisplayText(data: YamlFrontMatterData): string {
  const parts: string[] = [];
  for (const value of Object.values(data)) {
    if (typeof value === 'string') {
      parts.push(value);
    } else if (value != null && typeof value !== 'object') {
      parts.push(String(value));
    } else if (Array.isArray(value)) {
      parts.push(value.map(String).join(' '));
    }
  }
  return parts.join(' ');
}

function useFrontMatterRtl(data: YamlFrontMatterData, ...extraText: Array<string | null | undefined>) {
  const extraJoined = extraText.filter(Boolean).join(' ');
  return useMemo(() => {
    const text = [collectFrontMatterDisplayText(data), extraJoined].filter(Boolean).join(' ');
    return resolveHighlightDirection(text) === 'rtl';
  }, [data, extraJoined]);
}

function frontMatterRtlSectionClass(isRtl: boolean) {
  return isRtl ? 'font-estedad [&_.font-mono]:font-estedad' : undefined;
}

export interface YamlFrontMatterPanelProps {
  data: YamlFrontMatterData;
  className?: string;
  /** Optional template override; defaults to auto-detected template */
  template?: YamlFrontMatterPanelTemplate;
}

function TemplateDrivenFrontMatterPanel({
  data,
  template,
  className,
}: {
  data: YamlFrontMatterData;
  template: YamlFrontMatterPanelTemplate;
  className?: string;
}) {
  const knownKeys = useMemo(() => collectKnownTemplateKeys(template), [template]);
  const title = template.title ? resolveTitleText(template.title, data) : null;
  const subtitle = template.subtitle ? resolveSubtitleText(template.subtitle, data) : null;

  const extraDetailFields = useMemo(
    () => buildGenericDetailFields(data, knownKeys, template.unknownFieldDefaults),
    [data, knownKeys, template.unknownFieldDefaults],
  );

  const headerBadges = template.sections.find((s) => s.id === 'header-badges');
  const headerStatus = template.sections.find((s) => s.id === 'header-status');
  const statsSection = template.sections.find((s) => s.id === 'stats');
  const detailsSection = template.sections.find((s) => s.id === 'details');

  const statusField = headerStatus?.fields[0]
    ? resolveFrontMatterField(headerStatus.fields[0], data)
    : null;

  const isRtl = useFrontMatterRtl(
    data,
    title?.primary,
    title?.secondary,
    subtitle,
  );

  return (
    <section
      className={cn(
        'not-prose mb-8 overflow-hidden rounded-2xl border border-slate-200/90 bg-linear-to-br from-white via-slate-50/80 to-violet-50/40 shadow-sm ring-1 ring-slate-200/60 dark:border-slate-800 dark:from-slate-900 dark:via-slate-900 dark:to-violet-950/20 dark:ring-slate-800/80',
        frontMatterRtlSectionClass(isRtl),
        className,
      )}
      dir={isRtl ? 'rtl' : undefined}
      aria-label="Document overview"
    >
      {(title || headerBadges || statusField) && (
        <div className="border-b border-slate-200/80 px-4 py-4 dark:border-slate-800 sm:px-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0 space-y-2">
              {headerBadges ? (
                <div className="flex flex-wrap items-center gap-2">
                  {headerBadges.fields.map((fieldTemplate) => {
                    const field = resolveFrontMatterField(fieldTemplate, data);
                    if (field.template.hideWhenEmpty && field.isEmpty) return null;
                    return (
                      <YamlFrontMatterFieldRenderer
                        key={fieldTemplate.key}
                        field={field}
                      />
                    );
                  })}
                </div>
              ) : null}
              {title ? (
                <div>
                  <h2 className="text-lg font-semibold tracking-tight text-slate-900 dark:text-slate-100 sm:text-xl">
                    {title.primary}
                    {title.secondary ? (
                      <span className="font-normal text-slate-500 dark:text-slate-400">
                        {' '}
                        · {title.secondary}
                      </span>
                    ) : null}
                  </h2>
                  {subtitle && template.subtitle ? (
                    <p className="mt-1 flex items-center gap-1.5 text-sm text-slate-600 dark:text-slate-400">
                      {template.subtitle.icon ? (
                        <IconRenderer
                          iconName={template.subtitle.icon}
                          className="h-3.5 w-3.5 shrink-0"
                        />
                      ) : null}
                      {subtitle}
                    </p>
                  ) : null}
                </div>
              ) : null}
            </div>
            {statusField && !(statusField.template.hideWhenEmpty && statusField.isEmpty) ? (
              <YamlFrontMatterFieldRenderer field={statusField} />
            ) : null}
          </div>
        </div>
      )}

      {statsSection ? (
        <div className="grid gap-2 px-4 py-4 sm:grid-cols-2 lg:grid-cols-4 sm:px-5">
          {statsSection.fields.map((fieldTemplate) => (
            <YamlFrontMatterFieldRenderer
              key={fieldTemplate.key}
              field={resolveFrontMatterField(fieldTemplate, data)}
            />
          ))}
        </div>
      ) : null}

      {(detailsSection || extraDetailFields.length > 0) && (
        <dl className="space-y-3 border-t border-slate-200/80 px-4 py-4 dark:border-slate-800 sm:px-5">
          {detailsSection?.fields.map((fieldTemplate) => {
            const field = resolveFrontMatterField(fieldTemplate, data);
            if (field.template.hideWhenEmpty && field.isEmpty) return null;
            return (
              <YamlFrontMatterFieldRenderer key={fieldTemplate.key} field={field} />
            );
          })}
          {extraDetailFields.map((fieldTemplate) => {
            const field = resolveFrontMatterField(fieldTemplate, data);
            if (field.isEmpty) return null;
            return (
              <YamlFrontMatterFieldRenderer key={`extra-${fieldTemplate.key}`} field={field} />
            );
          })}
        </dl>
      )}
    </section>
  );
}

function GenericFrontMatterPanel({ data, className }: YamlFrontMatterPanelProps) {
  const detailFields = useMemo(
    () => buildGenericDetailFields(data, new Set<string>()),
    [data],
  );

  const isRtl = useFrontMatterRtl(data);

  if (detailFields.length === 0) {
    return null;
  }

  return (
    <section
      className={cn(
        'not-prose mb-8 overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-sm ring-1 ring-slate-200/60 dark:border-slate-800 dark:bg-slate-900 dark:ring-slate-800/80',
        frontMatterRtlSectionClass(isRtl),
        className,
      )}
      dir={isRtl ? 'rtl' : undefined}
      aria-label="Document overview"
    >
      <div className="border-b border-slate-200/80 px-4 py-3 dark:border-slate-800 sm:px-5">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
          Overview
        </h2>
      </div>
      <dl className="space-y-3 px-4 py-4 dark:border-slate-800 sm:px-5">
        {detailFields.map((fieldTemplate) => {
          const field = resolveFrontMatterField(fieldTemplate, data);
          if (field.isEmpty) return null;
          return (
            <YamlFrontMatterFieldRenderer key={fieldTemplate.key} field={field} />
          );
        })}
      </dl>
    </section>
  );
}

export function YamlFrontMatterPanel({
  data,
  className,
  template: templateOverride,
}: YamlFrontMatterPanelProps) {
  if (!data || Object.keys(data).length === 0) {
    return null;
  }

  const template = templateOverride ?? resolveFrontMatterTemplate(data);

  if (template) {
    return (
      <TemplateDrivenFrontMatterPanel
        data={data}
        template={template}
        className={className}
      />
    );
  }

  return <GenericFrontMatterPanel data={data} className={className} />;
}

export {
  TEST_RUN_FRONT_MATTER_TEMPLATE,
  REQUIREMENT_FRONT_MATTER_TEMPLATE,
  YAML_FRONT_MATTER_TEMPLATES,
  resolveFrontMatterTemplate,
} from '../../utils/yaml-front-matter-templates';

export type {
  YamlFrontMatterFieldTemplate,
  YamlFrontMatterPanelTemplate,
  YamlFrontMatterComponentType,
  YamlFrontMatterColor,
  TailwindPaletteColor,
  YamlFrontMatterSemanticColor,
} from '../../utils/yaml-front-matter-template.types';

export { DEFAULT_UNKNOWN_FIELD_TEMPLATE } from '../../utils/yaml-front-matter-template.types';

export {
  TAILWIND_PALETTE_COLORS,
  YAML_FRONT_MATTER_SEMANTIC_COLORS,
} from '../../utils/yaml-front-matter-color.tokens';

YamlFrontMatterPanel.displayName = 'YamlFrontMatterPanel';
