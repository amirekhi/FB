import type { Metadata } from 'next';
import { builderBrowserTabTitle } from '@/domains/builder/utils/builder-layout-title.util';
import SchemaBuilderPageClient from './SchemaBuilderPageClient';

export const metadata: Metadata = {
  title: builderBrowserTabTitle('Schema Builder'),
};

export default function SchemaBuilderPage() {
  return <SchemaBuilderPageClient />;
}
