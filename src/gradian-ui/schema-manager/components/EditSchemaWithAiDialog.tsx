'use client';

import { useCallback, useEffect, useState } from 'react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/gradian-ui/form-builder/form-elements/components/Textarea';
import { CopyContent } from '@/gradian-ui/form-builder/form-elements/components/CopyContent';
import { CodeViewer } from '@/gradian-ui/shared/components/CodeViewer';
import { toast } from '@/components/ui/sonner';
import type { FormSchema } from '../types/form-schema';
import { useEditSchemaWithAi } from '../hooks/useEditSchemaWithAi';
import { Loader2, Sparkles, Square } from 'lucide-react';

export interface EditSchemaWithAiDialogProps {
  isOpen: boolean;
  onClose: () => void;
  schema: FormSchema;
  onApply: (updates: FormSchema) => void;
}

export function EditSchemaWithAiDialog({
  isOpen,
  onClose,
  schema,
  onApply,
}: EditSchemaWithAiDialogProps) {
  const [changeInstructions, setChangeInstructions] = useState('');
  const {
    responseText,
    isLoading,
    error,
    generate,
    stopGeneration,
    clearResponse,
    clearError,
    parseResponseForSchema,
  } = useEditSchemaWithAi();

  useEffect(() => {
    if (isOpen) {
      setChangeInstructions('');
      clearResponse();
      clearError();
    }
  }, [isOpen, schema.id, clearResponse, clearError]);

  const handleGenerate = useCallback(() => {
    void generate(schema, changeInstructions);
  }, [schema, changeInstructions, generate]);

  const handleApply = useCallback(() => {
    const result = parseResponseForSchema(schema);
    if (!result.ok) {
      toast.error('Invalid schema JSON', { description: result.error });
      return;
    }
    onApply(result.data);
    toast.success('Schema JSON applied to form');
    onClose();
  }, [schema, onApply, onClose, parseResponseForSchema]);

  const handleCancel = () => {
    stopGeneration();
    onClose();
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && handleCancel()}>
      <DialogContent
        elevated
        elevatedStack={4}
        className="w-[80vw] max-w-2xl sm:max-w-3xl bg-slate-200 dark:bg-slate-800 p-2 overflow-hidden max-h-[90vh] flex flex-col"
      >
        <DialogHeader className="p-2 shrink-0">
          <DialogTitle className="flex items-center gap-2">
            <Sparkles className="h-5 w-5 text-violet-500" />
            Edit Schema With AI
          </DialogTitle>
          <DialogDescription>
            Describe what to change in wizards, sections, or fields. The App Builder system prompt
            and your current schema are sent automatically — only your instructions appear here.
            Other settings stay unchanged unless you explicitly ask to modify them.
          </DialogDescription>
        </DialogHeader>

        <div className="flex flex-col space-y-4 px-6 pb-6 overflow-y-auto flex-1 min-h-0">
          <div className="w-full">
            <Textarea
              config={{
                name: 'schema-edit-instructions',
                label: 'What should change?',
                placeholder:
                  'e.g. Add a required email field to the main section, add a wizard step for contact details, rename the Address section…',
              }}
              value={changeInstructions}
              onChange={(value) => {
                setChangeInstructions(value);
                clearResponse();
                clearError();
              }}
              rows={6}
              resize="none"
            />
          </div>

          <div className="w-full flex flex-col sm:flex-row gap-2">
            <Button
              type="button"
              onClick={handleGenerate}
              disabled={!changeInstructions.trim() || isLoading}
              className="w-full sm:flex-1"
            >
              {isLoading ? (
                <>
                  <Loader2 className="me-2 h-4 w-4 animate-spin" />
                  Generating…
                </>
              ) : (
                <>
                  <Sparkles className="me-2 h-4 w-4" />
                  Generate Updated Schema
                </>
              )}
            </Button>
            {isLoading && (
              <Button type="button" variant="outline" className="w-full sm:w-auto" onClick={stopGeneration}>
                <Square className="me-2 h-4 w-4" />
                Stop
              </Button>
            )}
          </div>

          {error && (
            <div className="w-full p-3 rounded-lg bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800">
              <p className="text-xs text-red-600 dark:text-red-400">{error}</p>
            </div>
          )}

          {responseText && (
            <div className="w-full space-y-2">
              <div className="flex items-center justify-between gap-2">
                <label className="text-xs font-semibold text-violet-700 dark:text-violet-300 flex items-center gap-2">
                  <Sparkles className="h-3.5 w-3.5 text-violet-500" />
                  Updated Schema JSON
                </label>
                <CopyContent content={responseText} />
              </div>
              <div className="rounded-xl border border-violet-100/70 dark:border-violet-500/40 bg-white dark:bg-slate-900 p-2 max-h-[320px] overflow-auto">
                <CodeViewer code={responseText} programmingLanguage="json" />
              </div>
            </div>
          )}
        </div>

        <DialogFooter className="shrink-0 border-t border-slate-200 dark:border-slate-700 p-2 mt-auto">
          <Button type="button" variant="outline" onClick={handleCancel} disabled={isLoading}>
            Cancel
          </Button>
          <Button type="button" onClick={handleApply} disabled={!responseText.trim() || isLoading}>
            Apply JSON to form
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
