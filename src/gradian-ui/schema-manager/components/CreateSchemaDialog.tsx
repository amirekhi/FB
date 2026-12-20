'use client';

import { useCallback, useEffect, useState } from 'react';
import { Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { TextInput, Textarea } from '@/gradian-ui/form-builder/form-elements';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { ScrollArea } from '@/components/ui/scroll-area';
import { MessageBox } from '@/gradian-ui/layout/message-box';
import { CreateSchemaPayload, SchemaCreateResult } from '../types/schema-manager-page';
import { generatePluralName, generateSchemaId } from '../utils/schema-form';
import {
  DEFAULT_SERIALIZATION_STRATEGY,
  generateSchemaCodeFromSingularName,
} from '../utils/serialization-strategy-utils';
import { Switch as FormSwitch } from '@/gradian-ui/form-builder/form-elements/components/Switch';
import { NameInput } from '@/gradian-ui/form-builder/form-elements';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { useLanguageStore } from '@/stores/language.store';
import { getDefaultLanguage, getT } from '@/gradian-ui/shared/utils/translation-utils';
import { TRANSLATION_KEYS } from '@/gradian-ui/shared/translations';

interface CreateSchemaDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSubmit: (payload: CreateSchemaPayload) => Promise<SchemaCreateResult>;
}

const INITIAL_FORM_STATE: CreateSchemaPayload = {
  singularName: '',
  pluralName: '',
  schemaId: '',
  description: '',
  showInNavigation: false,
  schemaType: 'business',
  isNotCompanyBased: false,
  allowDataInactive: false,
  allowDataForce: false,
  allowDataHardDelete: false,
  restrictDataToCreator: false,
  allowDataAssignedTo: false,
  allowDataDueDate: false,
  allowDataStartDate: false,
  allowDataBookmark: false,
  allowAttachment: false,
  allowDataTimesheet: false,
  requireDataTimesheet: false,
  allowDataEntityCode: false,
  schemaCode: '',
};

