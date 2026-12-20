'use client';

import React, { useMemo, useState } from 'react';
import { Modal } from '@/gradian-ui/data-display/components/Modal';
import { Button, SearchInput } from '@/gradian-ui/form-builder/form-elements';
import type { BusinessRuleListItem } from '@/gradian-ui/form-builder/utils/content-type-business-rules-api';
import { businessRuleListItemToRule } from '@/gradian-ui/form-builder/utils/content-type-business-rules-api';
import { buildBusinessRuleGraph } from '@/domains/business-rule-engine/utils/business-rule-graph-utils';
import type { BusinessRuleGraphData } from '@/domains/business-rule-engine/utils/business-rule-graph-utils';
import { BusinessRuleList } from '@/domains/business-rule-engine/components/BusinessRuleList';
import { BusinessRuleValidationGraphDialog } from '@/domains/business-rule-engine/components/BusinessRuleValidationGraphDialog';
import { BusinessRuleModal } from '@/domains/business-rule-engine/components/BusinessRuleModal';
import { cn } from '@/gradian-ui/shared/utils';

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  rules: BusinessRuleListItem[];
  selectedIds: string[];
  readonly: boolean;
  title: string;
  description: string;
  saveLabel: string;
  closeLabel: string;
  onSave: (ids: string[]) => void;
  processSchemaId?: string | null;
  onAfterNestedRulePersist?: () => void;
};

export function BusinessRulesPickerDialog({
  open,
  onOpenChange,
  rules,
  selectedIds,
  readonly,
  title,
  description,
  saveLabel,
  closeLabel: _closeLabel,
  onSave,
  processSchemaId,
  onAfterNestedRulePersist,
}: Props) {
  const [draft, setDraft] = useState<string[]>([]);
  const [query, setQuery] = useState('');
  const [graphOpen, setGraphOpen] = useState(false);
  const [graphData, setGraphData] = useState<BusinessRuleGraphData | null>(null);
  const [ruleEditorOpen, setRuleEditorOpen] = useState(false);
  const [ruleEditorRuleId, setRuleEditorRuleId] = useState<string | null>(null);

  React.useEffect(() => {
    if (open) {
      setDraft([...selectedIds]);
      setQuery('');
    }
  }, [open, selectedIds]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return rules;
    return rules.filter((r) => {
      const label = (r.label ?? '').toLowerCase();
      const desc = (r.description ?? '').toLowerCase();
      return label.includes(q) || desc.includes(q) || r.id.toLowerCase().includes(q);
    });
  }, [rules, query]);

  const toggle = (id: string) => {
    if (readonly) return;
    setDraft((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const handleOpenGraphForRule = (rule: BusinessRuleListItem) => {
    try {
      const normalizedRule = businessRuleListItemToRule(rule);
      setGraphData(buildBusinessRuleGraph(normalizedRule));
      setGraphOpen(true);
    } catch {
      // Ignore malformed rule payloads; graph remains closed.
    }
  };

  return (
    <Modal
      isOpen={open}
      onClose={() => onOpenChange(false)}
      title={title}
      description={description}
      size="lg"
      fillBodyHeight
      className={cn(
        // Match BusinessRuleModal: below lg the shell is rounded-none but DialogContent stays centered unless we pin to the viewport.
        'max-lg:inset-0! max-lg:left-0! max-lg:top-0! max-lg:translate-x-0! max-lg:translate-y-0! max-lg:h-dvh! max-lg:max-h-dvh! max-lg:w-full! max-lg:max-w-none! max-lg:rounded-none! max-lg:p-0!',
        'lg:h-[90dvh] lg:max-h-[90dvh] lg:w-[95vw] lg:max-w-[95vw]',
      )}
      showCloseButton={false}
      headerActions={
        !readonly ? (
          <div className="flex items-center gap-2 me-8">
            <Button
              type="button"
              onClick={() => {
                onSave(draft);
                onOpenChange(false);
              }}
            >
              {saveLabel}
            </Button>
          </div>
        ) : undefined
      }
    >
      <div className="flex h-full min-h-0 flex-col gap-3 px-3 pb-3 pt-1 lg:px-1 lg:pb-1 lg:pt-0">
        <SearchInput
          config={{ name: 'br-picker-search', label: '', placeholder: 'Search…' }}
          value={query}
          onChange={(v) => setQuery(String(v ?? ''))}
          disabled={readonly}
          className="max-w-md"
        />
        <div className="min-h-0 flex-1 overflow-y-auto rounded-xl border border-slate-200/80 bg-white/80 p-2 dark:border-slate-700/70 dark:bg-slate-950/35">
          <BusinessRuleList
            rules={filtered}
            emptyMessage="No rules match."
            readonly={readonly}
            selection={{ selectedIds: draft, onToggle: toggle }}
            onOpenGraph={handleOpenGraphForRule}
            onEditRule={(r) => {
              setRuleEditorRuleId(r.id);
              setRuleEditorOpen(true);
            }}
            className="min-h-0"
          />
        </div>
      </div>

      <BusinessRuleValidationGraphDialog
        open={graphOpen}
        onOpenChange={setGraphOpen}
        graphData={graphData}
        isValid={null}
      />

      <BusinessRuleModal
        isOpen={ruleEditorOpen}
        onClose={() => {
          setRuleEditorOpen(false);
          setRuleEditorRuleId(null);
        }}
        businessRuleId={ruleEditorRuleId}
        processSchemaId={processSchemaId ?? null}
        readOnly={false}
        onAfterPersist={onAfterNestedRulePersist}
      />
    </Modal>
  );
}
