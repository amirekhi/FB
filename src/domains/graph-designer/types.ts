import type { FormSchema } from '@/gradian-ui/schema-manager/types';

export type GraphLayout = 'dagre' | 'dagre-lr' | 'cose' | 'breadthfirst' | 'bpmn' | 'bpmn-fit';

/**
 * Distinguishes container nodes used only to group children (no entity / form) from data nodes.
 */
export type GraphNodeTypeKind = 'default' | 'compound';

export interface GraphNodeData {
  id: string;
  schemaId: string;
  nodeId?: string; // The selected entity's ID from the popup picker (optional, only set when entity is selected)
  title?: string;
  /**
   * Compound/group frames only: auto placeholder (e.g. "Group 3 nodes") while `title` is unset.
   * Shown on canvas until the user sets the real label; not used for save validation (only `title` counts).
   */
  tempTitle?: string;
  incomplete: boolean;
  parentId?: string | null;
  /** `compound` = group frame only (no entity); drives context menu and Cytoscape `data.graphNodeType`. */
  graphNodeType?: GraphNodeTypeKind;
  processActivityMetadata?: {
    aiAgent?: Array<{ id: string }>;
    contentType?: Array<{ id: string }>;
    /** Per CRM entity-type → role and/or skip (+ hierarchy flags). */
    entityTypeAssignment?: {
      mappings: Record<string, { userRoleId?: string; skip?: boolean }>;
      applyToHierarchy: Record<string, true>;
      parentByEntityTypeId?: Record<string, string>;
    };
    [key: string]:
      | Array<{ id: string }>
      | {
          mappings: Record<string, { userRoleId?: string; skip?: boolean }>;
          applyToHierarchy: Record<string, true>;
          parentByEntityTypeId?: Record<string, string>;
        }
      | undefined;
  };
  payload?: Record<string, unknown>;
}

export interface GraphEdgeData {
  id: string;
  source: string;
  target: string;
  sourceSchema: string;
  sourceId: string;
  targetSchema: string;
  targetId: string;
  relationTypeId: string;
  /** When true, edge is optional (e.g. LEFT JOIN); shown as dashed in dynamic query builder */
  optional?: boolean;
  /** When true, edge is kept for history but excluded from active graph connections. */
  inactive?: boolean;
  /** Dashboard / analytics graphs (e.g. correlation on `value`) — optional for designer edges */
  payload?: Record<string, unknown>;
}

export interface GraphRecord {
  id: string;
  name?: string;
  layout: GraphLayout;
  createdAt: string;
  updatedAt: string;
  nodes: GraphNodeData[];
  edges: GraphEdgeData[];
}

export interface SchemaSummary extends Pick<FormSchema, 'id' | 'name' | 'plural_name' | 'schemaType'> {}


