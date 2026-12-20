import React from 'react';
import { EyeOff, Lock, Pencil } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Modal } from '@/gradian-ui/data-display/components/Modal';
import type { ContentTypeRuleType, SchemaContentType } from '@/gradian-ui/schema-manager/types/form-schema';
import { EntityTypeBadge } from './entity-type-badge';

export type RulesInsightRow = {
  objectType: string;
  objectId: string;
  ruleType: ContentTypeRuleType;
  hierarchy: string;
  targetLabel: string;
  requiredText: string;
  defaultValueNode: React.ReactNode;
};

type Props = {
  contentType: SchemaContentType | null;
  title: string;
  rows: RulesInsightRow[];
  closeLabel: string;
  ruleTypeLabel: string;
  requiredLabel: string;
  humanRuleTypeById: Record<ContentTypeRuleType, string>;
  onClose: () => void;
};

export function RulesInsightDialog({
  contentType,
  title,
  rows,
  closeLabel,
  ruleTypeLabel,
  requiredLabel,
  humanRuleTypeById,
  onClose,
}: Props) {
  return (
    <Modal isOpen={!!contentType} onClose={onClose} title="Rules insight" description={title} size="xl" showCloseButton={false}>
      {contentType ? (
        <div className="space-y-3">
          <div className="rounded-lg border border-slate-200/80 dark:border-slate-700/80 px-3 py-2 text-xs text-slate-700 dark:text-slate-200">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="font-medium text-slate-800 dark:text-slate-100">Entity types:</span>
              {(contentType.entityTypes ?? []).length > 0 ? (
                (contentType.entityTypes ?? []).map((entityType) => (
                  <EntityTypeBadge key={`rules-insight-entity-type-${entityType.id}`} entityType={entityType} />
                ))
              ) : (
                <span className="text-slate-500 dark:text-slate-400">None selected</span>
              )}
            </div>
          </div>
          <div className="grid grid-cols-14 gap-2 text-xs font-medium text-slate-600 dark:text-slate-300 border-b border-slate-200 dark:border-slate-700 pb-2">
            <div className="col-span-2">Object</div>
            <div className="col-span-4">Related labels</div>
            <div className="col-span-2">{ruleTypeLabel}</div>
            <div className="col-span-2">{requiredLabel}</div>
            <div className="col-span-2">Default value</div>
            <div className="col-span-2">Object ID</div>
          </div>

          {rows.length > 0 ? (
            <ul className="space-y-2 max-h-[60vh] overflow-y-auto pr-1">
              {rows.map((row, index) => (
                <li
                  key={`${row.objectType}-${row.objectId}-${index}`}
                  className="grid grid-cols-14 gap-2 rounded-lg border border-slate-200/80 dark:border-slate-700/80 p-2.5 text-xs"
                >
                  <div className="col-span-2">
                    <span className="inline-flex rounded-full bg-slate-100 dark:bg-slate-800 px-2 py-0.5 capitalize">{row.objectType}</span>
                  </div>
                  <div className="col-span-4 text-slate-700 dark:text-slate-200 wrap-break-word">{row.hierarchy || row.targetLabel}</div>
                  <div className="col-span-2">
                    <span className="inline-flex items-center gap-1.5">
                      {row.ruleType === 'editable' ? (
                        <Pencil className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" aria-hidden />
                      ) : row.ruleType === 'read-only' ? (
                        <Lock className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400" aria-hidden />
                      ) : (
                        <EyeOff className="h-3.5 w-3.5 text-slate-500 dark:text-slate-400" aria-hidden />
                      )}
                      <span>{humanRuleTypeById[row.ruleType] ?? row.ruleType}</span>
                    </span>
                  </div>
                  <div className="col-span-2">{row.requiredText}</div>
                  <div className="col-span-2 text-slate-700 dark:text-slate-300 break-all">{row.defaultValueNode}</div>
                  <div className="col-span-2 font-mono text-[11px] text-slate-500 dark:text-slate-400 break-all">{row.objectId}</div>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-slate-600 dark:text-slate-400">No rules are defined for this content type yet.</p>
          )}

          <div className="flex justify-end pt-2 border-t border-slate-200 dark:border-slate-700">
            <Button type="button" variant="outline" onClick={onClose}>
              {closeLabel}
            </Button>
          </div>
        </div>
      ) : null}
    </Modal>
  );
}
