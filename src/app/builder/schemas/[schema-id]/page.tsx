'use client';

import { use, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { SchemaBuilderEditor } from '@/gradian-ui/schema-manager';
import type { FormSchema } from '@/gradian-ui/schema-manager/types/form-schema';
import { apiRequest } from '@/gradian-ui/shared/utils/api';

export default function SchemaEditorPage({
  params,
}: {
  params: Promise<{ 'schema-id': string }>;
}) {
  const { 'schema-id': schemaId } = use(params);
  const router = useRouter();

  const fetchSchema = useCallback(async (id: string): Promise<FormSchema> => {
    const res = await apiRequest<FormSchema>(`/api/schemas/${id}`);
    if (!res.success || !res.data) {
      throw new Error(res.message || 'Failed to load schema');
    }
    return res.data as FormSchema;
  }, []);

  const saveSchema = useCallback(async (id: string, schema: FormSchema) => {
    const res = await apiRequest(`/api/schemas/${id}`, {
      method: 'PUT',
      body: schema,
    });
    if (!res.success) {
      throw new Error(res.message || 'Failed to save schema');
    }
  }, []);

  return (
    <SchemaBuilderEditor
      schemaId={schemaId}
      fetchSchema={fetchSchema}
      saveSchema={saveSchema}
      onBack={() => router.push('/builder/schemas')}
      onViewSchemaList={() => router.push('/builder/schemas')}
      canFullEdit
    />
  );
}
