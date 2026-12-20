'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { SchemaFormWrapper } from '@/gradian-ui/form-builder/components/FormLifecycleManager';
import { useSchemaById } from '@/gradian-ui/schema-manager/hooks/use-schema-by-id';
import type { FormData, FormSchema } from '@/gradian-ui/schema-manager/types/form-schema';
import {
  fromValuesText,
  importSchemaFromGenora,
  parseGenoraFormFenceMeta,
  splitGenoraFormBody,
  toValuesText,
} from '@/gradian-ui/schema-manager/utils/genora';
import { apiRequest } from '@/gradian-ui/shared/utils/api';
import { CodeViewer } from '@/gradian-ui/shared/components/CodeViewer';
import { getDetailEndpoint, getListBaseEndpoint } from '@/gradian-ui/shared/utils/external-base-url';

export interface MarkdownGenoraFormEmbedProps {
  /** Fence body (schema DSL and/or values). */
  source: string;
  /** Raw fence meta string after language, e.g. `schemaId=x instanceId=y`. */
  fenceMeta?: string;
  /** Collect values locally (no API persist). Used by chat follow-ups. */
  collectOnly?: boolean;
  onCollect?: (values: FormData) => void | Promise<void>;
  hideValuesPreview?: boolean;
  disabled?: boolean;
}

function looksLikeSchemaDsl(text: string): boolean {
  return /^\s*schema\s+[a-zA-Z0-9_-]+/m.test(text);
}

/**
 * Renders a ```genora-form fence as an inline SchemaFormWrapper.
 *
 * Mode A: meta has schemaId → load live schema; body is optional values.
 * Mode B: no schemaId → parse full Genora DSL from body.
 */
