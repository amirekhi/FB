'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { Download, ExternalLink, FlaskConical, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Modal } from '@/gradian-ui/data-display/components/Modal';
import { SchemaFormWrapper, useFormContext } from '@/gradian-ui/form-builder/components/FormLifecycleManager';
import type { FormData, FormSchema } from '@/gradian-ui/schema-manager/types/form-schema';
import { apiRequest } from '@/gradian-ui/shared/utils/api';
import { getSchemaWithClientCache } from '@/gradian-ui/schema-manager/utils/client-schema-cache';
import type { BusinessRule } from '../types';
import { extractFieldsFromRule } from '../utils/rule-field-extractor';
import { TextInput } from '@/gradian-ui/form-builder/form-elements/components/TextInput';

interface ValidationGraphToolbarProps {
  disabled?: boolean;
  schemaId?: string | null;
  instanceId: string;
  onInstanceIdChange: (value: string) => void;
  onFetchInstance: () => void;
  onOpenForm: () => void;
  isFetching?: boolean;
  fetchError?: string | null;
  onSimulationGraph: (getValues: () => FormData) => void;
  liveValidationEnabled?: boolean;
  onLiveValidationGraph?: (formValues: FormData) => void;
}

function ValidationGraphToolbar({
  disabled,
  schemaId,
  instanceId,
  onInstanceIdChange,
  onFetchInstance,
  onOpenForm,
  isFetching = false,
  fetchError,
  onSimulationGraph,
  liveValidationEnabled = false,
  onLiveValidationGraph,
}: ValidationGraphToolbarProps) {
  const { actions, state } = useFormContext();
  const lastSnapshotRef = useRef<string | null>(null);
  const getValues = actions.getValues;

  useEffect(() => {
    if (!liveValidationEnabled || !onLiveValidationGraph) return;
    // Use getValues so deferred fields (e.g. checklist/list commitOnBlur) are included
    // in live simulation just like the explicit "Simulate" action path.
    const values = getValues ? getValues() : state.values || {};
    const snapshot = JSON.stringify(values);
    if (lastSnapshotRef.current === null) {
      // Avoid mount-time state churn during HMR/router boot; start from first actual change.
      lastSnapshotRef.current = snapshot;
      return;
    }
    if (lastSnapshotRef.current === snapshot) return;
    lastSnapshotRef.current = snapshot;
    onLiveValidationGraph(values);
  }, [getValues, liveValidationEnabled, onLiveValidationGraph, state.values]);

  const canFetch = Boolean(schemaId && instanceId.trim());
  const canOpenForm = Boolean(schemaId && isValidUlid(instanceId));

  return (
    <div className="sticky top-0 z-20 mb-4 border-b border-slate-200 bg-white/95 pb-3 backdrop-blur dark:border-slate-700 dark:bg-slate-900/95">
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 flex-1 items-start gap-2 my-0.5">
          <div className="w-full max-w-[420px]">
            <TextInput
              config={{ name: 'simulate-instance-id', label: '' }}
              value={instanceId}
              onChange={(next) => onInstanceIdChange(String(next || ''))}
              placeholder="Paste Instance ID (e.g. 01KBSW35VJHAB75VRTGXMRHK7Y)"
              disabled={disabled || isFetching}
            />
          </div>
          <Button
            type="button"
            variant="square"
            size="icon"
            disabled={disabled || isFetching || !canFetch}
            onClick={onFetchInstance}
            aria-label="Fetch instance by ULID"
            title="Fetch instance"
          >
            {isFetching ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
          </Button>
          <Button
            type="button"
            variant="square"
            size="icon"
            disabled={disabled || !canOpenForm}
            onClick={onOpenForm}
            aria-label="Open form page in new tab"
            title="Open form"
          >
            <ExternalLink className="h-4 w-4" />
          </Button>
        </div>

        <Button
          type="button"
          disabled={disabled}
          onClick={() => {
            const getValuesFn = () => (actions.getValues ? actions.getValues() : {});
            onSimulationGraph(getValuesFn);
          }}
          className="gap-2"
        >
          <FlaskConical className="h-4 w-4" />
          Simulate
        </Button>
      </div>
      {fetchError && (
        <p className="mt-2 text-xs text-red-600 dark:text-red-400">{fetchError}</p>
      )}
    </div>
  );
}

interface BusinessRuleTestDataModalProps {
  isOpen: boolean;
  schemaId: string | null;
  rule: BusinessRule;
  onClose: () => void;
  onValidationGraph: (formValues: FormData) => void;
  liveValidationEnabled?: boolean;
  onLiveValidationGraph?: (formValues: FormData) => void;
}

function isValidUlid(value: string): boolean {
  return /^[0-9A-HJKMNP-TV-Z]{26}$/i.test(value.trim());
}

export function BusinessRuleTestDataModal({
  isOpen,
  schemaId,
  rule,
  onClose,
  onValidationGraph,
  liveValidationEnabled = false,
  onLiveValidationGraph,
}: BusinessRuleTestDataModalProps) {
  const [schema, setSchema] = useState<FormSchema | null>(null);
  const [isLoadingSchema, setIsLoadingSchema] = useState(false);
  const [schemaError, setSchemaError] = useState<string | null>(null);
  const [instanceId, setInstanceId] = useState('');
  const [isFetchingInstance, setIsFetchingInstance] = useState(false);
  const [fetchInstanceError, setFetchInstanceError] = useState<string | null>(null);
  const [simulationInitialValues, setSimulationInitialValues] = useState<FormData>({});
  const [formVersion, setFormVersion] = useState(0);

  useEffect(() => {
    let cancelled = false;

    const loadSchema = async () => {
      if (!isOpen || !schemaId) {
        setSchema(null);
        setSchemaError(null);
        return;
      }

      setIsLoadingSchema(true);
      setSchemaError(null);

      try {
        const cachedSchema = await getSchemaWithClientCache(schemaId);
        if (!cachedSchema) {
          throw new Error('Failed to load schema for simulation');
        }
        if (!cancelled) {
          setSchema(cachedSchema);
        }
      } catch (error) {
        if (!cancelled) {
          setSchema(null);
          setSchemaError(error instanceof Error ? error.message : 'Failed to load schema');
        }
      } finally {
        if (!cancelled) {
          setIsLoadingSchema(false);
        }
      }
    };

    void loadSchema();
    return () => {
      cancelled = true;
    };
  }, [isOpen, schemaId]);

  const handleFetchInstance = async () => {
    const trimmedInstanceId = instanceId.trim();
    if (!schemaId || !trimmedInstanceId || !schema) {
      setFetchInstanceError('Schema and instance id are required.');
      return;
    }

    setFetchInstanceError(null);
    setIsFetchingInstance(true);
    try {
      // First mount a pristine form (same as newly opened modal).
      setSimulationInitialValues({});
      setFormVersion((prev) => prev + 1);
      await new Promise((resolve) => setTimeout(resolve, 0));

      const response = await apiRequest<Record<string, any>>(
        `/api/data/${encodeURIComponent(schemaId)}/${encodeURIComponent(trimmedInstanceId)}`,
        { disableCache: true }
      );
      if (!response.success || !response.data || typeof response.data !== 'object') {
        throw new Error(response.error || 'Failed to fetch instance data');
      }

      const incoming = response.data as Record<string, any>;
      const nextValues: Record<string, any> = {};
      for (const field of schema.fields || []) {
        const component = String(field.component || '').toLowerCase();
        if (component === 'checklist' || component === 'list' || component === 'list-input') {
          nextValues[field.name] = [];
        } else {
          nextValues[field.name] = undefined;
        }
      }
      for (const [key, value] of Object.entries(incoming)) {
        if (key.startsWith('_')) continue;
        nextValues[key] = value;
      }

      setSimulationInitialValues(nextValues);
      setFormVersion((prev) => prev + 1);
      onLiveValidationGraph?.(nextValues as FormData);
    } catch (error) {
      setFetchInstanceError(error instanceof Error ? error.message : 'Failed to fetch instance data');
    } finally {
      setIsFetchingInstance(false);
    }
  };

  const handleOpenFormInNewTab = () => {
    const trimmedSchemaId = String(schemaId || '').trim();
    const trimmedInstanceId = instanceId.trim();
    if (!trimmedSchemaId || !isValidUlid(trimmedInstanceId)) return;
    const href = `/page/${encodeURIComponent(trimmedSchemaId)}/${encodeURIComponent(trimmedInstanceId)}`;
    window.open(href, '_blank', 'noopener,noreferrer');
  };

  const formKey = useMemo(() => `${schemaId || 'unknown'}-test-data-${formVersion}`, [schemaId, formVersion]);
  const highlightedFieldNames = useMemo(() => {
    if (!schema) return [];

    const referenced = new Set(extractFieldsFromRule(rule));
    if (referenced.size === 0) return [];

    const matched = new Set<string>();
    // Keep all referenced identifiers so dynamic system-section fields (e.g. `system-force`)
    // are still highlighted even when they are not part of schema.fields.
    referenced.forEach((identifier) => {
      const normalized = String(identifier || '').trim();
      if (normalized) {
        matched.add(normalized);
      }
    });

    for (const field of schema.fields || []) {
      if (referenced.has(field.id) || referenced.has(field.name)) {
        matched.add(field.id);
        matched.add(field.name);
      }
    }
    return Array.from(matched);
  }, [rule, schema]);

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Simulate"
      description={schemaId ? `Simulate rule against schema: ${schemaId}` : 'Schema is required'}
      size="xl"
      showCloseButton={false}
      enableMaximize
    >
      {isLoadingSchema ? (
        <div className="flex h-32 items-center justify-center text-muted-foreground">
          <Loader2 className="h-5 w-5 animate-spin" />
        </div>
      ) : schemaError ? (
        <div className="rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-800 dark:border-red-900 dark:bg-red-950 dark:text-red-200">
          {schemaError}
        </div>
      ) : schema ? (
        <SchemaFormWrapper
          key={formKey}
          schema={schema}
          onSubmit={async () => {}}
          onReset={() => {}}
          initialValues={simulationInitialValues}
          hideActions
          hideCollapseExpandButtons
          forceExpandedSections
          hideGoToTopButton
          disabled={false}
          skipWizardStepValidation
          highlightedFieldNames={highlightedFieldNames}
          formLeadingToolbar={
            <ValidationGraphToolbar
              schemaId={schemaId}
              instanceId={instanceId}
              onInstanceIdChange={setInstanceId}
              onFetchInstance={handleFetchInstance}
              onOpenForm={handleOpenFormInNewTab}
              isFetching={isFetchingInstance}
              fetchError={fetchInstanceError}
              onSimulationGraph={(getValues) => onValidationGraph(getValues())}
              liveValidationEnabled={liveValidationEnabled}
              onLiveValidationGraph={onLiveValidationGraph}
            />
          }
        />
      ) : null}
    </Modal>
  );
}

