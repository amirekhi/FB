'use client';

import { useState, useCallback } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Sparkles } from 'lucide-react';
import { CodeViewer } from '@/gradian-ui/shared/components/CodeViewer';
import type { FormSchema } from '../types/form-schema';
import { validateSchemaDocument } from '../utils/edit-schema-with-ai.util';
import { EditSchemaWithAiDialog } from './EditSchemaWithAiDialog';

interface AdvancedJsonTabProps {
  schema: FormSchema;
  onUpdate: (schema: FormSchema) => void;
  readonly?: boolean;
}

export function AdvancedJsonTab({ schema, onUpdate, readonly = false }: AdvancedJsonTabProps) {
  const [text, setText] = useState(() => JSON.stringify(schema, null, 2));
  const [parseError, setParseError] = useState<string | null>(null);
  const [validationErrors, setValidationErrors] = useState<Record<string, string>>({});
  const [isAiDialogOpen, setIsAiDialogOpen] = useState(false);

  const validateAndApply = useCallback(() => {
    let parsed: unknown;
    try {
      parsed = JSON.parse(text);
      setParseError(null);
    } catch (e) {
      setParseError(e instanceof Error ? e.message : 'Invalid JSON');
      return;
    }
    const result = validateSchemaDocument(parsed, schema.id);
    if (!result.ok) {
      setValidationErrors({ _root: result.error });
      return;
    }
    setValidationErrors({});
    onUpdate(result.data);
    setText(JSON.stringify(result.data, null, 2));
  }, [text, onUpdate, schema.id]);

  const handleAiApply = useCallback(
    (updated: FormSchema) => {
      onUpdate(updated);
      setText(JSON.stringify(updated, null, 2));
      setParseError(null);
      setValidationErrors({});
    },
    [onUpdate],
  );

  const runBlurValidation = useCallback(() => {
    try {
      const parsed = JSON.parse(text);
      const result = validateSchemaDocument(parsed, schema.id);
      if (!result.ok) {
        setValidationErrors({ _root: result.error });
      } else {
        setValidationErrors({});
      }
      setParseError(null);
    } catch (err) {
      setParseError(err instanceof Error ? err.message : 'Invalid JSON');
    }
  }, [text, schema.id]);

  return (
    <>
      <Card dir="ltr" className="text-left">
        <CardHeader>
          <div className="flex items-start justify-between gap-3 flex-wrap">
            <div>
              <CardTitle>Advanced (JSON)</CardTitle>
              <p className="text-sm text-muted-foreground mt-1">
                Edit the full schema document. Validate before applying to the form.
              </p>
            </div>
            {!readonly && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setIsAiDialogOpen(true)}
              >
                <Sparkles className="h-4 w-4 me-2" />
                Edit Schema With AI
              </Button>
            )}
          </div>
        </CardHeader>
        <CardContent className="space-y-3">
          <textarea
            dir="ltr"
            className="w-full min-h-[320px] font-mono text-xs rounded-md border p-3 bg-muted/30 text-left"
            value={text}
            onChange={(e) => setText(e.target.value)}
            onBlur={runBlurValidation}
            readOnly={readonly}
            spellCheck={false}
          />
          {parseError && <p className="text-sm text-destructive">{parseError}</p>}
          {Object.keys(validationErrors).length > 0 && (
            <ul className="text-sm text-destructive list-disc ps-5">
              {Object.entries(validationErrors).map(([k, v]) => (
                <li key={k}>
                  {k === '_root' ? v : `${k}: ${v}`}
                </li>
              ))}
            </ul>
          )}
          {!readonly && (
            <Button type="button" variant="outline" size="sm" onClick={validateAndApply}>
              Apply JSON to form
            </Button>
          )}
          <div dir="ltr" className="text-left">
            <CodeViewer code={JSON.stringify(schema, null, 2)} programmingLanguage="json" />
          </div>
        </CardContent>
      </Card>

      <EditSchemaWithAiDialog
        isOpen={isAiDialogOpen}
        onClose={() => setIsAiDialogOpen(false)}
        schema={schema}
        onApply={handleAiApply}
      />
    </>
  );
}
