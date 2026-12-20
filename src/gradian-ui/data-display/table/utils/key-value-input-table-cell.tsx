'use client';

import React, { useMemo, useState } from 'react';

import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion';
import { cn } from '@/lib/utils';
import { KeyValueInputButton } from '@/gradian-ui/form-builder/form-elements/components/KeyValueInputButton';
import { KeyValueInputDialog } from '@/gradian-ui/form-builder/form-elements/components/KeyValueInputDialog';
import { isKeyValueRepeatingField } from '@/gradian-ui/form-builder/form-elements/utils/key-value-field-config';
import { isKeyValueNotApplicableValue } from '@/gradian-ui/form-builder/form-elements/utils/key-value-not-applicable-utils';
import { normalizeChecklistInstances } from '@/gradian-ui/form-builder/form-elements/utils/list-input-checklist-utils';
import { buildContentTypeFieldUiMap } from '@/gradian-ui/form-builder/utils/content-type-rule-renderer';
import { useProcessFlowRecordEditAccess } from '@/gradian-ui/process-flow-admin/hooks/use-process-flow-record-edit-access';
import type { FormSchema } from '@/gradian-ui/schema-manager/types/form-schema';
import {
  getDefaultLanguage,
  resolveSchemaFieldLabel,
} from '@/gradian-ui/shared/utils/translation-utils';
import { useLanguageStore } from '@/stores/language.store';
import { useEffectiveAclIdentity } from '@/gradian-ui/shared/hooks/use-effective-acl-identity';
import { useSharedSchemaRecordMutationAccess } from '@/gradian-ui/shared/hooks/use-shared-schema-record-mutation-access';

import { resolveProcessFlowStepsContext } from '@/gradian-ui/data-display/utils/resolve-process-flow-steps-context.util';

import type { FormatFieldValueOptions } from './field-formatter-options';
import { KeyValueChecklistDisplay } from './key-value-checklist-display';
import { canEditKeyValuePopupForMainRecord } from './key-value-popup-main-record-acl.util';

export interface KeyValueInputTableCellProps {
  field: Record<string, unknown>;
  row: Record<string, unknown>;
  rawFieldValue: unknown;
  schema?: unknown;
  formatFieldValueOptions?: FormatFieldValueOptions;
  /** When true, dialog opens read-only. */
  viewMode?: boolean;
  onValueChange?: (value: unknown) => void;
  className?: string;
}

export function isKeyValueFieldDataEmpty(
  rawFieldValue: unknown,
  field: unknown,
): boolean {
  return isKeyValueDataEmpty(rawFieldValue, isKeyValueRepeatingField(field));
}

function isKeyValueDataEmpty(rawFieldValue: unknown, isRepeating: boolean): boolean {
  if (rawFieldValue == null) return true;
  if (isKeyValueNotApplicableValue(rawFieldValue)) return false;

  if (isRepeating) {
    return normalizeChecklistInstances(rawFieldValue).length === 0;
  }

  if (Array.isArray(rawFieldValue)) {
    return rawFieldValue.length === 0;
  }

  if (typeof rawFieldValue === 'object') {
    return Object.keys(rawFieldValue as object).length === 0;
  }

  return false;
}

function isSchemaFieldReadOnly(field: Record<string, unknown> | null | undefined): boolean {
  if (!field) return false;
  return field.readonly === true || field.disabled === true;
}

