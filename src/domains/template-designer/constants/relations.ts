export const DOCUMENT_TEMPLATES_SCHEMA = 'document-templates';
export const DOCUMENT_TEMPLATE_VERSIONS_SCHEMA = 'document-template-versions';
export const TEMPLATE_DESIGNERS_SCHEMA = 'template-designers';
export const TEMPLATE_DESIGNER_SECTIONS_SCHEMA = 'template-designer-sections';
export const TEMPLATE_SECTION_FILLS_SCHEMA = 'template-section-fills';
export const SAMPLE_DOCUMENT_HOSTS_SCHEMA = 'sample-document-hosts';

export const RELATION_HAS_DOCUMENT_TEMPLATE_VERSION = 'HAS_DOCUMENT_TEMPLATE_VERSION';
export const RELATION_HAS_TEMPLATE = 'HAS_TEMPLATE';
export const RELATION_HAS_TEMPLATE_SECTION = 'HAS_TEMPLATE_SECTION';
export const RELATION_FILLS_TEMPLATE_SECTION = 'FILLS_TEMPLATE_SECTION';
export const RELATION_BOUND_TO_SECTION = 'BOUND_TO_SECTION';
export const RELATION_USES_TEMPLATE = 'USES_TEMPLATE';
export const RELATION_USES_CHECKLIST_GROUP = 'USES_CHECKLIST_GROUP';

export const GRADIAN_TEMPLATE_DESIGNER_MSG = 'gradian-template-designer-saved' as const;
export const GRADIAN_TEMPLATE_DESIGNER_STORAGE_KEY =
  'gradian-template-designer-saved-sync' as const;

export type TemplateDesignerSavedMessage = {
  type: typeof GRADIAN_TEMPLATE_DESIGNER_MSG;
  templateId: string;
  referenceFieldId: string;
};

export function notifyParentOfTemplateDesignerSave(
  templateId: string,
  referenceFieldId: string,
): void {
  const msg: TemplateDesignerSavedMessage = {
    type: GRADIAN_TEMPLATE_DESIGNER_MSG,
    templateId,
    referenceFieldId,
  };
  if (typeof window === 'undefined') return;
  try {
    if (window.opener && window.opener !== window) {
      window.opener.postMessage(msg, window.location.origin);
    }
  } catch {
    // ignore
  }
  try {
    localStorage.setItem(
      GRADIAN_TEMPLATE_DESIGNER_STORAGE_KEY,
      JSON.stringify({ ...msg, ts: Date.now() }),
    );
  } catch {
    // ignore
  }
}
