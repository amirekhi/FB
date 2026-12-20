'use client';

import { useCallback, useEffect, useState } from 'react';
import { useFormContext } from '@/gradian-ui/form-builder/components/FormLifecycleManager';
import type { BusinessRule } from '@/domains/business-rule-engine/types';
import { evaluateRuleWithTrace } from '@/domains/business-rule-engine/utils/rule-evaluator';
import { buildBusinessRuleGraph } from '@/domains/business-rule-engine/utils/business-rule-graph-utils';
import type { BusinessRuleGraphData } from '@/domains/business-rule-engine/utils/business-rule-graph-utils';
import { BusinessRuleValidationGraphDialog } from '@/domains/business-rule-engine/components/BusinessRuleValidationGraphDialog';
import { RelatedBusinessRulesBadgeRow } from './related-business-rules-badge-row';
import { getDefaultLanguage, getT } from '@/gradian-ui/shared/utils/translation-utils';
import { useLanguageStore } from '@/stores/language.store';
import { TRANSLATION_KEYS } from '@/gradian-ui/shared/translations';

export type ContentTypePreviewLinkedBusinessRulesProps = {
  businessRuleIds: string[] | undefined;
  ruleLabels: Record<string, string>;
  rulesById: Map<string, BusinessRule>;
  /** When true, badges are non-interactive (e.g. preview read-only). */
  badgesDisabled?: boolean;
};

/**
 * Renders linked business rules as clickable badges under the preview toolbar (separator + list).
 * Must render inside SchemaFormWrapper so useFormContext can read live values for rule-graph traces.
 */
export function ContentTypePreviewLinkedBusinessRules({
  businessRuleIds,
  ruleLabels,
  rulesById,
  badgesDisabled = false,
}: ContentTypePreviewLinkedBusinessRulesProps) {
  const language = useLanguageStore((s) => s.language) ?? getDefaultLanguage();
  const defaultLang = getDefaultLanguage();
  const heading = getT(TRANSLATION_KEYS.SCHEMA_CONTENT_TYPE_BUSINESS_RULES, language, defaultLang);
  const graphOpenLabel = getT(TRANSLATION_KEYS.SCHEMA_CONTENT_TYPE_RULE_GRAPH, language, defaultLang);

  const { actions, state } = useFormContext();
  const [graphOpen, setGraphOpen] = useState(false);
  const [graphData, setGraphData] = useState<BusinessRuleGraphData | null>(null);
  const [graphValid, setGraphValid] = useState<boolean | null>(null);
  const [graphRuleId, setGraphRuleId] = useState('');

  const handleOpenGraphForRule = useCallback(
    (ruleId: string) => {
      const id = ruleId.trim();
      if (!id || badgesDisabled) return;
      const rule = rulesById.get(id);
      if (!rule) return;
      const snapshot = (actions.getValues?.() ?? state.values ?? {}) as Record<string, unknown>;
      setGraphRuleId(id);
      try {
        const trace = evaluateRuleWithTrace(rule, snapshot as Record<string, any>);
        setGraphData(
          buildBusinessRuleGraph(rule, {
            groups: trace.groups,
            conditions: trace.conditions,
          }),
        );
        setGraphValid(trace.isValid);
      } catch {
        setGraphData(buildBusinessRuleGraph(rule));
        setGraphValid(null);
      }
      setGraphOpen(true);
    },
    [rulesById, actions, state.values, badgesDisabled],
  );

  useEffect(() => {
    if (!graphOpen || !graphRuleId.trim()) return;
    const rule = rulesById.get(graphRuleId.trim());
    if (!rule) return;
    const snapshot = (actions.getValues?.() ?? state.values ?? {}) as Record<string, unknown>;
    try {
      const trace = evaluateRuleWithTrace(rule, snapshot as Record<string, any>);
      setGraphData(
        buildBusinessRuleGraph(rule, {
          groups: trace.groups,
          conditions: trace.conditions,
        }),
      );
      setGraphValid(trace.isValid);
    } catch {
      setGraphData(buildBusinessRuleGraph(rule));
      setGraphValid(null);
    }
  }, [graphOpen, graphRuleId, actions, state.values, rulesById]);

  return (
    <>
      <RelatedBusinessRulesBadgeRow
        heading={heading}
        ruleIds={businessRuleIds}
        ruleLabels={ruleLabels}
        graphOpenLabel={graphOpenLabel}
        onOpenGraph={handleOpenGraphForRule}
        disabled={badgesDisabled}
        containerClassName="mt-2 border-t border-slate-200 pt-3 dark:border-slate-700"
      />
      <BusinessRuleValidationGraphDialog
        open={graphOpen}
        onOpenChange={setGraphOpen}
        graphData={graphData}
        isValid={graphValid}
      />
    </>
  );
}
