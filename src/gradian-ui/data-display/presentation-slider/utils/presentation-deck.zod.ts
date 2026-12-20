import { z } from 'zod';
import { PRESENTATION_DECK_VERSION } from '../types/presentation-deck.types';

const localizedLabelSchema = z.union([
  z.string(),
  z.array(z.record(z.string(), z.string())),
]);

const bulletItemSchema = z.object({
  label: z.string(),
  detail: z.string().optional(),
});

const visualSchema = z
  .object({
    type: z.enum(['image', 'gradient', 'none']),
    url: z.string().optional(),
    prompt: z.string().optional(),
    alt: z.string().optional(),
    placement: z.enum(['background', 'side', 'inline']).optional(),
  })
  .passthrough();

const slideBaseSchema = z.object({
  id: z.string().min(1),
  type: z.string().min(1),
  title: z.string().optional(),
  caption: z.string().optional(),
  icon: z.string().optional(),
  order: z.number().optional(),
  layout: z
    .object({
      backgroundVariant: z.number().optional(),
      layoutHint: z.string().optional(),
    })
    .optional(),
  speakerNotes: z.string().optional(),
});

const dashboardKpiSchema = z
  .object({
    id: z.string(),
    label: localizedLabelSchema,
    componentType: z.string(),
    chartKey: z.string(),
  })
  .passthrough();

const dashboardComponentSchema = z
  .object({
    id: z.string(),
    label: localizedLabelSchema,
    componentType: z.string(),
  })
  .passthrough();

const analysisSchema = z.object({
  title: localizedLabelSchema.optional(),
  body: localizedLabelSchema.optional(),
});

const analyticsSlideSchema = slideBaseSchema.extend({
  type: z.literal('analytics'),
  dataSourceUrl: z.string().min(1),
  columns: z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(4)]).optional(),
  kpis: z.array(dashboardKpiSchema).optional(),
  components: z.array(dashboardComponentSchema).optional(),
  analysis: analysisSchema.optional(),
});

const coverSlideSchema = slideBaseSchema.extend({
  type: z.literal('cover'),
  summary: z.string().optional(),
  visual: visualSchema.optional(),
});

const sectionSlideSchema = slideBaseSchema.extend({
  type: z.literal('section'),
  headline: z.string().optional(),
  description: z.string().optional(),
  bullets: z.union([z.array(z.string()), z.array(bulletItemSchema)]).optional(),
});

const tableSlideSchema = slideBaseSchema.extend({
  type: z.literal('table'),
  summary: z.string().optional(),
  table: z
    .object({
      columns: z.array(z.string()),
      rows: z.array(z.array(z.string())),
    })
    .optional(),
  insight: z.string().optional(),
});

const imageTextSlideSchema = slideBaseSchema.extend({
  type: z.literal('image-text'),
  description: z.string().optional(),
  bullets: z.union([z.array(z.string()), z.array(bulletItemSchema)]).optional(),
  visual: visualSchema.optional(),
});

const recommendationSlideSchema = slideBaseSchema.extend({
  type: z.literal('recommendation'),
  bullets: z.array(bulletItemSchema).optional(),
  callout: z.string().optional(),
});

const contentSlideSchema = slideBaseSchema.extend({
  type: z.literal('content'),
  body: z.string().optional(),
  bullets: z.union([z.array(z.string()), z.array(bulletItemSchema)]).optional(),
});

const mermaidSlideSchema = slideBaseSchema.extend({
  type: z.literal('mermaid'),
  textSyntax: z.string().min(1),
});

const infographicSlideSchema = slideBaseSchema.extend({
  type: z.literal('infographic'),
  textSyntax: z.string().min(1),
});

const composedBlockSchema = z.object({
  id: z.string().min(1),
  type: z.enum(['heading', 'text', 'bullets', 'image', 'insight', 'callout']),
  title: z.string().optional(),
  body: z.string().optional(),
  url: z.string().optional(),
  alt: z.string().optional(),
  callout: z.string().optional(),
  bullets: z.union([z.array(z.string()), z.array(bulletItemSchema)]).optional(),
});

const composedSlideSchema = slideBaseSchema.extend({
  type: z.literal('composed'),
  blocks: z.array(composedBlockSchema),
});

const slideSchema = z.discriminatedUnion('type', [
  coverSlideSchema,
  sectionSlideSchema,
  tableSlideSchema,
  imageTextSlideSchema,
  recommendationSlideSchema,
  analyticsSlideSchema,
  contentSlideSchema,
  mermaidSlideSchema,
  infographicSlideSchema,
  composedSlideSchema,
]);

const themeSchema = z
  .object({
    preset: z
      .enum(['gamma', 'editorial', 'minimal', 'bold-gradient', 'violet', 'blue', 'cyan', 'pastel'])
      .optional(),
    brandColors: z.array(z.string()).optional(),
    fontStyle: z.string().optional(),
    visualDensity: z.enum(['compact', 'medium', 'spacious']).optional(),
    autoLayout: z.boolean().optional(),
    gradientStyle: z.enum(['mesh', 'radial', 'linear', 'aurora']).optional(),
    cardStyle: z.enum(['glass', 'solid', 'outline', 'seamless']).optional(),
    cardRoundness: z.number().optional(),
    logoUrl: z.string().optional(),
    logoPosition: z
      .enum(['none', 'top-right', 'top-left', 'bottom-right', 'bottom-left'])
      .optional(),
  })
  .optional();

export const presentationDeckDocumentSchema = z.object({
  version: z.literal(PRESENTATION_DECK_VERSION).optional(),
  deck: z.object({
    id: z.string().optional(),
    title: z.string().min(1),
    subtitle: z.string().optional(),
    audience: z.string().optional(),
    tone: z.string().optional(),
    language: z.string().optional(),
    theme: themeSchema,
    updatedAt: z.string().optional(),
    promptHistoryId: z.string().optional(),
    defaultCalendar: z.enum(['gregorian', 'shamsi']).optional(),
    modelRefs: z.array(z.string()).optional(),
  }),
  slides: z.array(slideSchema).min(1),
});

export type PresentationDeckDocumentInput = z.input<typeof presentationDeckDocumentSchema>;

export function parsePresentationSlideJson(
  input: unknown
): { success: true; data: z.infer<typeof slideSchema> } | { success: false; error: string } {
  const result = slideSchema.safeParse(input);
  if (!result.success) {
    return { success: false, error: result.error.issues.map((i) => i.message).join('; ') };
  }
  return { success: true, data: result.data };
}
