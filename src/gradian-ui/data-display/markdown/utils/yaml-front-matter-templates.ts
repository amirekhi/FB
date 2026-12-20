import { isRequirementFrontMatter, isTestRunFrontMatter } from './parse-yaml-front-matter';
import type { YamlFrontMatterPanelTemplate } from './yaml-front-matter-template.types';

export const TEST_RUN_FRONT_MATTER_TEMPLATE: YamlFrontMatterPanelTemplate = {
  id: 'test-run',
  match: isTestRunFrontMatter,
  title: {
    primaryKey: 'featureLabel',
    fallbackKey: 'suiteSlug',
    secondaryKey: 'suiteSlug',
    secondaryFormat: 'suite-title',
  },
  subtitle: {
    key: 'testDate',
    format: 'date',
    icon: 'Calendar',
  },
  sections: [
    {
      id: 'header-badges',
      layout: 'inline',
      fields: [
        { key: 'featureCode', component: 'badge', color: 'outline', format: 'mono' },
        { key: 'testType', component: 'badge', color: 'secondary', format: 'test-type' },
        { key: 'runner', component: 'badge', color: 'muted', hideWhenEmpty: true },
      ],
    },
    {
      id: 'header-status',
      layout: 'inline',
      fields: [
        {
          key: 'overallStatus',
          component: 'badge',
          color: 'status',
          format: 'uppercase',
        },
      ],
    },
    {
      id: 'stats',
      layout: 'grid-4',
      fields: [
        {
          key: 'passed',
          label: 'Passed',
          component: 'indicator',
          icon: 'CheckCircle2',
          color: 'green',
        },
        {
          key: 'failed',
          label: 'Failed',
          component: 'indicator',
          icon: 'XCircle',
          color: 'red',
        },
        {
          key: 'skipped',
          label: 'Skipped',
          component: 'indicator',
          icon: 'MinusCircle',
          color: 'amber',
        },
        {
          key: 'durationMs',
          label: 'Duration',
          component: 'indicator',
          icon: 'Clock',
          color: 'slate',
          format: 'duration',
          precision: 4,
        },
      ],
    },
    {
      id: 'details',
      layout: 'rows',
      fields: [
        {
          key: 'runId',
          label: 'Run ID',
          component: 'text',
          icon: 'Hash',
          format: 'mono',
        },
        {
          key: 'sourceFile',
          label: 'Source',
          component: 'text',
          icon: 'FileCode2',
          format: 'mono',
        },
        {
          key: 'relativePath',
          label: 'Path',
          component: 'text',
          format: 'mono',
        },
        {
          key: 'renderUrl',
          label: 'Report',
          component: 'url',
          icon: 'ExternalLink',
          linkLabel: 'Open report',
        },
      ],
    },
  ],
  knownKeys: [
    'runId',
    'featureCode',
    'featureLabel',
    'testType',
    'testDate',
    'sourceFile',
    'suiteSlug',
    'runner',
    'overallStatus',
    'passed',
    'failed',
    'skipped',
    'durationMs',
    'renderUrl',
    'relativePath',
  ],
};

export const REQUIREMENT_FRONT_MATTER_TEMPLATE: YamlFrontMatterPanelTemplate = {
  id: 'requirement-statement',
  match: isRequirementFrontMatter,
  title: {
    primaryKey: 'title',
    fallbackKey: 'ursId',
    secondaryKey: 'docId',
    secondaryFormat: 'mono',
  },
  subtitle: {
    key: 'requirementType',
    format: 'scalar',
    icon: 'FileText',
  },
  sections: [
    {
      id: 'header-badges',
      layout: 'inline',
      fields: [
        { key: 'ursId', component: 'badge', color: 'secondary', format: 'mono', hideWhenEmpty: true },
        { key: 'requirementType', component: 'badge', color: 'outline', format: 'scalar' },
        { key: 'priority', component: 'badge', color: 'secondary', hideWhenEmpty: true },
        { key: 'category', component: 'badge', color: 'muted', format: 'scalar', hideWhenEmpty: true },
        { key: 'fsId', component: 'badge', color: 'secondary', format: 'mono', hideWhenEmpty: true },
      ],
    },
    {
      id: 'header-status',
      layout: 'inline',
      fields: [
        {
          key: 'status',
          component: 'badge',
          color: 'status',
          format: 'uppercase',
          hideWhenEmpty: true,
        },
      ],
    },
    {
      id: 'details',
      layout: 'rows',
      fields: [
        {
          key: 'statement',
          label: 'Requirement statement',
          component: 'text',
          icon: 'ScrollText',
        },
        {
          key: 'scope',
          label: 'Scope',
          component: 'text',
          hideWhenEmpty: true,
        },
        {
          key: 'relatedFeatures',
          label: 'Licensed features',
          component: 'text',
          hideWhenEmpty: true,
        },
        {
          key: 'cfrRefs',
          label: 'Regulatory clauses',
          component: 'text',
          hideWhenEmpty: true,
        },
        {
          key: 'docId',
          label: 'Document ID',
          component: 'text',
          format: 'mono',
          hideWhenEmpty: true,
        },
      ],
    },
  ],
  knownKeys: [
    'requirementType',
    'ursId',
    'docId',
    'title',
    'statement',
    'priority',
    'category',
    'fsId',
    'status',
    'scope',
    'relatedFeatures',
    'cfrRefs',
  ],
};

export const YAML_FRONT_MATTER_TEMPLATES: YamlFrontMatterPanelTemplate[] = [
  TEST_RUN_FRONT_MATTER_TEMPLATE,
  REQUIREMENT_FRONT_MATTER_TEMPLATE,
];

export function resolveFrontMatterTemplate(
  data: Record<string, unknown>,
): YamlFrontMatterPanelTemplate | null {
  return YAML_FRONT_MATTER_TEMPLATES.find((template) => template.match(data)) ?? null;
}
