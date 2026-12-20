'use client';

import dynamic from 'next/dynamic';
import { SuspenseFallbackSkeleton } from '@/gradian-ui/layout/components';

const SchemaManagerWrapper = dynamic(
  () => import('@/gradian-ui/schema-manager/components').then(mod => ({ default: mod.SchemaManagerWrapper })),
  { 
    ssr: false,
    loading: () => <SuspenseFallbackSkeleton />,
  }
);

type SchemaBuilderClientProps = {
  canEdit?: boolean;
  canDeactivate?: boolean;
  readonly?: boolean;
};

export default function SchemaBuilderClient({
  canEdit = false,
  canDeactivate = false,
  readonly = true,
}: SchemaBuilderClientProps) {
  return (
    <SchemaManagerWrapper
      canEdit={canEdit}
      canDeactivate={canDeactivate}
      readonly={readonly}
    />
  );
}

