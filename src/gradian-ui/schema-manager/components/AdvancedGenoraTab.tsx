'use client';

import { useMemo } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { CodeViewer } from '@/gradian-ui/shared/components/CodeViewer';
import type { FormSchema } from '../types/form-schema';
import { exportSchemaToGenora } from '../utils/genora';

interface AdvancedGenoraTabProps {
  schema: FormSchema;
}

/**
 * Read-only Genora form-schema export for AI agents (token-light DSL).
 */
export function AdvancedGenoraTab({ schema }: AdvancedGenoraTabProps) {
  const genoraText = useMemo(() => exportSchemaToGenora(schema), [schema]);

  return (
    <Card>
      <CardHeader>
        <CardTitle>Genora</CardTitle>
        <p className="text-sm text-muted-foreground mt-1">
          Token-light schema format for AI agents. Use in markdown as{' '}
          <code className="text-xs">```genora-form</code>. Read-only in v1 — edit via JSON or the
          visual tabs.
        </p>
      </CardHeader>
      <CardContent>
        <CodeViewer code={genoraText} programmingLanguage="yaml" title="Genora form schema" />
      </CardContent>
    </Card>
  );
}