export function KeyValueInputTableCell({
  field,
  row,
  rawFieldValue,
  schema,
  formatFieldValueOptions,
  viewMode = false,
  onValueChange,
  className,
}: KeyValueInputTableCellProps) {
  const [open, setOpen] = useState(false);
  const language = useLanguageStore((s) => s.language) || getDefaultLanguage();
  const defaultLang = getDefaultLanguage();
  const { user, userId } = useEffectiveAclIdentity();
  const { bypassCreatorOwnership } = useSharedSchemaRecordMutationAccess();
  const formSchema = schema as FormSchema | undefined;
  const schemaForAcl = formSchema as
    | {
        id?: string;
        accessLevel?: 'viewer' | 'contributor' | 'admin' | null;
        permissions?: string[];
        visibleToAllUsers?: boolean;
        allowRowLevelSecurity?: boolean;
      }
    | undefined;

  const processFlowStepsContext = useMemo(
    () => resolveProcessFlowStepsContext(formSchema, row),
    [formSchema, row],
  );
  const flowEditCheckActive = open && Boolean(processFlowStepsContext);
  const processFlowAccess = useProcessFlowRecordEditAccess(
    formSchema,
    flowEditCheckActive ? processFlowStepsContext!.schemaId : null,
    flowEditCheckActive ? processFlowStepsContext!.instanceId : null,
    userId,
    { enabled: flowEditCheckActive },
  );

  const fieldSchemaReadOnly = isSchemaFieldReadOnly(field);
  const optionsForceView = formatFieldValueOptions?.keyValueViewMode === true;

  const contentTypeFieldReadOnly = useMemo(() => {
    if (!flowEditCheckActive || !formSchema) return false;
    const ctId = processFlowAccess.activeContentTypeId?.trim();
    if (!ctId) return false;
    const fieldName = String((field as { name?: unknown })?.name ?? '').trim();
    if (!fieldName) return false;
    const map = buildContentTypeFieldUiMap(formSchema, ctId);
    return map?.[fieldName]?.readonly === true;
  }, [
    flowEditCheckActive,
    formSchema,
    processFlowAccess.activeContentTypeId,
    field,
  ]);

  /**
   * Flow-bound rows: keep the popup view-only until the dialog opens and step
   * access resolves. Assignees can edit after open when the active step allows it;
   * content-type read-only on the field stays locked.
   */
  const processFlowLocksEdit =
    Boolean(processFlowStepsContext) &&
    (!flowEditCheckActive ||
      processFlowAccess.readOnly ||
      contentTypeFieldReadOnly);

  const aclCanEdit = canEditKeyValuePopupForMainRecord({
    schema: schemaForAcl,
    record: row,
    user,
    userId,
    bypassCreatorOwnership,
    forceView: viewMode || optionsForceView || fieldSchemaReadOnly,
  });

  const dialogViewMode = !aclCanEdit || processFlowLocksEdit;
  const title = resolveSchemaFieldLabel(field, language, defaultLang);

  const isRepeating = isKeyValueRepeatingField(field);
  const isEmpty = useMemo(
    () => isKeyValueDataEmpty(rawFieldValue, isRepeating),
    [isRepeating, rawFieldValue],
  );

  const notApplicableLabel = 'N.A';
  const hideEditor = formatFieldValueOptions?.hideKeyValueEditor === true;
  const keyValueCompact = formatFieldValueOptions?.keyValueCompact === true;
  const keyValueCompactShowLabel = formatFieldValueOptions?.keyValueCompactShowLabel === true;
  const keyValueInAccordion = formatFieldValueOptions?.keyValueInAccordion === true;

  const checklistGroupField =
    ((field?.validation as Record<string, unknown> | undefined)?.checklistGroupField as
      | string
      | undefined) ?? (field?.checklistGroupField as string | undefined);

  const showCompactButtonOnly =
    keyValueCompact &&
    !isEmpty &&
    !isKeyValueNotApplicableValue(rawFieldValue);

  if (isEmpty && formatFieldValueOptions?.hideEmptyKeyValue) {
    return null;
  }

  const displayContent = isKeyValueNotApplicableValue(rawFieldValue) ? (
    <span className="text-sm text-slate-500 dark:text-slate-400 py-0.5">{notApplicableLabel}</span>
  ) : isEmpty ? (
    <span className="text-slate-400 py-0.5">—</span>
  ) : (
    <KeyValueChecklistDisplay
      field={field}
      row={row}
      rawFieldValue={rawFieldValue}
      density={formatFieldValueOptions?.keyValueDensity ?? 'table'}
      checklistGroupField={checklistGroupField}
      isRepeating={isRepeating}
      schema={schema}
      formatFieldValueOptions={formatFieldValueOptions}
    />
  );

  const shouldWrapInAccordion =
    keyValueInAccordion &&
    !showCompactButtonOnly &&
    !isEmpty &&
    !isKeyValueNotApplicableValue(rawFieldValue);

  const editorButton =
    !hideEditor && (!keyValueCompact || (!isEmpty && !isKeyValueNotApplicableValue(rawFieldValue))) ? (
      <KeyValueInputButton
        onClick={() => setOpen(true)}
        mode={dialogViewMode ? 'view' : 'edit'}
        iconClassName="h-3.5 w-3.5"
        className="no-print shrink-0"
      />
    ) : null;

  return (
    <>
      <span
        className={cn(
          // overflow-visible: square KeyValueInputButton shadow must not clip in table cells
          'flex w-full min-w-0 max-w-full gap-1 leading-relaxed min-h-8 overflow-visible',
          showCompactButtonOnly
            ? keyValueCompactShowLabel
              ? 'flex-row items-center justify-between gap-2 py-0.5'
              : 'flex-row items-center justify-center py-0.5'
            : 'flex-col items-stretch sm:flex-row sm:items-start sm:gap-2',
          className,
        )}
        data-inhibit-dynamic-card-view={shouldWrapInAccordion || showCompactButtonOnly ? true : undefined}
        onClick={
          shouldWrapInAccordion || showCompactButtonOnly
            ? (e) => e.stopPropagation()
            : undefined
        }
        onMouseDown={
          shouldWrapInAccordion || showCompactButtonOnly
            ? (e) => e.stopPropagation()
            : undefined
        }
      >
        {showCompactButtonOnly ? (
          <>
            {keyValueCompactShowLabel && title ? (
              <span
                className="min-w-0 flex-1 truncate text-xs font-medium text-slate-600 dark:text-slate-300"
                dir="auto"
                title={title}
              >
                {title}
              </span>
            ) : null}
            {editorButton}
          </>
        ) : (
          <>
            <div className="min-w-0 w-full flex-1">
              {shouldWrapInAccordion ? (
                <Accordion type="single" collapsible className="w-full min-w-0">
                  <AccordionItem value="key-value" className="border-b-0 border-none">
                    <AccordionTrigger className="py-1.5 text-xs font-medium text-slate-600 hover:no-underline dark:text-slate-300">
                      <span className="min-w-0 truncate text-start">{title || 'Details'}</span>
                    </AccordionTrigger>
                    <AccordionContent className="pb-1 pt-0">{displayContent}</AccordionContent>
                  </AccordionItem>
                </Accordion>
              ) : (
                displayContent
              )}
            </div>
            {editorButton}
          </>
        )}
      </span>

      {!hideEditor ? (
        <KeyValueInputDialog
          open={open}
          onOpenChange={setOpen}
          field={field}
          value={rawFieldValue}
          onChange={onValueChange}
          row={row}
          title={title}
          viewMode={dialogViewMode}
          schemaId={
            typeof formSchema?.id === 'string' ? formSchema.id : undefined
          }
        />
      ) : null}
    </>
  );
}

KeyValueInputTableCell.displayName = 'KeyValueInputTableCell';
