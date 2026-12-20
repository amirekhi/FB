'use client';

import { useCallback, useState } from 'react';
import { Shield } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Switch } from '@/gradian-ui/form-builder/form-elements/components/Switch';
import { KeyValueInput } from '@/gradian-ui/form-builder/form-elements/components/KeyValueInput';
import { toast } from '@/components/ui/sonner';
import { TRANSLATION_KEYS } from '@/gradian-ui/shared/translations';
import { getT, getDefaultLanguage } from '@/gradian-ui/shared/utils/translation-utils';
import { useLanguageStore } from '@/stores/language.store';
import {
  SCHEMA_ACCESS_ROLE_MAPPING_CHECKLIST_GROUP_ID,
  SCHEMA_ACCESS_ROLE_MAPPING_TARGET_SCHEMA,
} from '@/gradian-ui/schema-manager/constants/schema-security.constants';
import type { FormSchema } from '@/gradian-ui/schema-manager/types/form-schema';

export type RecordSecurityDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  schema: FormSchema;
  record: Record<string, unknown> | null;
  onSaved?: (updated: Record<string, unknown>) => void;
};

export function RecordSecurityDialog({
  open,
  onOpenChange,
  schema,
  record,
  onSaved,
}: RecordSecurityDialogProps) {
  const language = useLanguageStore((s) => s.language) ?? getDefaultLanguage();
  const defaultLang = getDefaultLanguage();
  const t = (key: string, fallback: string) => getT(key, language, defaultLang) || fallback;

  const [visibleToAllUsers, setVisibleToAllUsers] = useState(false);
  const [anonymousResults, setAnonymousResults] = useState(false);
  const [mappings, setMappings] = useState<Array<{ id?: string; values?: Record<string, unknown> }>>([]);
  const [busy, setBusy] = useState(false);

  const recordId = record?.id != null ? String(record.id) : '';
  const schemaId = schema.id;

  const syncFromRecord = useCallback(() => {
    if (!record) return;
    setVisibleToAllUsers(record.visibleToAllUsers === true);
    setAnonymousResults(record.anonymousResults === true);
    setMappings(
      Array.isArray(record.schemaAccessMappings)
        ? (record.schemaAccessMappings as Array<{ id?: string; values?: Record<string, unknown> }>)
        : [],
    );
  }, [record]);

  const handleOpenChange = (next: boolean) => {
    if (next) syncFromRecord();
    onOpenChange(next);
  };

  async function handleSave() {
    if (!recordId || !schemaId) return;
    setBusy(true);
    try {
      const body: Record<string, unknown> = {
        visibleToAllUsers,
        schemaAccessMappings: mappings,
      };
      if (schemaId === 'surveys') {
        body.anonymousResults = anonymousResults;
      }

      const res = await fetch(`/api/data/${encodeURIComponent(schemaId)}/${encodeURIComponent(recordId)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const json = await res.json();
      if (!res.ok || json.success === false) {
        throw new Error(json.error || 'Save failed');
      }
      toast.success('Saved');
      onSaved?.(json.data ?? { ...record, ...body });
      onOpenChange(false);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Save failed');
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="max-h-[min(92vh,40rem)] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Shield className="h-4 w-4 text-violet-600" aria-hidden />
            {t(TRANSLATION_KEYS.WHITEBOARD_SECURITY, 'Security')}
          </DialogTitle>
          <DialogDescription>
            {t(TRANSLATION_KEYS.SCHEMA_SECURITY_DESC, 'Manage who can view and edit this record.')}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-6 py-2">
          <Switch
            config={{
              name: 'visibleToAllUsers',
              label: t(TRANSLATION_KEYS.SCHEMA_LABEL_VISIBLE_TO_ALL_USERS, 'Visible to all users'),
              description: t(
                TRANSLATION_KEYS.SCHEMA_DESC_VISIBLE_TO_ALL_USERS,
                'Any authenticated user can view this record.',
              ),
            }}
            value={visibleToAllUsers}
            onChange={setVisibleToAllUsers}
          />

          {schemaId === 'surveys' ? (
            <Switch
              config={{
                name: 'anonymousResults',
                label: 'Anonymous results',
                description: 'Hide respondent identity in analytics and leaderboards.',
              }}
              value={anonymousResults}
              onChange={setAnonymousResults}
            />
          ) : null}

          <KeyValueInput
            config={{
              name: 'schemaAccessMappings',
              label: t(TRANSLATION_KEYS.SCHEMA_SECURITY_MAPPINGS_LABEL, 'Access mappings'),
              component: 'key-value-input',
              referenceEntityId: SCHEMA_ACCESS_ROLE_MAPPING_CHECKLIST_GROUP_ID,
              targetSchema: SCHEMA_ACCESS_ROLE_MAPPING_TARGET_SCHEMA,
              validation: {
                isRepeating: true,
                defaultViewMode: 'data-entry',
                allowReorder: true,
                enableChangeMode: false,
                referenceEntityId: SCHEMA_ACCESS_ROLE_MAPPING_CHECKLIST_GROUP_ID,
                targetSchema: SCHEMA_ACCESS_ROLE_MAPPING_TARGET_SCHEMA,
              },
            }}
            value={mappings}
            onChange={setMappings}
          />
        </div>

        <DialogFooter>
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={busy}>
            {t(TRANSLATION_KEYS.BUTTON_CANCEL, 'Cancel')}
          </Button>
          <Button type="button" onClick={() => void handleSave()} disabled={busy}>
            {t(TRANSLATION_KEYS.BUTTON_SAVE, 'Save')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function useRecordSecurityMenu(options: {
  schema: FormSchema | undefined;
  record: Record<string, unknown> | null | undefined;
  canManagePermissions: boolean;
}) {
  const [open, setOpen] = useState(false);
  const { schema, record, canManagePermissions } = options;

  const showSecurity =
    schema?.allowRowLevelSecurity === true && canManagePermissions && record?.id != null;

  return {
    securityOpen: open,
    setSecurityOpen: setOpen,
    onRecordSecurity: showSecurity ? () => setOpen(true) : undefined,
    recordSecurityLabel: 'Security',
  };
}
