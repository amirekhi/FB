/**
 * Optional legend + styling metadata for embed GraphViewer (static or demo data).
 * Kept separate from {@link FormSchema} to avoid a GraphViewer ⟷ GraphDesigner import cycle.
 */
export type GraphViewerNodeType = {
  id: string;
  label: string;
  color: string;
  icon?: string;
};

export type GraphViewerRelationType = {
  id: string;
  label: string;
  color: string;
  icon?: string;
};

export type GraphViewerSchema = {
  id: string;
  label: string;
  color: string;
  icon?: string;
};
