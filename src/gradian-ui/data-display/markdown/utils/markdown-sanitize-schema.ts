import { defaultSchema, type Options as SanitizeOptions } from 'rehype-sanitize';

/**
 * rehype-sanitize schema for MarkdownViewer inline HTML.
 * Extends GitHub defaults with class/style and Gradian custom elements.
 * Style *values* are further filtered by `rehypeSanitizeInlineStyles`.
 */
export const markdownSanitizeSchema: SanitizeOptions = {
  ...defaultSchema,
  tagNames: [
    ...(defaultSchema.tagNames ?? []),
    'gradian-entity-link',
    'gradian-entity-link-group',
  ],
  attributes: {
    ...defaultSchema.attributes,
    '*': [
      ...(defaultSchema.attributes?.['*'] ?? []),
      'className',
      'style',
      'data*',
    ],
    'gradian-entity-link': ['schemaId', 'entityId', 'label', 'className'],
    'gradian-entity-link-group': ['schemaId', 'entityIds', 'className'],
  },
};
