'use client';

import SchemaBuilderClient from './SchemaBuilderClient';
import { useBuilderLayoutProps } from '@/domains/builder/hooks/use-builder-layout-props';
import { useSchemaBuilderAccess } from '@/domains/auth/hooks/useSchemaBuilderAccess';
import { SuspenseFallbackSkeleton } from '@/gradian-ui/layout/components';

export default function SchemaBuilderPageClient() {
  const access = useSchemaBuilderAccess();

  useBuilderLayoutProps({
    title: 'Schema Builder',
    icon: 'Brackets',
    subtitle: access.canEdit
      ? 'Create and manage dynamic form schemas'
      : 'Browse form schemas (view only)',
  });

  if (!access.loaded) {
    return <SuspenseFallbackSkeleton />;
  }

  return (
    <SchemaBuilderClient
      canEdit={access.canEdit}
      canDeactivate={access.canDeactivate}
      readonly={!access.canEdit}
    />
  );
}
