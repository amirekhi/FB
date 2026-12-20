/** Normalize schema field component ids for layout / formatter checks. */
export function normalizeFieldComponentType(component?: string): string {
  return (component || '').trim().toLowerCase().replace(/_/g, '-');
}

/** Long-form fields that render with MarkdownViewer (detail cards, print, tables). */
export function isMarkdownDisplayField(field: {
  component?: string;
  role?: string;
}): boolean {
  const componentId = normalizeFieldComponentType(field.component);
  // `role: description` marks layout/semantics for short text fields too (e.g. postTitle);
  // only long-form components render as markdown.
  return (
    componentId === 'description' ||
    componentId === 'textarea' ||
    componentId === 'markdown' ||
    componentId === 'markdown-input'
  );
}
