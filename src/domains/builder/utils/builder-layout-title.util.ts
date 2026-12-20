import { complianceTitleForPath } from '@/gradian-ui/compliance/utils/compliance-layout-title';
import { gradianBrowserTabTitle } from '@/gradian-ui/layout/utils/browser-tab-title.util';

const BUILDER_ROUTE_TITLES: Record<string, string> = {
  '/builder': 'Builder Hub',
  '/builder/schemas': 'Schema Builder',
  '/builder/navigation': 'Navigation',
  '/builder/pages': 'Page Builder',
  '/builder/websockets': 'WebSocket Builder',
  '/builder/email-templates': 'Email Templates',
  '/builder/business-rules': 'Business Rules',
  '/builder/data-models': 'Data Models',
  '/builder/graph-designer': 'Graph Designer',
  '/builder/opc-designer': 'OPC Designer',
  '/builder/template-designer': 'Template Designer',
  '/builder/whiteboard-designer': 'Whiteboard Designer',
  '/builder/flow': 'Process Flow',
  '/builder/flow/sandbox': 'Flow Sandbox',
  '/builder/nexx-flow': 'Nexx Flow',
  '/builder/nexx-flow/sandbox': 'Nexx Flow Sandbox',
  '/builder/integration-workflow': 'Integration Workflow',
  '/builder/langgraph': 'LangGraph Platform',
  '/builder/langgraph/playground': 'LangGraph Playground',
  '/builder/online-users': 'Online Users',
  '/builder/hub': 'Gradian Hub',
  '/builder/test-management': 'Test Management',
  '/builder/versions': 'App Versions',
  '/builder/compliance': '21 CFR Part 11',
  '/builder/compliance/browse': 'Document browser',
  '/builder/compliance/traceability': 'Traceability matrix',
  '/builder/compliance/evidence': 'Evidence repository',
  '/builder/compliance/docs': 'Document registry',
  '/builder/compliance/doc': 'Documents',
  '/builder/compliance/business-schemas': 'Business schemas',
  '/builder/compliance/rtm': 'Requirements traceability',
};

const BUILDER_PREFIX_TITLES: Array<{ prefix: string; title: string }> = [
  { prefix: '/builder/schemas/', title: 'Schema Builder' },
  { prefix: '/builder/pages/', title: 'Page Editor' },
  { prefix: '/builder/data-models/', title: 'Data Model' },
  { prefix: '/builder/integration-workflow/', title: 'Integration Workflow' },
  { prefix: '/builder/dynamic-query-builder/', title: 'Dynamic Query Builder' },
  { prefix: '/builder/compliance/business-schemas/', title: 'Business schema' },
  { prefix: '/builder/compliance/doc/', title: 'Document' },
];

export function resolveBuilderRouteTitle(pathname: string | null | undefined): string {
  if (!pathname?.startsWith('/builder')) return '';

  const normalized = pathname.replace(/\/$/, '') || '/builder';
  if (BUILDER_ROUTE_TITLES[normalized]) {
    return BUILDER_ROUTE_TITLES[normalized];
  }

  for (const { prefix, title } of BUILDER_PREFIX_TITLES) {
    if (normalized.startsWith(prefix)) return title;
  }

  if (normalized.startsWith('/builder/compliance')) {
    return complianceTitleForPath(normalized);
  }

  return 'Builder Hub';
}

export function builderBrowserTabTitle(pageTitle: string): string {
  return gradianBrowserTabTitle(pageTitle);
}
