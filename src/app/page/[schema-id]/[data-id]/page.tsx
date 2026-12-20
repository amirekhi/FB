'use client';

import dynamic from 'next/dynamic';
import { use, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import type { FormSchema } from '@/gradian-ui/schema-manager/types/form-schema';
import { Skeleton } from '@/components/ui/skeleton';

const DynamicDetailPageRenderer = dynamic(
  () =>
    import(
      '@/gradian-ui/data-display/components/DynamicDetailPageRenderer'
    ).then((mod) => ({ default: mod.DynamicDetailPageRenderer })),
  {
    ssr: false,
    loading: () => (
      <div className="space-y-3">
        <Skeleton className="h-8 w-64" />
        <Skeleton className="h-96 w-full" />
      </div>
    ),
  },
);

export default function EntityDetailPage({
  params,
}: {
  params: Promise<{ 'schema-id': string; 'data-id': string }>;
}) {
  const { 'schema-id': schemaId, 'data-id': dataId } = use(params);
  const router = useRouter();
  const [schema, setSchema] = useState<FormSchema | null>(null);
  const [data, setData] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const [schemaRes, dataRes] = await Promise.all([
          fetch(`/api/schemas/${schemaId}`).then((r) => r.json()),
          fetch(`/api/data/${schemaId}/${dataId}`).then((r) => r.json()),
        ]);
        if (cancelled) return;
        if (!schemaRes?.success) throw new Error(schemaRes?.message || 'Schema failed');
        if (!dataRes?.success) throw new Error(dataRes?.message || 'Data failed');
        setSchema(schemaRes.data as FormSchema);
        setData(dataRes.data);
      } catch (e) {
        if (!cancelled) {
          setError(e instanceof Error ? e.message : 'Failed to load');
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, [schemaId, dataId]);

  if (error) return <p className="text-destructive">{error}</p>;
  if (loading || !schema) {
    return (
      <div className="space-y-3">
        <Skeleton className="h-8 w-64" />
        <Skeleton className="h-96 w-full" />
      </div>
    );
  }

  return (
    <DynamicDetailPageRenderer
      schema={schema}
      data={data}
      isLoading={loading}
      error={error}
      onBack={() => router.push(`/page/${schemaId}`)}
      backUrl={`/page/${schemaId}`}
    />
  );
}
