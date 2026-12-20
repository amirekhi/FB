'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import { FormSchema } from '@/gradian-ui/schema-manager/types/form-schema';
import { HierarchyView } from '@/gradian-ui/data-display/hierarchy/HierarchyView';
import { useEntityHierarchyActions } from '@/gradian-ui/data-display/hierarchy/useEntityHierarchyActions';
import { EntityHierarchyActionDialogs } from '@/gradian-ui/data-display/hierarchy/EntityHierarchyActionDialogs';
import { HierarchyRecursiveType } from '@/gradian-ui/shared/domain/utils/hierarchy-recursive.util';
import { apiRequest } from '@/gradian-ui/shared/utils/api';
import { getAncestorIds, buildHierarchyTree } from '@/gradian-ui/schema-manager/utils/hierarchy-utils';
import { applyFlatHierarchyMutation } from '@/gradian-ui/schema-manager/utils/hierarchy-mutation.util';
import type { HierarchyMutation } from '@/gradian-ui/schema-manager/utils/hierarchy-mutation.util';
import { Input } from '@/components/ui/input';
import { cn } from '@/gradian-ui/shared/utils';
import { useLanguageStore } from '@/stores/language.store';
import { getDefaultLanguage, getT } from '@/gradian-ui/shared/utils/translation-utils';
import { TRANSLATION_KEYS } from '@/gradian-ui/shared/translations';

export interface DetailEntityHierarchySectionProps {
  schema: FormSchema;
  anchorId: string;
}

const RECURSIVE_TYPES: Array<{ id: HierarchyRecursiveType; labelKey: keyof typeof TRANSLATION_KEYS; fallback: string }> = [
  { id: 'all', labelKey: 'DETAIL_HIERARCHY_TYPE_ALL', fallback: 'All' },
  { id: 'upward', labelKey: 'DETAIL_HIERARCHY_TYPE_UPWARD', fallback: 'Parents' },
  { id: 'downward', labelKey: 'DETAIL_HIERARCHY_TYPE_DOWNWARD', fallback: 'Children' },
];

export const DetailEntityHierarchySection: React.FC<DetailEntityHierarchySectionProps> = ({
  schema,
  anchorId,
}) => {
  const language = useLanguageStore((s) => s.language);
  const defaultLang = getDefaultLanguage();

  const [recursiveType, setRecursiveType] = useState<HierarchyRecursiveType>('all');
  const [nodes, setNodes] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [hierarchyExpandToken, setHierarchyExpandToken] = useState(0);
  const [hierarchyCollapseToken, setHierarchyCollapseToken] = useState(0);
  const [initialExpandDone, setInitialExpandDone] = useState(false);

  const fetchHierarchy = useCallback(async () => {
    if (!schema?.id || !anchorId) return;
    setIsLoading(true);
    try {
      const response = await apiRequest<{
        anchorId: string;
        recursiveType: HierarchyRecursiveType;
        nodes: any[];
      }>(
        `/api/data/${encodeURIComponent(schema.id)}/${encodeURIComponent(anchorId)}/recursive?recursiveType=${recursiveType}`,
      );
      if (response.success && response.data?.nodes) {
        setNodes(response.data.nodes);
      } else {
        setNodes([]);
      }
    } finally {
      setIsLoading(false);
      setInitialExpandDone(false);
    }
  }, [schema?.id, anchorId, recursiveType]);

  useEffect(() => {
    fetchHierarchy();
  }, [fetchHierarchy]);

  const deleteEntity = useCallback(
    async (id: string) => {
      if (!schema?.id) return { success: false, error: 'Missing schema' };
      const response = await apiRequest(`/api/data/${schema.id}/${id}`, {
        method: 'DELETE',
      });
      return { success: Boolean(response.success), error: response.error };
    },
    [schema?.id],
  );

  const relationCalculationSpecs = useMemo(
    () => schema?.listRelationCalculations ?? [],
    [schema?.listRelationCalculations],
  );

  const handleHierarchyMutation = useCallback((mutation: HierarchyMutation) => {
    setNodes((prev) => applyFlatHierarchyMutation(prev, mutation));
  }, []);

  const { handlers, relationTargetSchemasById, dialogState } = useEntityHierarchyActions({
    schema,
    items: nodes,
    deleteEntity,
    onAfterMutation: handleHierarchyMutation,
    deleteDescendants: true,
    relationCalculationSpecs,
    singularName: schema?.singular_name,
  });

  // Expand ancestors on first load so anchor is visible
  useEffect(() => {
    if (initialExpandDone || isLoading || !nodes.length) return;
    const { nodeMap } = buildHierarchyTree(nodes);
    const ancestors = getAncestorIds(nodeMap, anchorId);
    if (ancestors.length > 0) {
      setHierarchyExpandToken((prev) => prev + 1);
    }
    setInitialExpandDone(true);
  }, [initialExpandDone, isLoading, nodes, anchorId]);

  return (
    <div className="space-y-4 mt-6 w-full min-w-0">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="inline-flex rounded-full border border-slate-200 bg-slate-50 p-0.5 dark:border-slate-700 dark:bg-slate-900">
          {RECURSIVE_TYPES.map((type) => (
            <button
              key={type.id}
              type="button"
              onClick={() => setRecursiveType(type.id)}
              className={cn(
                'rounded-full px-3 py-1.5 text-xs font-medium transition-colors',
                recursiveType === type.id
                  ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-800 dark:text-slate-100'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200',
              )}
            >
              {getT(TRANSLATION_KEYS[type.labelKey], language, defaultLang) || type.fallback}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2 flex-1 sm:max-w-md">
          <div className="relative flex-1">
            <Search className="absolute start-2.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <Input
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder={getT(TRANSLATION_KEYS.PLACEHOLDER_SEARCH, language, defaultLang)}
              className="rounded-full ps-9"
            />
          </div>
        </div>
      </div>

      <HierarchyView
        schema={schema}
        items={nodes}
        searchTerm={searchTerm}
        highlightEntityId={anchorId}
        onAddChild={handlers.onAddChild}
        onEdit={handlers.onEdit}
        onDelete={handlers.onDelete}
        onChangeParent={handlers.onChangeParent}
        onViewDetail={handlers.onViewDetail}
        resolveViewHref={handlers.resolveViewHref}
        onDiscussions={handlers.onDiscussions}
        onAuditTrail={handlers.onAuditTrail}
        expandAllTrigger={hierarchyExpandToken}
        collapseAllTrigger={hierarchyCollapseToken}
        isLoading={isLoading}
        isEditLoading={dialogState.isEditLoading}
        showUserDetails={false}
        relationTargetSchemasById={relationTargetSchemasById}
      />

      <EntityHierarchyActionDialogs
        schema={schema}
        dialogState={dialogState}
        onCreateSuccess={handleHierarchyMutation}
        onEditSuccess={handleHierarchyMutation}
      />
    </div>
  );
};
