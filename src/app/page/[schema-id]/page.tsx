'use client';

import dynamic from 'next/dynamic';
import { use, useEffect, useState } from 'react';
import type { FormSchema } from '@/gradian-ui/schema-manager/types/form-schema';
import { Skeleton } from '@/components/ui/skeleton';

const DynamicPageRenderer = dynamic(
  () =>
    import('@/gradian-ui/data-display/components/DynamicPageRenderer').then(
      (mod) => ({ default: mod.DynamicPageRenderer }),
    ),
  {
    ssr: false,
    loading: () => (
      <div className="space-y-3">
        <Skeleton className="h-8 w-64" />
        <Skeleton className="h-64 w-full" />
      </div>
    ),
  },
);

export default function EntityListPage({
  params,
}: {
  params: Promise<{ 'schema-id': string }>;
}) {
  const { 'schema-id': schemaId } = use(params);
  const [schema, setSchema] = useState<FormSchema | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void fetch(`/api/schemas/${schemaId}`)
      .then((r) => r.json())
      .then((json) => {
        if (!json?.success) throw new Error(json?.message || 'Failed');
        setSchema(json.data as FormSchema);
      })
      .catch((e) => setError(e instanceof Error ? e.message : 'Failed to load'));
  }, [schemaId]);

  if (error) return <p className="text-destructive">{error}</p>;
  if (!schema) {
    return (
      <div className="space-y-3">
        <Skeleton className="h-8 w-64" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  const entityName =
    (typeof (schema as any).singular_name === 'string' &&
      (schema as any).singular_name) ||
    (typeof schema.name === 'string' ? schema.name : schema.name?.en) ||
    schemaId;

  return <DynamicPageRenderer schema={schema} entityName={String(entityName)} />;
}