export function CreateSchemaDialog({ open, onOpenChange, onSubmit }: CreateSchemaDialogProps) {
  const language = useLanguageStore((s) => s.language) || getDefaultLanguage();
  const defaultLang = getDefaultLanguage();
  const [formState, setFormState] = useState<CreateSchemaPayload>(INITIAL_FORM_STATE);
  const [isPluralCustom, setIsPluralCustom] = useState(false);
  const [isSchemaIdCustom, setIsSchemaIdCustom] = useState(false);
  const [isSchemaCodeCustom, setIsSchemaCodeCustom] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorResult, setErrorResult] = useState<SchemaCreateResult | null>(null);

  const resetForm = useCallback(() => {
    setFormState(INITIAL_FORM_STATE);
    setIsPluralCustom(false);
    setIsSchemaIdCustom(false);
    setIsSchemaCodeCustom(false);
    setIsSubmitting(false);
    setErrorResult(null);
  }, []);

  useEffect(() => {
    if (!open) {
      resetForm();
    }
  }, [open, resetForm]);

  const handleSingularNameChange = (value: string) => {
    setFormState(prev => {
      const nextState = { ...prev, singularName: value };

      if (!isPluralCustom) {
        const generatedPlural = generatePluralName(value);
        nextState.pluralName = generatedPlural;

        if (!isSchemaIdCustom) {
          nextState.schemaId = generateSchemaId(generatedPlural);
        }
      } else if (!isSchemaIdCustom) {
        nextState.schemaId = generateSchemaId(prev.pluralName);
      }

      if (
        !isSchemaCodeCustom &&
        nextState.allowDataEntityCode &&
        !String(prev.schemaCode ?? '').trim()
      ) {
        nextState.schemaCode = generateSchemaCodeFromSingularName(value);
      }

      return nextState;
    });
  };

  const handlePluralNameChange = (value: string) => {
    setIsPluralCustom(true);
    setFormState(prev => {
      const nextState = { ...prev, pluralName: value };

      if (!isSchemaIdCustom) {
        nextState.schemaId = generateSchemaId(value);
      }

      return nextState;
    });
  };

  const handleSchemaIdChange = (value: string) => {
    if (!isSchemaIdCustom) {
      return;
    }

    setFormState(prev => ({ ...prev, schemaId: value }));
  };

  const handleSwitchChange = (
    key:
      | 'showInNavigation'
      | 'isNotCompanyBased'
      | 'allowDataInactive'
      | 'allowDataForce'
      | 'allowDataHardDelete'
      | 'restrictDataToCreator'
      | 'allowDataAssignedTo'
      | 'allowDataDueDate'
      | 'allowDataStartDate'
      | 'allowDataBookmark'
      | 'allowAttachment'
      | 'allowDataTimesheet'
      | 'requireDataTimesheet'
      | 'allowDataEntityCode'
  ) => (checked: boolean) => {
    setFormState(prev => {
      const next = { ...prev, [key]: checked };
      if (key === 'allowDataEntityCode') {
        if (checked && !next.schemaCode && !isSchemaCodeCustom) {
          next.schemaCode = generateSchemaCodeFromSingularName(prev.singularName);
        }
      }
      if (key === 'allowDataTimesheet' && !checked) {
        next.requireDataTimesheet = false;
      }
      return next;
    });
  };

  const handlePluralReset = () => {
    const generatedPlural = generatePluralName(formState.singularName);
    setIsPluralCustom(false);
    setFormState(prev => {
      const nextState = { ...prev, pluralName: generatedPlural };

      if (!isSchemaIdCustom) {
        nextState.schemaId = generateSchemaId(generatedPlural);
      }

      if (
        !isSchemaCodeCustom &&
        nextState.allowDataEntityCode &&
        !String(prev.schemaCode ?? '').trim()
      ) {
        nextState.schemaCode = generateSchemaCodeFromSingularName(prev.singularName);
      }

      return nextState;
    });
  };

  const handleSubmit = async () => {
    if (isSubmitting) {
      return;
    }

    setIsSubmitting(true);
    setErrorResult(null);
    const result = await onSubmit(formState);

    if (result.success) {
      onOpenChange(false);
    } else {
      setErrorResult(result);
      setIsSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-4xl max-h-[90vh] flex flex-col">
        <DialogHeader className="shrink-0">
          <DialogTitle>Create New Schema</DialogTitle>
          <DialogDescription>
            Add a new schema to start building dynamic forms
          </DialogDescription>
        </DialogHeader>
        <ScrollArea className="flex-1 px-1">
          <div className="space-y-4 py-4 pe-4">
          {errorResult && ((errorResult.messages && errorResult.messages.length > 0) || errorResult.message) && (
            <MessageBox
              messages={errorResult.messages}
              message={errorResult.message}
              variant="error"
              dismissible
              onDismiss={() => setErrorResult(null)}
            />
          )}
          <div>
            <TextInput
              config={{ 
                name: 'schema-name', 
                label: 'Singular Name',
                placeholder: 'e.g., Purchase Order'
              }}
              value={formState.singularName}
              onChange={handleSingularNameChange}
              required={true}
            />
          </div>
          <div>
            <div className="flex items-center justify-between mb-1">
              <label dir="auto" htmlFor="schema-plural-name" className="text-sm font-medium text-slate-700 after:content-['*'] after:ms-1 after:text-red-500">
                Plural Name
              </label>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="h-8 px-2"
                onClick={handlePluralReset}
                disabled={!formState.singularName || !isPluralCustom}
              >
                Use generated
              </Button>
            </div>
            <TextInput
              config={{ 
                name: 'schema-plural-name', 
                label: undefined,
                placeholder: 'e.g., Purchase Orders'
              }}
              value={formState.pluralName}
              onChange={handlePluralNameChange}
              required={true}
            />
          </div>
          <div>
            <NameInput
              config={{ name: 'schema-id', label: 'Schema ID', placeholder: 'Generated from the plural name' }}
              value={formState.schemaId}
              onChange={handleSchemaIdChange}
              isCustomizable
              customMode={isSchemaIdCustom}
              onCustomModeChange={(custom) => {
                if (!custom) {
                  const generatedId = generateSchemaId(formState.pluralName);
                  setFormState(prev => ({ ...prev, schemaId: generatedId }));
                }
                setIsSchemaIdCustom(custom);
              }}
              customizeDisabled={!formState.pluralName}
              helperText="Schema ID is permanent and cannot be changed later."
              required={true}
            />
          </div>
          <div>
            <Textarea
              config={{ 
                name: 'schema-description', 
                label: 'Description',
                placeholder: 'Describe the purpose of this schema'
              }}
              value={formState.description}
              onChange={(value) =>
                setFormState(prev => ({ ...prev, description: value }))
              }
              rows={3}
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
            <FormSwitch
              config={{ name: 'showInNavigation', label: 'Show in Navigation' }}
              value={formState.showInNavigation}
              onChange={handleSwitchChange('showInNavigation')}
            />
            <div className="space-y-1">
              <label className="text-sm font-medium text-slate-700">Schema Type</label>
              <Select
                value={formState.schemaType}
                onValueChange={(value: 'system' | 'business' | 'action-form') =>
                  setFormState((prev) => ({ ...prev, schemaType: value }))
                }
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select type" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="system">System</SelectItem>
                  <SelectItem value="business">Business</SelectItem>
                  <SelectItem value="action-form">Action Form</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <FormSwitch
              config={{ name: 'isNotCompanyBased', label: 'Is Not Company Based' }}
              value={formState.isNotCompanyBased}
              onChange={handleSwitchChange('isNotCompanyBased')}
            />
          </div>
          <div className="border-t pt-4 mt-4 border-slate-200 dark:border-slate-700">
            <h3 className="text-sm font-medium text-slate-700 dark:text-slate-300 mb-4">Data Management Options</h3>
            <div className="grid grid-cols-2 gap-4">
              <FormSwitch
                config={{ name: 'allowDataInactive', label: 'Allow Data Inactive' }}
                value={formState.allowDataInactive || false}
                onChange={handleSwitchChange('allowDataInactive')}
              />
              <FormSwitch
                config={{ name: 'allowDataForce', label: 'Allow Data Force' }}
                value={formState.allowDataForce || false}
                onChange={handleSwitchChange('allowDataForce')}
              />
              <FormSwitch
                config={{ name: 'allowDataHardDelete', label: 'Allow Data Hard Delete' }}
                value={formState.allowDataHardDelete || false}
                onChange={handleSwitchChange('allowDataHardDelete')}
              />
              <FormSwitch
                config={{
                  name: 'restrictDataToCreator',
                  label: 'Restrict Data To Creator',
                  description: 'When enabled, users only see records they created.',
                }}
                value={formState.restrictDataToCreator || false}
                onChange={handleSwitchChange('restrictDataToCreator')}
              />
              <FormSwitch
                config={{ name: 'allowDataAssignedTo', label: 'Allow Assigned To' }}
                value={formState.allowDataAssignedTo || false}
                onChange={handleSwitchChange('allowDataAssignedTo')}
              />
              <FormSwitch
                config={{ name: 'allowDataDueDate', label: 'Allow Due Date' }}
                value={formState.allowDataDueDate || false}
                onChange={handleSwitchChange('allowDataDueDate')}
              />
              <FormSwitch
                config={{ name: 'allowDataStartDate', label: 'Allow Start Date' }}
                value={formState.allowDataStartDate || false}
                onChange={handleSwitchChange('allowDataStartDate')}
              />
              <FormSwitch
                config={{ name: 'allowDataBookmark', label: 'Allow Data Bookmark' }}
                value={formState.allowDataBookmark || false}
                onChange={handleSwitchChange('allowDataBookmark')}
              />
              <FormSwitch
                config={{
                  name: 'allowAttachment',
                  label: getT(TRANSLATION_KEYS.SCHEMA_LABEL_ALLOW_ATTACHMENT, language, defaultLang),
                }}
                value={formState.allowAttachment || false}
                onChange={handleSwitchChange('allowAttachment')}
              />
              <FormSwitch
                config={{
                  name: 'allowDataTimesheet',
                  label: getT(TRANSLATION_KEYS.SCHEMA_LABEL_ALLOW_DATA_TIMESHEET, language, defaultLang),
                }}
                value={formState.allowDataTimesheet || false}
                onChange={handleSwitchChange('allowDataTimesheet')}
              />
              <FormSwitch
                config={{
                  name: 'requireDataTimesheet',
                  label: getT(TRANSLATION_KEYS.SCHEMA_LABEL_REQUIRE_DATA_TIMESHEET, language, defaultLang),
                }}
                value={formState.requireDataTimesheet || false}
                onChange={handleSwitchChange('requireDataTimesheet')}
                disabled={!formState.allowDataTimesheet}
              />
            </div>
          </div>
          <div className="border-t pt-4 mt-4 border-slate-200 dark:border-slate-700">
            <h3 className="text-sm font-medium text-slate-700 dark:text-slate-300 mb-4">Entity Code Rules</h3>
            <div className="grid grid-cols-2 gap-4">
              <FormSwitch
                config={{ name: 'allowDataEntityCode', label: 'Allow Data Entity Code' }}
                value={formState.allowDataEntityCode || false}
                onChange={handleSwitchChange('allowDataEntityCode')}
              />
            </div>
            {formState.allowDataEntityCode && (
              <div className="mt-4">
                <NameInput
                  config={{
                    name: 'schema-code',
                    label: 'Schema Code',
                    validation: { pattern: 'A', minLength: 2, maxLength: 4, required: true },
                  }}
                  value={formState.schemaCode ?? ''}
                  sourceLabel={formState.singularName}
                  isCustomizable
                  customMode={isSchemaCodeCustom}
                  onCustomModeChange={(custom) => {
                    if (!custom) {
                      setFormState((prev) => ({
                        ...prev,
                        schemaCode: generateSchemaCodeFromSingularName(prev.singularName),
                      }));
                      setIsSchemaCodeCustom(true);
                      return;
                    }
                    setIsSchemaCodeCustom(true);
                  }}
                  customizeDisabled={!formState.singularName}
                  onChange={(value) => {
                    setFormState((prev) => ({ ...prev, schemaCode: value }));
                    if (String(value ?? '').trim()) {
                      setIsSchemaCodeCustom(true);
                    }
                  }}
                  helperText="2–4 uppercase letters used in entity code patterns."
                  required
                />
              </div>
            )}
          </div>
          </div>
        </ScrollArea>
        <DialogFooter className="shrink-0">
          <Button
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={isSubmitting}
            className="text-xs"
          >
            Cancel
          </Button>
          <Button onClick={handleSubmit} disabled={isSubmitting} className="text-xs">
            <Plus className="h-4 w-4 me-2" />
            {isSubmitting ? 'Creating...' : 'Create Schema'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