export function MarkdownGenoraFormEmbed({
  source,
  fenceMeta,
  collectOnly = false,
  onCollect,
  hideValuesPreview = false,
  disabled = false,
}: MarkdownGenoraFormEmbedProps) {
  const meta = useMemo(() => parseGenoraFormFenceMeta(fenceMeta), [fenceMeta]);
  const body = source.replace(/\n$/, '').trim();

  const inline = useMemo(() => splitGenoraFormBody(body), [body]);

  const dslSchema = useMemo(() => {
    if (meta.schemaId || !looksLikeSchemaDsl(inline.dsl)) return null;
    const parsed = importSchemaFromGenora(inline.dsl);
    return parsed.ok ? parsed.data ?? null : null;
  }, [meta.schemaId, inline.dsl]);

  const dslParseError = useMemo(() => {
    if (meta.schemaId || !inline.dsl || !looksLikeSchemaDsl(inline.dsl)) return null;
    const parsed = importSchemaFromGenora(inline.dsl);
    return parsed.ok ? null : parsed.error ?? 'Invalid genora-form schema';
  }, [meta.schemaId, inline.dsl]);

  const {
    schema: liveSchema,
    isLoading: schemaLoading,
    error: schemaError,
  } = useSchemaById(meta.schemaId, { enabled: Boolean(meta.schemaId) });

  const resolvedSchema: FormSchema | null = meta.schemaId ? liveSchema : dslSchema;

  const bodyValues = useMemo(() => {
    if (!body) return {} as FormData;

    // Mode B: allow `schema ...` DSL + `values ...` in one fence.
    if (!meta.schemaId && looksLikeSchemaDsl(inline.dsl)) {
      if (!inline.valuesText) return {} as FormData;
      const parsed = fromValuesText(inline.valuesText, resolvedSchema?.id);
      if (!parsed.ok || !parsed.data) return {} as FormData;
      return parsed.data.values as FormData;
    }

    // Mode A, or values-only Mode B fences.
    const parsed = fromValuesText(body, meta.schemaId || resolvedSchema?.id);
    if (!parsed.ok || !parsed.data) return {} as FormData;
    return parsed.data.values as FormData;
  }, [body, meta.schemaId, resolvedSchema?.id, inline.dsl, inline.valuesText]);

  const [entityValues, setEntityValues] = useState<FormData | null>(null);
  const [entityLoading, setEntityLoading] = useState(false);
  const [entityError, setEntityError] = useState<string | null>(null);
  const [instanceId, setInstanceId] = useState<string | undefined>(meta.instanceId);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);
  const [liveValues, setLiveValues] = useState<FormData>({});
  const [liveValuesFor, setLiveValuesFor] = useState('');

  const formIdentity = `${resolvedSchema?.id ?? 'pending'}:${instanceId ?? 'new'}:${body}`;

  useEffect(() => {
    setSaveError(null);
    setSaveMessage(null);
  }, [formIdentity]);

  const handleValuesChange = useCallback(
    (values: FormData) => {
      setLiveValues(values);
      setLiveValuesFor(formIdentity);
    },
    [formIdentity],
  );

  useEffect(() => {
    setInstanceId(meta.instanceId);
  }, [meta.instanceId]);

  useEffect(() => {
    let cancelled = false;
    async function loadEntity() {
      if (!resolvedSchema || !meta.instanceId) {
        setEntityValues(null);
        setEntityError(null);
        return;
      }
      setEntityLoading(true);
      setEntityError(null);
      try {
        const endpoint = getDetailEndpoint(resolvedSchema, meta.instanceId);
        const result = await apiRequest(endpoint, {
          method: 'GET',
          callerName: 'MarkdownGenoraFormEmbed.loadEntity',
        });
        if (cancelled) return;
        if (!result.success || !result.data) {
          setEntityError(result.error || 'Failed to load record');
          setEntityValues(null);
          return;
        }
        const data =
          result.data && typeof result.data === 'object' && 'data' in (result.data as object)
            ? ((result.data as { data?: FormData }).data ?? (result.data as FormData))
            : (result.data as FormData);
        setEntityValues(data);
      } catch (err) {
        if (!cancelled) {
          setEntityError(err instanceof Error ? err.message : 'Failed to load record');
          setEntityValues(null);
        }
      } finally {
        if (!cancelled) setEntityLoading(false);
      }
    }
    void loadEntity();
    return () => {
      cancelled = true;
    };
  }, [resolvedSchema, meta.instanceId]);

  const initialValues = useMemo(() => {
    return {
      ...(entityValues ?? {}),
      ...bodyValues,
    } as FormData;
  }, [entityValues, bodyValues]);

  // Persist only when bound to a live schema id (Mode A). Mode B DSL is ephemeral.
  const canPersist = Boolean(meta.schemaId && liveSchema);

  const handleSubmit = useCallback(
    async (
      formData: FormData,
      _options?: { isIncomplete?: boolean },
    ): Promise<void | { id?: string; data?: { id?: string } }> => {
      if (!resolvedSchema) return;
      setSaveError(null);
      setSaveMessage(null);
      setLiveValues(formData);
      setLiveValuesFor(formIdentity);

      if (collectOnly) {
        await onCollect?.(formData);
        return;
      }

      if (!canPersist) {
        setSaveMessage('Form filled (ephemeral schema — not saved to API).');
        return;
      }

      try {
        if (instanceId) {
          const endpoint = getDetailEndpoint(resolvedSchema, instanceId);
          const result = await apiRequest(endpoint, {
            method: 'PUT',
            body: formData,
            callerName: 'MarkdownGenoraFormEmbed.update',
          });
          if (!result.success) {
            setSaveError(result.error || 'Update failed');
            return;
          }
          setSaveMessage('Updated successfully.');
          return { id: instanceId, data: { id: instanceId } };
        }

        const endpoint = getListBaseEndpoint(resolvedSchema);
        const result = await apiRequest(endpoint, {
          method: 'POST',
          body: formData,
          callerName: 'MarkdownGenoraFormEmbed.create',
        });
        if (!result.success) {
          setSaveError(result.error || 'Create failed');
          return;
        }
        const created =
          result.data && typeof result.data === 'object'
            ? ((result.data as { id?: string; data?: { id?: string } }).id ??
              (result.data as { data?: { id?: string } }).data?.id)
            : undefined;
        if (created) setInstanceId(String(created));
        setSaveMessage(created ? `Created (${created}).` : 'Created successfully.');
        return created
          ? { id: String(created), data: { id: String(created) } }
          : undefined;
      } catch (err) {
        setSaveError(err instanceof Error ? err.message : 'Save failed');
      }
    },
    [resolvedSchema, canPersist, instanceId, formIdentity, collectOnly, onCollect],
  );

  const agentValuesText = useMemo(() => {
    const schemaId = resolvedSchema?.id || meta.schemaId || 'unknown';
    const vals =
      liveValuesFor === formIdentity && Object.keys(liveValues).length > 0
        ? liveValues
        : initialValues;
    return toValuesText(schemaId, vals as Record<string, unknown>, instanceId);
  }, [resolvedSchema?.id, meta.schemaId, liveValuesFor, formIdentity, liveValues, initialValues, instanceId]);

  if (meta.schemaId && schemaLoading) {
    return (
      <div className="not-prose font-sans my-4 flex items-center gap-2 text-sm text-muted-foreground">
        <Loader2 className="h-4 w-4 animate-spin" />
        Loading form schema…
      </div>
    );
  }

  if (meta.schemaId && (schemaError || !liveSchema)) {
    return (
      <div className="not-prose font-sans my-4 rounded-lg border border-destructive/40 bg-destructive/5 p-3 text-sm text-destructive">
        {schemaError instanceof Error
          ? schemaError.message
          : `Schema not found: ${meta.schemaId}`}
      </div>
    );
  }

  if (!meta.schemaId && dslParseError) {
    return (
      <div className="not-prose font-sans my-4 space-y-2">
        <div className="rounded-lg border border-destructive/40 bg-destructive/5 p-3 text-sm text-destructive">
          {dslParseError}
        </div>
        <CodeViewer code={inline.dsl} programmingLanguage="yaml" title="genora-form" />
      </div>
    );
  }

  if (!resolvedSchema) {
    return (
      <div className="not-prose font-sans my-4 rounded-lg border border-amber-500/40 bg-amber-500/5 p-3 text-sm text-amber-800 dark:text-amber-200">
        Provide <code className="font-mono">schemaId=…</code> in the fence meta, or a full{' '}
        <code className="font-mono">schema …</code> Genora DSL body.
      </div>
    );
  }

  if (entityLoading) {
    return (
      <div className="not-prose font-sans my-4 flex items-center gap-2 text-sm text-muted-foreground">
        <Loader2 className="h-4 w-4 animate-spin" />
        Loading record…
      </div>
    );
  }

  return (
    <div
      className="not-prose font-sans my-4 w-full min-w-0 max-w-full overflow-hidden rounded-[1.75rem] border border-slate-300/90 bg-white/90 p-3 shadow-[0_1px_2px_rgba(15,23,42,0.05),0_10px_28px_-14px_rgba(15,23,42,0.12)] dark:border-white/[0.08] dark:bg-[#14101c] dark:shadow-none sm:p-4"
      data-gradian-genora-form-embed
    >
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="text-sm font-medium text-slate-800 dark:text-slate-100">
          {resolvedSchema.singular_name || resolvedSchema.id}
          {instanceId ? (
            <span className="ms-2 font-mono text-xs text-muted-foreground">{instanceId}</span>
          ) : (
            <span className="ms-2 text-xs text-muted-foreground">New record</span>
          )}
        </div>
        {!canPersist && !collectOnly && (
          <span className="text-xs text-amber-700 dark:text-amber-300">
            Ephemeral schema (DSL-only)
          </span>
        )}
      </div>

      {entityError && (
        <p className="mb-2 text-sm text-destructive">{entityError}</p>
      )}
      {saveError && <p className="mb-2 text-sm text-destructive">{saveError}</p>}
      {saveMessage && <p className="mb-2 text-sm text-emerald-700 dark:text-emerald-300">{saveMessage}</p>}

      <SchemaFormWrapper
        key={formIdentity}
        schema={resolvedSchema}
        initialValues={initialValues}
        onSubmit={handleSubmit}
        onValuesChange={handleValuesChange}
        validationMode="onSubmit"
        hideCollapseExpandButtons
        forceExpandedSections
        hideActions={disabled}
      />

      {!hideValuesPreview && !collectOnly ? (
        <div className="mt-3 space-y-2 no-print">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-medium text-muted-foreground">Agent values (field → value)</p>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-7 text-xs"
              onClick={() => {
                void navigator.clipboard?.writeText(agentValuesText);
              }}
            >
              Copy values
            </Button>
          </div>
          <CodeViewer
            code={agentValuesText}
            programmingLanguage="yaml"
            title="values"
            initialLineNumbers={6}
            scrollable={false}
          />
        </div>
      ) : null}
    </div>
  );
}
